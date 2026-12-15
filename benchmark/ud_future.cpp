// GPQA only. One request per process. Model tensors are always read-only.
// Once CLOSE has been sampled, only its own logit may change. The KV cache,
// random stream and the rest of the distribution remain on the same path.
#include "llama.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <fstream>
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

constexpr int DIM = 2048, V = 248320, CLOSE = 248069;
using State = std::array<float, DIM>;
using Scores = std::array<float, 4>;
enum class Policy { Keep, Mask, Restore };

static void check(bool ok, const char* message) {
    if (!ok) throw std::runtime_error(message);
}
template <auto release, class T> static auto own(T* p) {
    check(p, "allocation failed");
    return std::unique_ptr<T, decltype(release)>(p, release);
}
static State read_row(const char* file) {
    alignas(64) std::array<unsigned char, 1680> bytes;
    std::ifstream in(file, std::ios::binary);
    in.seekg(11006560LL + 16500715008LL + CLOSE * bytes.size());
    check(bool(in.read(reinterpret_cast<char*>(bytes.data()), bytes.size())), "missing CLOSE row");
    auto* traits = ggml_get_type_traits(GGML_TYPE_Q6_K);
    check(traits && traits->to_float && ggml_row_size(GGML_TYPE_Q6_K, DIM) == bytes.size(), "wrong layout");
    State w;
    traits->to_float(bytes.data(), w.data(), DIM);
    return w;
}
static float dot(const State& h, const State& w) {
    double sum = 0;
    for (int i = 0; i < DIM; ++i) sum += double(h[i]) * w[i];
    check(std::isfinite(sum), "invalid projection");
    return float(sum);
}

struct Switch {
    Policy mode;
    State original, parent, h{};
    bool closed = false, captured = false;

    // Read the actual operand of the final Q6_K projection, only after the
    // first close. A read of the pooled output is not equivalent.
    static bool observe(ggml_tensor* tensor, bool ask, void* data) {
        auto& self = *static_cast<Switch*>(data);
        auto* w = tensor->src[0];
        auto* x = tensor->src[1];
        if (ask)
            return self.closed && self.mode == Policy::Restore &&
                   tensor->op == GGML_OP_MUL_MAT && tensor->ne[0] == V && w && x &&
                   w->type == GGML_TYPE_Q6_K && w->ne[0] == DIM && w->ne[1] == V &&
                   x->type == GGML_TYPE_F32 && x->ne[0] == DIM && x->ne[1] == 1 &&
                   x->ne[2] == 1 && x->ne[3] == 1 && x->nb[0] == sizeof(float);
        ggml_backend_tensor_get(x, self.h.data(), 0, sizeof(State));
        self.captured = true;
        return true;
    }
    void apply(float& z) {
        if (!closed || mode == Policy::Keep) return;
        if (mode == Policy::Mask) {
            z = -INFINITY;
            return;
        }
        check(captured && std::abs(dot(h, parent) - z) <= 1e-4f, "parent CLOSE logit drift");
        z = dot(h, original);
        captured = false;
    }
};

// Passive P106 observation. The natural letter is chosen before recording it.
// No question key or forced read is available to this process.
struct Rival {
    Scores history{}, terminal{};
    int count = 0, answer = -1;
    void read(int t, int token, const float* logits, bool closed, bool just_closed) {
        if (!closed && token != CLOSE && (t == 0 || t == 64 || t == 128 || t == 256 || t == 512)) {
            for (int i = 0; i < 4; ++i) history[i] += logits[32+i];
            ++count;
        }
        if (just_closed && token >= 32 && token < 36) {
            answer = token - 32;
            std::copy_n(logits+32, 4, terminal.begin());
        }
    }
    int rival(const Scores& scores) const {
        int b = -1;
        for (int i = 0; i < 4; ++i) {
            check(std::isfinite(scores[i]), "nonfinite choice score");
            if (i != answer && (b < 0 || scores[i] > scores[b])) b = i;
        }
        for (int i = 0; i < 4; ++i)
            if (i != answer && i != b && scores[i] == scores[b]) return -1;
        return b;
    }
    void emit() const {
        int b = -1, c = -1;
        if (count && answer >= 0) {
            b = rival(terminal);
            c = rival(history);
        }
        std::cout << count << " " << answer << " " << b << " " << c << std::endl;
    }
};

