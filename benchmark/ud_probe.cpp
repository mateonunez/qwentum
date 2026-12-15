// Development only. Never link this instrument into the measured GPQA worker.
// Read the same GGUF. Record output states, logits and disposable forced-stop probes.
#include "llama.h"
#include "ggml-cpu.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <iostream>
#include <memory>
#include <stdexcept>
#include <vector>

constexpr int n_vocab = 248320, dims = 2048, stop_id = 248069;
constexpr uint32_t seed = 74112;

static void ensure(bool ok, const char* message) {
    if (!ok) throw std::runtime_error(message);
}

template<auto destroy, class T> static auto owned(T* ptr) {
    ensure(ptr != nullptr, "allocation failed");
    return std::unique_ptr<T, decltype(destroy)>(ptr, destroy);
}

static auto sampler() {
    auto s = owned<llama_sampler_free>(llama_sampler_chain_init(llama_sampler_chain_default_params()));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_k(20));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_p(0.95f, 1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_temp(1.0f));
    llama_sampler_chain_add(s.get(), llama_sampler_init_dist(seed));
    return s;
}

template<class T> void emit(const T& value) {
    std::cout.write(reinterpret_cast<const char*>(&value), sizeof(T));
}

static bool terminal(int token) {
    return token == stop_id || token == 248044 || token == 248046;
}

// The model advertises 8192 output embedding values, but output.weight consumes
// a 2048-value vector. Capture the actual final matrix operand, never the pooled output.
struct HeadInput {
    std::array<float, dims> values{};
    bool captured = false;

    static bool observe(ggml_tensor* tensor, bool ask, void* data) {
        const auto* w = tensor->src[0];
        const auto* input = tensor->src[1];
        if (ask) {
            return tensor->op == GGML_OP_MUL_MAT && tensor->ne[0] == n_vocab && w && input &&
                   w->type == GGML_TYPE_Q6_K && w->ne[0] == dims && w->ne[1] == n_vocab &&
                   input->type == GGML_TYPE_F32 && input->ne[0] == dims && input->ne[1] > 0 &&
                   input->ne[2] == 1 && input->ne[3] == 1 && input->nb[0] == sizeof(float);
        }
        auto& self = *static_cast<HeadInput*>(data);
        ggml_backend_tensor_get(input, self.values.data(), (input->ne[1] - 1) * input->nb[1],
                                dims * sizeof(float));
        self.captured = true;
        return true;
    }
};

