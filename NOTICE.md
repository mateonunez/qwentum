# Data and attribution

The [MIT license](LICENSE) covers Qwentum’s original code and documentation. Upstream models, datasets, fonts and other third-party materials retain their own terms.

## Model extract

The lab reads [a BF16 fixture](public/qwen4.bf16) from [Qwen4-35B-A3B, revision c93e56b](https://huggingface.co/Qwen/Qwen4-35B-A3B/tree/c93e56b88723044caa5fb44d752795e41f7a0cc8). The Qwen team releases the upstream weights under the [Apache License 2.0](public/licenses/Apache-2.0.txt). Qwentum extracted a 2,048 × 512 layer 39 projection and 13 output rows and repacked them as a raw BF16 fixture. The [loader](src/physics.js) identifies the source shard and digest. [Weight-space programming](WEIGHT-SPACE-PROGRAMMING.md) describes the layout and transformations. Keep the model license and applicable notices with distributed copies of the extract. The Compact inference model and its tokenizer are separate local inputs.

## Evaluation material

The [GPQA](https://github.com/idavidrein/gpqa/tree/56686c06f5e19865c153de0fdb11be3890014df7) data by Rein et al. are credited to Irving David Rein under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The experiments select questions, reorder options and add instructions. Qwentum reports use local identifiers, derived measurements and fingerprints. Keep source questions, keys, explanations and private traces out of contributions.

The [48-question local diagnostic](benchmark/README.md) includes its own prompts, expected choices and model responses in English and Italian. These fixtures are separate from GPQA and private task data.

See [Transfer](benchmark/TRANSFER.md#provenance-and-scoring) for the Terminal-Bench, DeepSWE and NL2Repo revisions and local sampling rules. Review each source’s terms independently before obtaining or distributing task material.

## Hypotheses videos

The [video guides](src/films/films.js) use original illustrations and music, Inter and IBM Plex Mono, and Italian speech synthesized locally with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) using the `if_sara` voice. Remotion renders the scenes. The application serves the resulting MP4s, stills and captions. It does not include speech-model parameters or the rendering environment.

## Dependencies

[package-lock.json](package-lock.json) records the JavaScript dependencies and their declared licenses. The UI bundles Inter and IBM Plex Mono via Fontsource. `npm run build` includes the project license, this notice and the original runtime dependency licenses in `dist/NOTICES.txt`. Keep that file and the copied model license at `dist/licenses/Apache-2.0.txt` with the compiled application.
