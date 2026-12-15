// Private UD development bridge. No scored task or weight edit can be requested here.
#include "llama.h"
#include <CommonCrypto/CommonDigest.h>
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstring>
#include <iostream>
#include <memory>
#include <sstream>
#include <stdexcept>
#include <vector>

using Clock = std::chrono::steady_clock;
using Tokens = std::vector<int>;
using Cache = std::vector<uint8_t>;
using State = std::array<float, 2048>;
using Key = std::array<uint64_t, 32>;
constexpr int V = 248320, CLOSE = 248069, CAP = 4096;
constexpr uint32_t SEED = 74112;

static void check(bool valid, const char* message) {
    if (!valid)
        throw std::runtime_error(message);
}
template <auto destroy, class T> static auto own(T* p) {
    check(p, "native allocation failed");
    return std::unique_ptr<T, decltype(destroy)>(p, destroy);
}
template <class T> void put(std::ostream& out, const T& v) {
    out.write(reinterpret_cast<const char*>(&v), sizeof(v));
}

static auto sampler(uint32_t seed) {
    auto s = own<llama_sampler_free>(llama_sampler_chain_init(llama_sampler_chain_default_params()));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_k(20));
    llama_sampler_chain_add(s.get(), llama_sampler_init_top_p(0.95f, 1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_temp(1));
    llama_sampler_chain_add(s.get(), llama_sampler_init_dist(seed));
    return s;
}

struct Draw {
    int token, size;
    int ids[20];
    float probs[20];
};

static Draw observe(llama_sampler* s, const float* logits, int size) {
    std::vector<llama_token_data> choices(size);
    for (int i = 0; i < size; ++i)
        choices[i] = {i, logits[i], 0};
    llama_token_data_array a = {choices.data(), choices.size(), -1, false};
    llama_sampler_apply(s, &a);
    check(a.size > 0 && a.size <= 20 && a.selected >= 0 && size_t(a.selected) < a.size, "bad support");
    Draw d{};
    d.token = a.data[a.selected].id;
    d.size = int(a.size);
    for (int i = 0; i < d.size; ++i) {
        d.ids[i] = a.data[i].id;
        d.probs[i] = a.data[i].p;
    }
    llama_sampler_accept(s, d.token);
    return d;
}

static void smoke() {
    float z[32]{};
    for (int i = 0; i < 32; ++i)
        z[i] = -0.07f * i;
    auto stream = sampler(SEED);
    for (int t = 0; t <= 512; ++t) {
        observe(stream.get(), z, 32);
        auto copy = own<llama_sampler_free>(llama_sampler_clone(stream.get()));
        auto control = sampler(SEED);
        float singleton = 0;
        for (int j = 0; j <= t; ++j)
            observe(control.get(), &singleton, 1);
        for (int k = 0; k < 8; ++k) {
            Draw a = observe(copy.get(), z, 32), b = observe(control.get(), z, 32);
            check(!std::memcmp(&a, &b, sizeof(a)), "clone lost sampler position");
        }
    }
    std::cout << "513 clone positions verified on synthetic logits\n";
}

struct Heads {
    std::array<State, 5> rows;
    int captured = 0;
    static bool callback(ggml_tensor* tensor, bool ask, void* data) {
        const auto* w = tensor->src[0];
        const auto* x = tensor->src[1];
        if (ask)
            return tensor->op == GGML_OP_MUL_MAT && tensor->ne[0] == V && w && x &&
                   w->type == GGML_TYPE_Q6_K && w->ne[0] == 2048 && w->ne[1] == V &&
                   x->type == GGML_TYPE_F32 && x->ne[0] == 2048 && x->ne[1] >= 1 && x->ne[2] == 1 &&
                   x->ne[3] == 1 && x->nb[0] == sizeof(float);
        auto& self = *static_cast<Heads*>(data);
        self.captured = int(std::min<int64_t>(5, x->ne[1]));
        for (int i = 0; i < self.captured; ++i) {
            auto offset = (x->ne[1] - self.captured + i) * x->nb[1];
            ggml_backend_tensor_get(x, self.rows[i].data(), offset, sizeof(State));
        }
        return true;
    }
};

struct Session {
    llama_context* ctx;
    llama_batch_ext* batch;
    const llama_vocab* vocab;
    Heads& heads;