static void probe(const char* path) {
    auto cpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_CPU);
    auto gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_IGPU);
    if (!gpu) gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_GPU);
    ensure(cpu && gpu && std::string(ggml_backend_reg_name(ggml_backend_dev_backend_reg(gpu))) == "MTL",
           "Metal missing");
    const llama_model_tensor_buft_override overrides[] = {
        {"per_layer_token_embd", ggml_backend_dev_buffer_type(cpu)}, {nullptr, nullptr}};
    auto mp = llama_model_default_params();
    mp.n_gpu_layers = 31;
    mp.use_extra_bufts = false;
    mp.load_mode = LLAMA_LOAD_MODE_MMAP;
    mp.lazy_mode = LLAMA_LAZY_MODE_ON;
    mp.tensor_buft_overrides = overrides;
    auto model = owned<llama_model_free>(llama_model_load_from_file(path, mp));
    auto vocab = llama_model_get_vocab(model.get());
    ensure(llama_vocab_n_tokens(vocab) == n_vocab && llama_model_n_embd(model.get()) == dims, "model drift");
    auto cp = llama_context_default_params();
    cp.n_ctx = 6144;
    cp.n_batch = 512;
    cp.n_ubatch = 128;
    cp.n_seq_max = 1;
    HeadInput head;
    cp.cb_eval = HeadInput::observe;
    cp.cb_eval_user_data = &head;
    auto ctx = owned<llama_free>(llama_init_from_model(model.get(), cp));
    auto batch = owned<llama_batch_ext_free>(llama_batch_ext_init(ctx.get()));
    auto decode = [&](const int* ids, int count, int pos) {
        head.captured = false;
        llama_batch_ext_clear(batch.get());
        for (int i = 0; i < count; ++i) {
            const int idx = llama_batch_ext_add_token(batch.get(), 0, ids[i]);
            const llama_pos at[] = {pos + i, pos + i, pos + i, 0};
            ensure(idx >= 0 && llama_batch_ext_set_pos(batch.get(), idx, at)
                   && llama_batch_ext_set_output_logits(batch.get(), idx, i + 1 == count),
                   "invalid token batch");
        }
        ensure(llama_process(ctx.get(), LLAMA_PROCESS_TYPE_DECODE, batch.get()) == 0, "decode failed");
    };
    const auto* dot = ggml_get_type_traits_cpu(GGML_TYPE_Q6_K);
    const auto* q8 = ggml_get_type_traits_cpu(GGML_TYPE_Q8_K);
    ensure(dot && dot->vec_dot_type == GGML_TYPE_Q8_K && q8 && q8->from_float &&
           ggml_type_size(GGML_TYPE_Q8_K) == 292 && ggml_blck_size(GGML_TYPE_Q8_K) == 256,
           "unsupported output projection");
    int n, count;
    while (std::cin >> n >> count) {
        ensure(n > 0 && n < 4000 && count >= 0 && count <= 64, "invalid dimensions");
        std::array<int, 4> letters;
        std::vector<int> checkpoints(count), prompt(n);
        for (auto& i : letters) ensure((std::cin >> i) && i >= 0 && i < n_vocab, "letter");
        for (auto& t : checkpoints) ensure((std::cin >> t) && t >= 0 && t <= 512, "time");
        for (auto& i : prompt) ensure((std::cin >> i) && i >= 0 && i < n_vocab, "prompt");
        llama_memory_clear(llama_get_memory(ctx.get()), true);
        auto draw = sampler();
        for (int p = 0; p < n; p += 512) decode(prompt.data() + p, std::min(n - p, 512), p);
        for (int t = 0; t <= 512; ++t) {
            const float* z = llama_get_logits_ith(ctx.get(), -1);
            const float* h = head.values.data();
            ensure(z && head.captured, "missing native projection input");
            std::array<float, 3> heads = {z[stop_id], z[stop_id-1], z[248046]};
            std::array<float, 20> top;
            top.fill(-INFINITY);
            int next = -1;
            for (int j = 0; j < n_vocab; ++j) {
                if (j == stop_id || z[j] <= top.back()) continue;
                if (!terminal(j) && (next < 0 || z[j] > z[next])) next = j;
                int k = 19;
                while (k && z[j] > top[k-1]) { top[k] = top[k-1]; --k; }
                top[k] = z[j];
            }
            ensure(next >= 0, "no continuation");
            // CPU Q6_K dots use Q8_K activations. Export both representations for verification.
            alignas(64) uint8_t bytes[8 * 292];
            q8->from_float(h, bytes, dims);
            std::array<float, dims> effective;
            for (int b = 0; b < 8; ++b) {
                float scale;
                std::memcpy(&scale, bytes + 292*b, 4);
                for (int k = 0; k < 256; ++k)
                    effective[b*256+k] = scale * static_cast<int8_t>(bytes[292*b+4+k]);
            }
            std::cout.write(reinterpret_cast<const char*>(h), sizeof(float) * dims);
            emit(effective);
            emit(heads);
            emit(top);
            int actual = llama_sampler_sample(draw.get(), ctx.get(), -1);
            ensure(actual >= 0 && actual < n_vocab, "draw failed");
            int token = terminal(actual) ? next : actual;
            emit(actual);
            emit(token);
            if (std::find(checkpoints.begin(), checkpoints.end(), t) != checkpoints.end()) {
                // Capture only the current prefix. Do not feed the forced answer back into it.
                auto size = llama_state_seq_get_size(ctx.get(), 0);
                ensure(size > 0 && size < 512ULL*1024*1024, "state size");
                std::vector<uint8_t> cache(size);
                auto saved = llama_state_seq_get_data(ctx.get(), cache.data(), size, 0);
                ensure(saved > 0 && saved <= size, "state capture failed");
                decode(&stop_id, 1, n + t);
                auto forced = sampler();
                z = llama_get_logits_ith(ctx.get(), -1);
                ensure(z != nullptr, "missing letter logits");
                for (int id : letters) emit(z[id]);
                std::array<int, 8> ids;
                ids.fill(-1);
                for (int i = 0; i < 8; ++i) {
                    int id = llama_sampler_sample(forced.get(), ctx.get(), -1);
                    ensure(id >= 0 && id < n_vocab, "branch failed");
                    ids[i] = id;
                    if (llama_vocab_is_eog(vocab, id) || i == 7) break;
                    decode(&id, 1, n + t + i + 1);
                }
                emit(ids);
                llama_memory_clear(llama_get_memory(ctx.get()), true);
                ensure(llama_state_seq_set_data(ctx.get(), cache.data(), saved, 0) == saved, "state restore failed");
            }
            if (t % 32 == 0) std::cout.flush();
            if (t < 512) decode(&token, 1, n + t);
        }
        std::cout.flush();
    }
}

int main(int argc, char** argv) {
    if (argc != 2) return 2;
    try {
        llama_backend_init();
        probe(argv[1]);
        llama_backend_free();
    } catch (const std::exception& e) {
        std::cerr << e.what() << std::endl;
        return 1;
    }
}
