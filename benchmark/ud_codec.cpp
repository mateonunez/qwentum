// Lossless byte transport to the official Q6_K codec. No model or inference context.
#include "ggml.h"
#include <array>
#include <cstdio>
#include <cstring>

int main(int argc, char **argv) {
    if (argc != 2) return 1;
    const auto type = GGML_TYPE_Q6_K;
    const auto *traits = ggml_get_type_traits(type);
    if (!traits || !traits->to_float || ggml_blck_size(type) != 256 || ggml_type_size(type) != 210) return 2;
    const bool pack = std::strcmp(argv[1], "pack") == 0;
    if (!pack && std::strcmp(argv[1], "unpack") != 0) return 3;
    std::array<float, 2048> floats{};
    std::array<unsigned char, 1680> bytes{};
    for (;;) {
        const size_t n = pack ? sizeof(floats) : sizeof(bytes);
        auto count = pack ? std::fread(floats.data(), 1, n, stdin) : std::fread(bytes.data(), 1, n, stdin);
        if (!count && std::feof(stdin)) return 0;
        if (count != n) return 4;
        if (pack) {
            if (ggml_quantize_chunk(type, floats.data(), bytes.data(), 0, 1, 2048, nullptr) != bytes.size()) return 5;
            if (std::fwrite(bytes.data(), 1, sizeof(bytes), stdout) != sizeof(bytes)) return 6;
        } else {
            traits->to_float(bytes.data(), floats.data(), floats.size());
            if (std::fwrite(floats.data(), 1, sizeof(floats), stdout) != sizeof(floats)) return 7;
        }
    }
}
