// Private stdin/stdout protocol. Only token IDs cross the process boundary.
#include "llama.h"
#include <algorithm>
#include <cstdint>
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

static void require(bool ok, const char *reason) {
    if (!ok) throw std::runtime_error(reason);
}

template<auto destroy, class T> static auto owned(T *ptr) {
    require(ptr != nullptr, "native allocation failed");
    return std::unique_ptr<T, decltype(destroy)>(ptr, destroy);
}

// Start fresh on every turn. Explicit positions also work for the M-RoPE model.
static void decode(llama_context *ctx, llama_batch_ext *batch, const llama_token *ids,
                   int count, int pos) {
    llama_batch_ext_clear(batch);
    for (int i = 0; i < count; ++i) {
        const int idx = llama_batch_ext_add_token(batch, 0, ids[i]);
        const llama_pos at[] = {pos + i, pos + i, pos + i, 0};
        require(idx >= 0 && llama_batch_ext_set_pos(batch, idx, at)
                && llama_batch_ext_set_output_logits(batch, idx, i + 1 == count),
                "invalid token batch");
    }
    require(llama_process(ctx, LLAMA_PROCESS_TYPE_DECODE, batch) == 0, "decode failed");
}

static ggml_backend_dev_t check_devices() {
    auto cpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_CPU);
    auto gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_IGPU);
    if (!gpu) gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_GPU);
    require(cpu && gpu && std::string(ggml_backend_reg_name(ggml_backend_dev_backend_reg(gpu))) == "MTL",
            "Metal unavailable");
    return cpu;
}

static void serve(const char *file, bool gpqa) {
    auto cpu = check_devices();
    const llama_model_tensor_buft_override overrides[] = {
        {"per_layer_token_embd", ggml_backend_dev_buffer_type(cpu)}, {nullptr, nullptr}};
    auto mp = llama_model_default_params();
    mp.n_gpu_layers = gpqa ? 31 : -1;
    if (gpqa) mp.use_extra_bufts = false;
    mp.load_mode = LLAMA_LOAD_MODE_MMAP;
    mp.lazy_mode = LLAMA_LAZY_MODE_ON;
    mp.tensor_buft_overrides = overrides;
    auto model = owned<llama_model_free>(llama_model_load_from_file(file, mp));
    auto vocab = llama_model_get_vocab(model.get());
    require(llama_vocab_n_tokens(vocab) == 248320, "unexpected vocabulary");
    auto cp = llama_context_default_params();
    cp.n_ctx = gpqa ? 6144 : 16384;
    cp.n_batch = 512;
    cp.n_ubatch = gpqa ? 128 : 256;
    cp.n_seq_max = 1;
    auto ctx = owned<llama_free>(llama_init_from_model(model.get(), cp));
    auto batch = owned<llama_batch_ext_free>(llama_batch_ext_init(ctx.get()));
    std::cout << "READY" << std::endl;
    int n, cap;
    uint32_t seed;
    while (std::cin >> n >> cap >> seed) {
        require(n > 0 && n <= 6144 && cap > 0 && cap <= 8192, "invalid budget");
        std::vector<llama_token> ids(n);
        for (auto &id : ids) {
            require((std::cin >> id) && id >= 0 && id < 248320, "invalid input");
        }
        llama_memory_clear(llama_get_memory(ctx.get()), true);
        auto sampler = owned<llama_sampler_free>(
            llama_sampler_chain_init(llama_sampler_chain_default_params()));
        llama_sampler_chain_add(sampler.get(), llama_sampler_init_top_k(20));
        llama_sampler_chain_add(sampler.get(), llama_sampler_init_top_p(0.95f, 1));
        llama_sampler_chain_add(sampler.get(), llama_sampler_init_temp(1.0f));
        llama_sampler_chain_add(sampler.get(), llama_sampler_init_dist(seed));
        for (int i = 0; i < n; i += 512) {
            decode(ctx.get(), batch.get(), ids.data() + i, std::min(n - i, 512), i);
        }
        for (int i = 0; i < cap; ++i) {
            const llama_token token = llama_sampler_sample(sampler.get(), ctx.get(), -1);
            require(token >= 0 && token < 248320, "invalid output");
            std::cout << "T " << token << std::endl;
            if (llama_vocab_is_eog(vocab, token) || i + 1 == cap) break;
            decode(ctx.get(), batch.get(), &token, 1, n + i);
        }
        std::cout << "DONE" << std::endl;
    }
}

int main(int argc, char **argv) {
    const bool gpqa = argc == 3 && std::string(argv[2]) == "--gpqa-31";
    if (argc != 2 && !gpqa) return 2;
    if (std::string(argv[1]) == "--version") {
        std::cout << "qwentum-metal-v1 " << ggml_version() << std::endl;
        return 0;
    }
    try {
        llama_backend_init();
        if (std::string(argv[1]) == "--devices") {
            check_devices();
            std::cout << "Metal and CPU available" << std::endl;
        } else {
            serve(argv[1], gpqa);
        }
        llama_backend_free();
    } catch (const std::exception &error) {
        std::cerr << error.what() << std::endl;
        return 1;
    }
}