    void decode(const int* tokens, int n, int pos, bool all = false) {
        heads.captured = 0;
        llama_batch_ext_clear(batch);
        for (int j = 0; j < n; ++j) {
            int idx = llama_batch_ext_add_token(batch, 0, tokens[j]);
            llama_pos at[] = {pos + j, pos + j, pos + j, 0};
            check(idx >= 0 && llama_batch_ext_set_pos(batch, idx, at) &&
                      llama_batch_ext_set_output_logits(batch, idx, all || j + 1 == n),
                  "invalid batch");
        }
        check(llama_process(ctx, LLAMA_PROCESS_TYPE_DECODE, batch) == 0, "decode failed");
    }
    void prefill(const Tokens& prompt) {
        llama_memory_clear(llama_get_memory(ctx), true);
        for (int i = 0; i < int(prompt.size()); i += 512)
            decode(prompt.data() + i, std::min(int(prompt.size()) - i, 512), i);
    }
    bool end(int token) const {
        check(token >= 0 && token < V, "bad token");
        return llama_vocab_is_eog(vocab, token);
    }
    Cache save() {
        size_t n = llama_state_seq_get_size(ctx, 0);
        check(n && n < 512ULL * 1024 * 1024, "unexpected state size");
        Cache bytes(n);
        size_t used = llama_state_seq_get_data(ctx, bytes.data(), n, 0);
        check(used && used <= n, "snapshot failed");
        bytes.resize(used);
        return bytes;
    }
    void restore(const Cache& bytes) {
        llama_memory_clear(llama_get_memory(ctx), true);
        check(llama_state_seq_set_data(ctx, bytes.data(), bytes.size(), 0) == bytes.size(), "restore failed");
    }
    Draw draw(llama_sampler* s) {
        auto copy = own<llama_sampler_free>(llama_sampler_clone(s));
        const float* logits = llama_get_logits_ith(ctx, -1);
        check(logits, "missing logits");
        Draw d = observe(copy.get(), logits, V);
        check(llama_sampler_sample(s, ctx, -1) == d.token, "native sampler divergence");
        return d;
    }
    static void emit_cache(std::ostream& out, const Cache& bytes) {
        std::array<uint8_t, CC_SHA256_DIGEST_LENGTH> digest;
        CC_SHA256(bytes.data(), static_cast<CC_LONG>(bytes.size()), digest.data());
        put(out, digest);
    }
    // A natural trajectory with disposable branches. A sampled CLOSE at t still has intact prefix x[:t].
    void run(std::ostream& out, const Tokens& prompt, uint32_t seed, bool calibration, bool branches) {
        const Tokens fixed = calibration ? Tokens{80, 128, 192, 256, 384, 512} : Tokens{32, 64, 128, 256};
        auto s = sampler(seed);
        prefill(prompt);
        const int n = int(prompt.size());
        std::array<State, 32> window;
        bool closed = false;
        int cap = calibration ? 517 : CAP;
        for (int t = 0; t < cap; ++t) {
            if (!calibration && !closed && t <= 256) {
                check(heads.captured > 0, "projection unavailable");
                window[t % 32] = heads.rows[heads.captured - 1];
            }
            int id;
            if (calibration) {
                Draw d = draw(s.get());
                id = d.token;
                put(out, d);
            } else {
                id = llama_sampler_sample(s.get(), ctx, -1);
                put(out, id);
            }
            if (!closed && std::find(fixed.begin(), fixed.end(), t) != fixed.end()) {
                Cache bytes = save();
                emit_cache(out, bytes);
                if (!calibration) {
                    for (int j = t - 31; j <= t; ++j)
                        put(out, window[j % 32]);
                }
                if (branches) {
                    for (int k = 0; k < (calibration ? 5 : 1); ++k) {
                        // This sampler chain has no history penalties. Cloning after draw t aligns the next
                        // draw.
                        auto arm = !calibration || k == 1
                                       ? own<llama_sampler_free>(llama_sampler_clone(s.get()))
                                       : sampler(k == 0 ? SEED : SEED + k + 1);
                        decode(&CLOSE, 1, n + t);
                        auto z = llama_get_logits_ith(ctx, -1);
                        check(z, "missing letter scores");
                        for (int l = 32; l < 36; ++l)
                            put(out, z[l]);
                        const int count = calibration ? 8 : CAP - t - 1;
                        for (int i = 0; i < count; ++i) {
                            int token;
                            if (calibration || i == 0) {
                                Draw d = draw(arm.get());
                                token = d.token;
                                put(out, d);
                            } else {
                                token = llama_sampler_sample(arm.get(), ctx, -1);
                                put(out, token);
                            }
                            if (end(token) || i + 1 == count)
                                break;
                            decode(&token, 1, n + t + 1 + i);
                        }
                        restore(bytes);
                        check(save() == bytes, "restored cache changed");
                    }
                }
            }
            if (id == CLOSE)
                closed = true;
            if (end(id) || (calibration && closed) || t + 1 == cap)
                break;
            decode(&id, 1, n + t);
        }
    }

