# Qwentum benchmarks

[Operator guide](../docs/benchmarks.md) · [Italiano](../docs/it/benchmark.md) · [Current grouped runs](../docs/grouped-gpqa.md) · [Gruppi GPQA](../docs/it/gruppi-gpqa.md)

## Find the right protocol

| Study | Source of truth | How to read it |
| --- | --- | --- |
| Grouped GPQA on Unsloth UD-IQ3_XXS | [Initial panel](bench-ud-round-v1.json), [round runner](ud_round.py) and [saved revisions](ud_group.py) | Short uses 11 questions at 1,024 tokens. Long uses 20 different questions at 4,096. Count each version, including controls, once per question. Approve one revision and panel at a time. |
| Independent confirmation | [Roster](redux-clock-v2.json), [pilot](ud_clock_pilot.py), [audit](ud_clock_audit.py), [replacements](ud_clock_panel.py), [release checks](ud_clock_release.py), [operator guide](../docs/decisions.md#independent-confirmation) and [Italiano](../docs/it/decisioni.md#conferma-indipendente) | Rehearse on 12 separate Redux questions. The 500-question study requires pilot receipts, an external signature and separate approval. Use the reviewed question set r2 with the original roster r1. |
| Official task pilot | [128K profile](ud-official-128-v1.json), [results](../docs/calibration.md) and [calibration preview](ud_calibration.py) | Original reached its limit on Coq. DeepSWE paused and NL2Repo has no attempt. Compare 8K and 16K per turn before raising the total. Home reservations only save times. |
| Earlier Unsloth comparisons | [Selection](bench-ud-series-v2.json), [Future and P119](../docs/future-gpqa.md) and [budget pilot](../docs/evening.md) | Historical receipts remain paired with their original protocols. Reusing an observation leaves the number of measured trials unchanged. |
| Compact | [Ultima](ULTIMA.md), [local formula editor](../docs/gpqa-screening.md) and [earlier contracts](CONTRACTS.md) | Q8 edits and their results belong to the Compact runtime. The 347° paired experiment below used a separate matrix edit and a local question bank. |

[Overview](http://127.0.0.1:5173/#home/live/en) links to the active stage and [scheduled revisions](../docs/grouped-gpqa.md#schedule-a-round). A timer records intent. Confirm execution from the matching session and count only graded rows. Keep model assets, prompts, keys, traces, scheduling records and approval values private.

## Archived 347° paired experiment

Open the archived results in [Italian](http://127.0.0.1:5173/#archivio/local/it) or [English](http://127.0.0.1:5173/#archivio/local/en). The [Ultima live view](http://127.0.0.1:5173/#ultima/live/en) shows the ranking, plan and individual questions. See [Ultima](ULTIMA.md) for the comparison rules and limits.

History contains the [High reasoning trajectories](TRAJECTORIES.md), [84-question comparison and follow-ups](CONFIRMATION.md), [output edits and validation costs](EFFICIENCY.md), [earlier pilot](HIGH.md), [margin experiment](MARGINS.md) and [phase forecast and GPQA evaluation](GPQA.md). The local test language is independent of the interface language. The app loads the [English run](../public/benchmark-en.json) and the [Italian run](../public/benchmark.json) without starting inference. Open a row for the exact prompt, generated text and first-token probabilities. Download the corresponding JSON for token IDs, model hashes and measurements.

## Results on December 12, 2026

| Local test | Original | 347° |
|---|---:|---:|
| English, correct answers | 39/48 | 39/48 |
| Italian, correct answers | 33/48 | 32/48 |
| English, median first token | 615.8 ms | 615.6 ms |
| English, median completion | 693.6 ms | 686.5 ms |
| English, p95 completion | 864.6 ms | 866.9 ms |

Every English prompt produced identical generated tokens across versions. The loss of one correct answer in Italian did not recur in English. The language comparison is exploratory. Translation changes tokenization, and the 12 Italian language items still include Italian examples. Both runs share the order of the questions and answer options.

## Experiment

The experimental unit is one prompt. We selected 347° from a lexical projection before observing task scores. The question bank is a small local diagnostic set with four groups of 12. Each letter is correct three times per group. The answer key is the first option in each source row, shuffled with seed 347 before tokenization. No examples, prior chats or tools enter the prompt. The system template uses reasoning effort off.

The numerical model is Qwen4-35B-A3B Compact with the original 2,048 × 512 shared-expert down projection at layer 39 restored to BF16 in both arms. The file stores that matrix as BF16. The native engine reports serving it as Q8_0 during execution. The rest of the model remains quantized. The experimental arm replaces 4,086 entries of columns 233 and 466 using the same JavaScript transformation as the lab, θ = 45° and φ = 347°. This baseline differs from both a stock Compact installation and a fully BF16 checkpoint.

Strata Metal 0.1.77 runs one separate process per arm. The Italian order was A/B/A and the English order was A/B/B/A, where A is original and B is edited. Each reads the same token IDs over a private pipe with greedy decoding, no external draft model and no prompt cache. There is no HTTP listener or persistent service. The runner clones the GGUF and dense pack on APFS, appends the BF16 matrix to each copy, updates only the matching descriptors and removes the copies on exit. Paths, offsets and checks are specific to this local build. Model files, profiles and global environment settings are left untouched.

## Scoring and limitations

A one-token pilot revealed Markdown formatting. For the main run we allow eight tokens on every prompt, stopping at EOS. We parse an initial uppercase A–D after spaces and asterisks, and count a missing letter as wrong. Explanations can be truncated. The primary metric is exact letter accuracy with paired corrections and regressions.

The chart is a diagnostic on the first token only. We compute softmax in float64 over the 248,320 dumped logits. A first token of `**` can precede a correct letter while assigning low probability to that letter at position one. The mean loss is the negative log probability of the expected letter at that position, in nats. It is sensitive to formatting. Neither loss nor the geometric proxy independently demonstrates behavioral improvement.

The duplicate original must reproduce all first-token logits and all generated token IDs. Each dump must be finite and agree with the token emitted by the engine. A custom forward-pass prototype failed a baseline sanity check and was discarded. Only native Metal results enter the report.

### Format and answer choice

For letter tokens S = {A, B, C, D} and answer y, the first-token loss splits exactly into −ln P(S) and −ln P(y | S). We average per-question terms in nats. The English edit increased P(S) on 47/48 prompts. Mean format loss fell by 0.02559, while mean conditional choice loss rose by 0.00733. This explains the overall reduction of 0.01826 without any improvement in generated answers. The conditional calculation only examines the first position. It cannot evaluate the letter generated after a Markdown prefix.

### Timing on Apple M4 Pro

The weight edit is a direct classical computation with zero gradient steps. With the matrix in memory, the transform, numerical checks and BF16 export took a median 0.204 ms (101 measurements after 20 warm-ups). The standalone command took 74.9 ms (15 measurements after one warm-up), including Node startup, file input, the same edit and 2 MiB of output to a pipe. These numbers exclude phase selection, model integration and evaluation. Both paths return byte-identical matrices.

For each English process, staging the local clone and patch took a median 889 ms and launching the engine to READY took a median 24.1 s across the four runs. We excluded one warm-up per process. A monotonic timer runs from writing pretokenized input to the first token and to DONE. This includes local communication and diagnostic logit capture. Tokenization and scoring are outside the timer. The 192 scored requests took 129.37 s in total within these timing boundaries. Long-form generation and training throughput were outside the experiment.

Each version pools two sets of 48 requests for its median and linearly interpolated p95. For each prompt we also subtract the mean of A1 and A2 from the mean of B1 and B2. The median of those 48 differences is −1.8 ms. The median of the 96 absolute differences between same-version repeats is 11.5 ms. With only two runs per version, this provides little evidence for a speedup. The Italian report has no timing measurements.

### Published reference

The [Qwen4-35B-A3B model card](https://huggingface.co/Qwen/Qwen4-35B-A3B#benchmark-results) and its [score chart](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png) report GPQA 86.9, DeepSWE v1.1 61.8, NL2Repo 51.7, Work360 42.9 and Terminal Bench 4.1 21.2. Qwen credits Artificial Analysis for Terminal Bench 4.1. [GPQA](https://arxiv.org/abs/2311.12022) uses expert science questions with multiple choices. Our questions, model precision and generation protocol differ. We did not reproduce those suites or use them to select an edit. For a stronger test, lock the phase on a development split and evaluate held-out questions with the same scoring protocol in both arms.

## Reproduction on the same machine

The UI and tests only require Node and the local fixture. The second command below launches **Compact inference** and replaces the English report after validation. Use it only with explicit operator approval, the original installed model and engine, an idle machine and an isolated checkout. Preserve the published report and digest. Omit `--english` to reproduce the Italian run instead. The cache directory holds private intermediate logits and logs.

```sh
npm test
uv run --no-project --isolated --python 3.12 --with numpy==2.5.5 --with tokenizers==0.23.3 python benchmark/run.py --english
npm test
npm run build
```
