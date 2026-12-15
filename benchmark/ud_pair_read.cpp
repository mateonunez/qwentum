// P106.v2. Four uncached prefix reads. No grades, sampler or answer key.
#include "llama.h"
#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

static void check(bool valid) {
    if (!valid) throw std::runtime_error("Invalid pair read");
}
template <auto release, class T> static auto own(T* p) {
    check(p != nullptr);
    return std::unique_ptr<T, decltype(release)>(p, release);
}

static void probe(const char* path) {
    auto cpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_CPU);
    auto gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_IGPU);
    if (!gpu) gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_GPU);
    check(cpu && gpu && std::string(ggml_backend_reg_name(ggml_backend_dev_backend_reg(gpu))) == "MTL");
    const llama_model_tensor_buft_override overrides[] = {
        {"per_layer_token_embd", ggml_backend_dev_buffer_type(cpu)}, {nullptr, nullptr}};
    auto mp = llama_model_default_params();
    mp.n_gpu_layers = 31;
    mp.use_extra_bufts = false;
    mp.load_mode = LLAMA_LOAD_MODE_MMAP;
    mp.lazy_mode = LLAMA_LAZY_MODE_ON;
    mp.tensor_buft_overrides = overrides;
    auto model = own<llama_model_free>(llama_model_load_from_file(path, mp));
    check(llama_vocab_n_tokens(llama_model_get_vocab(model.get())) == 248320);
    auto cp = llama_context_default_params();
    cp.n_ctx = 6144;
    cp.n_batch = 512;
    cp.n_ubatch = 128;
    cp.n_seq_max = 1;
    auto ctx = own<llama_free>(llama_init_from_model(model.get(), cp));
    auto batch = own<llama_batch_ext_free>(llama_batch_ext_init(ctx.get()));
    std::cout << std::setprecision(9) << "READY" << std::endl;
    for (int q = 0; q < 4; ++q) {
        int n;
        check((std::cin >> n) && n > 0 && n < 6144);
        std::vector<int> ids(n);
        for (auto& i : ids) check((std::cin >> i) && i >= 0 && i < 248320);
        llama_memory_clear(llama_get_memory(ctx.get()), true);
        for (int pos = 0; pos < n; pos += 512) {
            llama_batch_ext_clear(batch.get());
            for (int j = pos; j < std::min(n, pos + 512); ++j) {
                int i = llama_batch_ext_add_token(batch.get(), 0, ids[j]);
                llama_pos at[] = {j, j, j, 0};
                check(i >= 0 && llama_batch_ext_set_pos(batch.get(), i, at) &&
                      llama_batch_ext_set_output_logits(batch.get(), i, j + 1 == n));
            }
            check(llama_process(ctx.get(), LLAMA_PROCESS_TYPE_DECODE, batch.get()) == 0);
        }
        auto* scores = llama_get_logits_ith(ctx.get(), -1);
        check(scores && std::isfinite(scores[16]) && std::isfinite(scores[17]));
        std::cout << scores[16] << " " << scores[17] << std::endl;
    }
}

int main(int argc, char** argv) {
    try {
        if (argc != 2) return 2;
        llama_backend_init();
        probe(argv[1]);
        llama_backend_free();
    } catch (const std::exception& e) {
        std::cerr << e.what() << std::endl;
        return 1;
    }
}