    static Key key(const State& h) {
        Key result{};
        for (int j = 0; j < 2048; ++j)
            if (h[j] >= 0)
                result[j / 64] |= uint64_t(1) << (j % 64);
        return result;
    }
    static int choose(const Tokens& ids, const std::vector<Key>& keys) {
        const int t = int(ids.size()) - 1;
        if (t < 8 || t + 5 >= CAP)
            return -1;
        int best = 0, donor = -1, distance = 2049;
        for (int s = t - 4; s >= 0; --s) {
            if (ids[s] != ids[t])
                continue;
            int len = 1, d = 0;
            while (s >= len && ids[s - len] == ids[t - len])
                ++len;
            if (len < best)
                continue;
            if (!keys.empty())
                for (int j = 0; j < 32; ++j)
                    d += __builtin_popcountll(keys[t][j] ^ keys[s][j]);
            if (len > best || d < distance) {
                best = len;
                donor = s;
                distance = d;
            }
        }
        return donor;
    }
    // One target draw per committed token. Tentative state never enters the keys or sampler.
    void exact(std::ostream& out, const Tokens& prompt, uint32_t seed, int mode) {
        const bool signs = mode == 4;
        auto s = sampler(seed);
        prefill(prompt);
        Tokens ids;
        std::vector<Key> keys;
        auto append = [&](int i, int count) {
            if (signs) {
                check(heads.captured > 0 && (count == 1 || heads.captured == count),
                      "batched keys unavailable");
                keys.push_back(key(heads.rows[count == 1 ? heads.captured - 1 : i]));
            }
            int next = llama_sampler_sample(s.get(), ctx, count == 1 ? -1 : i);
            ids.push_back(next);
            return end(next) || int(ids.size()) == CAP;
        };
        bool done = append(0, 1);
        std::array<int, 5> matched{};
        while (!done) {
            int pos = int(prompt.size() + ids.size()) - 1;
            int donor = mode == 2 ? -1 : choose(ids, keys);
            if (donor < 0) {
                decode(&ids.back(), 1, pos);
                done = append(0, 1);
                continue;
            }
            Cache bytes = save();
            int offer[] = {ids.back(), ids[donor + 1], ids[donor + 2], ids[donor + 3], ids[donor + 4]};
            decode(offer, 5, pos, true);
            int i = 0;
            for (; i <= 4; ++i) {
                done = append(i, 5);
                if (done || i == 4 || ids.back() != offer[i + 1])
                    break;
            }
            ++matched[i];
            if (!done && i < 4) {
                restore(bytes);
                for (int k = 0; k <= i; ++k)
                    decode(&offer[k], 1, pos + k);
            }
        }
        put(out, int(ids.size()));
        for (auto id : ids)
            put(out, id);
        put(out, matched);
    }
};

static void serve(const char* path, int mode) {
    auto cpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_CPU);
    auto gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_IGPU);
    if (!gpu)
        gpu = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_GPU);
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
    auto model = own<llama_model_free>(llama_model_load_from_file(path, mp));
    auto vocab = llama_model_get_vocab(model.get());
    check(llama_vocab_n_tokens(vocab) == V && llama_model_n_embd(model.get()) == 2048, "model drift");
    auto cp = llama_context_default_params();
    cp.n_ctx = 6144;
    cp.n_batch = 512;
    cp.n_ubatch = 128;
    cp.n_seq_max = 1;
    Heads heads;
    if (mode < 2 || mode == 4) {
        cp.cb_eval = Heads::callback;
        cp.cb_eval_user_data = &heads;
    }
    auto ctx = own<llama_free>(llama_init_from_model(model.get(), cp));
    auto batch = own<llama_batch_ext_free>(llama_batch_ext_init(ctx.get()));
    Session session{ctx.get(), batch.get(), vocab, heads};
    int n;
    uint32_t seed;
    while (std::cin >> n >> seed) {
        check(n > 0 && n <= 2048 && seed >= SEED && seed <= SEED + 2, "invalid input");
        Tokens ids(n);
        for (int& token : ids)
            check((std::cin >> token) && token >= 0 && token < V, "bad input");
        std::ostringstream result(std::ios::binary);
        auto start = Clock::now();
        if (mode == 0)
            session.run(result, ids, seed, true, false);
        if (mode <= 1)
            session.run(result, ids, seed, mode == 0, true);
        else
            session.exact(result, ids, seed, mode);
        double secs = std::chrono::duration<double>(Clock::now() - start).count();
        std::string data = result.str();
        put(std::cout, int(data.size()));
        put(std::cout, secs);
        std::cout.write(data.data(), data.size());
        std::cout.flush();
        check(bool(std::cout), "broken output");
    }
}

int main(int argc, char** argv) {
    try {
        if (argc == 2 && std::string(argv[1]) == "--check-sampler") {
            smoke();
            return 0;
        }
        check(argc == 3 && std::strlen(argv[2]) == 1 && argv[2][0] >= '0' && argv[2][0] <= '4',
              "unknown operation");
        llama_backend_init();
        serve(argv[1], argv[2][0] - '0');
        llama_backend_free();
    } catch (const std::exception& e) {
        std::cerr << e.what() << std::endl;
        return 1;
    }
}
