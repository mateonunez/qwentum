// Standalone b13267 bridge. The build reuses the pinned device/batch helpers
// from metal_decode.cpp without changing the historical decoder or its hash.
#include "metal_helpers.h"

constexpr int CLOSE = 248069, VOCAB = 248320;

static auto chain(uint32_t seed) {
    auto s = owned<llama_sampler_free>(llama_sampler_chain_init(llama_sampler_chain_default_params()));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_k(20));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_p(0.95f, 1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_temp(1.0f));
    llama_sampler_chain_add(s.get(), llama_sampler_init_dist(seed));
    return s;
}

// Apply the normal distribution once, then accept only the committed token.
// The next draw keeps the same RNG position, even on a forced close.
template<class Ending>
static int boundary(llama_sampler *s, const float *logits, int n, Ending ending, int &replaced) {
    std::vector<llama_token_data> choices(n);
    for (int j=0; j<n; ++j) choices[j] = {j, logits[j], 0};
    llama_token_data_array a{choices.data(), choices.size(), -1, false};
    llama_sampler_apply(s, &a);
    require(a.selected >= 0 && size_t(a.selected) < a.size, "invalid draw");
    int id = a.data[a.selected].id;
    if (id != CLOSE && !ending(id)) {
        replaced = id;
        id = CLOSE;
    }
    llama_sampler_accept(s, id);
    return id;
}

static void smoke() {
    auto a = chain(74112), b = chain(74112);
    float logits[32];
    for (int i=0; i<32; ++i) logits[i] = 0.02f*i;
    for (int t=0; t<4096; ++t) {
        int prior = -1, marker = -1;
        int original = boundary(a.get(), logits, 32, [](int){return true;}, marker);
        bool eos = t%3 == 0;
        int committed = boundary(b.get(), logits, 32, [=](int){return eos;}, prior);
        require(marker == -1 && committed == (eos ? original : CLOSE) &&
                prior == (eos ? -1 : original), "sampler drift");
    }
    std::cout << "4096 clock checks" << std::endl;
}

static void serve(const char *file, int clock) {
    auto cpu = check_devices();
    const llama_model_tensor_buft_override overrides[] = {
        {"per_layer_token_embd", ggml_backend_dev_buffer_type(cpu)}, {nullptr, nullptr}};
    auto mp = llama_model_default_params();
    mp.n_gpu_layers = 37;
    mp.use_extra_bufts = false;
    mp.load_mode = LLAMA_LOAD_MODE_MMAP;
    mp.lazy_mode = LLAMA_LAZY_MODE_ON;
    mp.tensor_buft_overrides = overrides;
    auto model = owned<llama_model_free>(llama_model_load_from_file(file, mp));
    auto vocab = llama_model_get_vocab(model.get());
    require(llama_vocab_n_tokens(vocab) == VOCAB, "unexpected vocabulary");
    auto cp = llama_context_default_params();
    cp.n_ctx = 6144;
    cp.n_batch = 512;
    cp.n_ubatch = 128;
    cp.n_seq_max = 1;
    auto ctx = owned<llama_free>(llama_init_from_model(model.get(), cp));
    auto batch = owned<llama_batch_ext_free>(llama_batch_ext_init(ctx.get()));
    std::cout << "READY" << std::endl;
    int n, cap;
    uint32_t seed;
    require((std::cin >> n >> cap >> seed) && n > 0 && (cap == 1024 || cap == 4096) &&
            n <= 6144-cap && seed > 0 && seed < UINT32_MAX &&
            (clock == -1 || (clock >= 32 && clock <= cap-32)), "invalid request");
    std::vector<llama_token> ids(n);
    for (auto &id : ids) require((std::cin >> id) && id >= 0 && id < VOCAB, "invalid input");
    auto s = chain(seed);
    llama_memory_clear(llama_get_memory(ctx.get()), true);
    for (int i=0; i<n; i+=512) decode(ctx.get(), batch.get(), ids.data()+i, std::min(n-i,512), i);
    bool closed = false;
    int replaced = -1;
    auto ending = [&](int id){return llama_vocab_is_eog(vocab,id);};
    for (int i=0; i<cap; ++i) {
        const auto token = !closed && i == clock
            ? boundary(s.get(), llama_get_logits_ith(ctx.get(), -1), VOCAB, ending, replaced)
            : llama_sampler_sample(s.get(), ctx.get(), -1);
        require(token >= 0 && token < VOCAB, "invalid output");
        closed |= token == CLOSE;
        std::cout << "T " << token << std::endl;
        if (ending(token) || i+1 == cap) break;
        decode(ctx.get(), batch.get(), &token, 1, n+i);
    }
    std::cout << "DONE\n" << replaced << std::endl;
}

int main(int argc, char **argv) {
    try {
        if (argc == 2 && std::string(argv[1]) == "--smoke") { smoke(); return 0; }
        if (argc != 3) return 2;
        llama_backend_init();
        serve(argv[1], std::stoi(argv[2]));
        llama_backend_free();
    } catch (const std::exception &error) {
        std::cerr << error.what() << std::endl;
        return 1;
    }
}