static void serve(const char* model_path, const char* original_path, Policy policy) {
    Switch gate{policy, read_row(original_path), read_row(model_path)};
    auto cpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_CPU);
    auto gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_IGPU);
    if (!gpu) gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_GPU);
    check(cpu && gpu && std::string(ggml_backend_reg_name(ggml_backend_dev_backend_reg(gpu))) == "MTL",
          "Metal unavailable");
    const llama_model_tensor_buft_override overrides[] = {
        {"per_layer_token_embd", ggml_backend_dev_buffer_type(cpu)}, {nullptr, nullptr}};
    auto mp = llama_model_default_params();
    mp.n_gpu_layers = 31;
    mp.use_extra_bufts = false;
    mp.load_mode = LLAMA_LOAD_MODE_MMAP;
    mp.lazy_mode = LLAMA_LAZY_MODE_ON;
    mp.tensor_buft_overrides = overrides;
    auto model = own<llama_model_free>(llama_model_load_from_file(model_path, mp));
    auto vocab = llama_model_get_vocab(model.get());
    check(llama_vocab_n_tokens(vocab) == V && llama_model_n_embd(model.get()) == DIM, "wrong head");
    auto cp = llama_context_default_params();
    cp.n_ctx = 6144;
    cp.n_batch = 512;
    cp.n_ubatch = 128;
    cp.n_seq_max = 1;
    if (policy == Policy::Restore) {
        cp.cb_eval = Switch::observe;
        cp.cb_eval_user_data = &gate;
    }
    auto ctx = own<llama_free>(llama_init_from_model(model.get(), cp));
    auto batch = own<llama_batch_ext_free>(llama_batch_ext_init(ctx.get()));
    auto decode = [&](const int* ids, int count, int pos) {
        llama_batch_ext_clear(batch.get());
        for (int j = 0; j < count; ++j) {
            int idx = llama_batch_ext_add_token(batch.get(), 0, ids[j]);
            llama_pos at[] = {pos+j, pos+j, pos+j, 0};
            check(idx >= 0 && llama_batch_ext_set_pos(batch.get(), idx, at) &&
                  llama_batch_ext_set_output_logits(batch.get(), idx, j+1 == count), "bad batch");
        }
        check(llama_process(ctx.get(), LLAMA_PROCESS_TYPE_DECODE, batch.get()) == 0, "decode failed");
    };
    std::cout << "READY" << std::endl;
    int n, cap, seed;
    check(bool(std::cin >> n >> cap >> seed) && n > 0 && (cap == 1024 || cap == 4096) &&
          n <= 6144-cap && seed == 74112, "invalid request");
    std::vector<int> ids(n);
    for (auto& i : ids) check((std::cin >> i) && i >= 0 && i < V, "bad input");
    auto s = own<llama_sampler_free>(llama_sampler_chain_init(llama_sampler_chain_default_params()));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_k(20));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_p(0.95f, 1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_temp(1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_dist(seed));
    llama_memory_clear(llama_get_memory(ctx.get()), true);
    for (int i = 0; i < n; i += 512) decode(ids.data()+i, std::min(n-i, 512), i);
    Rival observation;
    bool just_closed = false;
    for (int t = 0; t < cap; ++t) {
        auto* logits = llama_get_logits_ith(ctx.get(), -1);
        check(logits, "missing logits");
        gate.apply(logits[CLOSE]);
        int x = llama_sampler_sample(s.get(), ctx.get(), -1);
        check(x >= 0 && x < V, "invalid output");
        observation.read(t, x, logits, gate.closed, just_closed);
        just_closed = !gate.closed && x == CLOSE;
        gate.closed |= just_closed;
        std::cout << "T " << x << std::endl;
        if (llama_vocab_is_eog(vocab, x) || t+1 == cap) break;
        decode(&x, 1, n+t);
    }
    std::cout << "DONE" << std::endl;
    observation.emit();
}

// Test the same projection and switch on recorded states without creating a model.
static void replay(const char* original_path) {
    Switch gate{Policy::Restore, read_row(original_path), {}};
    float sentinel = 3;
    gate.apply(sentinel);
    check(sentinel == 3, "changed first close");
    gate.closed = true;
    gate.mode = Policy::Mask;
    gate.apply(sentinel);
    check(sentinel == -INFINITY, "mask failed");
    gate.mode = Policy::Restore;
    gate.parent[0] = 1;
    while (std::cin.read(reinterpret_cast<char*>(gate.h.data()), sizeof(State))) {
        gate.captured = true;
        float z = gate.h[0];
        gate.apply(z);
        std::cout.write(reinterpret_cast<char*>(&z), sizeof(z));
    }
    check(!std::cin.gcount(), "truncated replay");
}

int main(int argc, char** argv) {
    try {
        if (argc == 3 && std::string(argv[1]) == "--replay") {
            replay(argv[2]);
            return 0;
        }
        if (argc != 4) return 2;
        const std::string mode(argv[3]);
        if (mode != "restore" && mode != "keep" && mode != "mask") return 2;
        llama_backend_init();
        serve(argv[1], argv[2], mode == "mask" ? Policy::Mask : mode == "keep" ? Policy::Keep : Policy::Restore);
        llama_backend_free();
    } catch (const std::exception& e) {
        std::cerr << e.what() << std::endl;
        return 1;
    }
}
