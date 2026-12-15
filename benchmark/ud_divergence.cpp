// P119.v1 native Short supplement. One unchanged forward pass per position.
// Match ud_future.cpp's pinned Metal setup. No historical answers or routes enter this process.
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


enum Route { Shared = 0, Original = 1, Edit = 2 };

static Route decide(int x, int y, bool x_end, bool y_end) {
    if (x == CLOSE || x_end || y_end) return Original;
    if (x == y) return Shared;
    return y == CLOSE ? Edit : Original;
}

struct Gate {
    State original, edit, h{};
    Route route = Shared;
    int position = -1, first = -1, other = -1;
    bool captured = false;

    static bool observe(ggml_tensor* tensor, bool ask, void* data) {
        auto& self = *static_cast<Gate*>(data);
        auto* w = tensor->src[0];
        auto* x = tensor->src[1];
        if (ask)
            return self.route != Original && tensor->op == GGML_OP_MUL_MAT && tensor->ne[0] == V &&
                   w && x && w->type == GGML_TYPE_Q6_K && w->ne[0] == DIM && w->ne[1] == V &&
                   x->type == GGML_TYPE_F32 && x->ne[0] == DIM && x->ne[1] >= 1 &&
                   x->ne[2] == 1 && x->ne[3] == 1 && x->nb[0] == sizeof(float);
        ggml_backend_tensor_get(x, self.h.data(), (x->ne[1]-1)*x->nb[1], sizeof(State));
        self.captured = true;
        return true;
    }

    float alternative(float z) {
        check(captured && std::abs(dot(h, original)-z) <= 1e-4f, "CLOSE projection drift");
        captured = false;
        return dot(h, edit);
    }
};

static void serve(const char* model_path, const char* edit_path) {
    Gate gate{read_row(model_path), read_row(edit_path)};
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
    cp.cb_eval = Gate::observe;
    cp.cb_eval_user_data = &gate;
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
    check(bool(std::cin >> n >> cap >> seed) && n > 0 && cap == 1024 &&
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

    for (int t = 0; t < cap; ++t) {
        auto* logits = llama_get_logits_ith(ctx.get(), -1);
        check(logits, "missing logits");
        int x;
        if (gate.route == Shared) {
            // Clone BEFORE either draw. The clone sees the same prefix and RNG position.
            auto copy = own<llama_sampler_free>(llama_sampler_clone(s.get()));
            float alt = gate.alternative(logits[CLOSE]);
            x = llama_sampler_sample(s.get(), ctx.get(), -1);
            logits[CLOSE] = alt;
            int y = llama_sampler_sample(copy.get(), ctx.get(), -1);
            check(x >= 0 && x < V && y >= 0 && y < V, "bad pair");
            gate.route = decide(x, y, llama_vocab_is_eog(vocab, x), llama_vocab_is_eog(vocab, y));
            if (gate.route != Shared || t+1 == cap) {
                if (gate.route == Shared) gate.route = Original;
                gate.position = t;
                gate.first = x;
                gate.other = y;
            }
            if (gate.route == Edit) {
                s.swap(copy);
                x = y;
            }
        } else {
            if (gate.route == Edit) logits[CLOSE] = gate.alternative(logits[CLOSE]);
            x = llama_sampler_sample(s.get(), ctx.get(), -1);
        }
        check(x >= 0 && x < V, "invalid output");
        std::cout << "T " << x << std::endl;
        if (llama_vocab_is_eog(vocab, x) || t+1 == cap) break;
        decode(&x, 1, n+t);
    }
    check(gate.position >= 0, "missing decision");
    std::cout << "DONE" << std::endl;
    std::cout << gate.position << " " << gate.first << " " << gate.other << " "
              << (gate.route == Edit) << std::endl;
}

static void smoke() {
    check(decide(1,1,false,false)==Shared && decide(1,2,false,false)==Original &&
          decide(1,CLOSE,false,false)==Edit && decide(CLOSE,CLOSE,false,false)==Original &&
          decide(CLOSE,1,false,false)==Original && decide(1,CLOSE,true,false)==Original &&
          decide(1,2,false,true)==Original, "gate error");
    auto s = own<llama_sampler_free>(llama_sampler_chain_init(llama_sampler_chain_default_params()));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_k(20));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_p(0.95f, 1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_temp(1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_dist(74112));
    for (int i = 0; i < 1024; ++i) {
        auto clone = own<llama_sampler_free>(llama_sampler_clone(s.get()));
        llama_token_data left[32], right[32];
        for (int j = 0; j < 32; ++j) left[j] = right[j] = {j, -0.07f*j, 0};
        llama_token_data_array a{left,32,-1,false}, b{right,32,-1,false};
        llama_sampler_apply(s.get(), &a);
        llama_sampler_apply(clone.get(), &b);
        check(a.selected >= 0 && a.selected == b.selected &&
              a.data[a.selected].id == b.data[b.selected].id, "draw drift");
        llama_sampler_accept(s.get(),a.data[a.selected].id);
    }
    std::cout << "1024 clone checks" << std::endl;
}

int main(int argc, char** argv) {
    try {
        if (argc == 2 && std::string(argv[1]) == "--smoke") { smoke(); return 0; }
        if (argc != 3) return 2;
        llama_backend_init();
        serve(argv[1], argv[2]);
        llama_backend_free();
    } catch (const std::exception& e) {
        std::cerr << e.what() << std::endl;
        return 1;
    }
}
