# High reasoning trajectories

[Live in English](http://127.0.0.1:5173/#benchmark/en) · [Italian dashboard](http://127.0.0.1:5173/#benchmark) · [Measurements](../public/trajectories.json) · [Frozen predictions](trajectory-plan.json)

## Question

Can a phase make the keyed answer lead earlier and keep its lead without losing previously correct choices? This is a within-panel test of a new phase. The [six English GPQA prompts](HIGH.md) were selected after earlier first-token results and have already been examined. They cannot establish generalization to fresh questions.

The edit, model, equipment and prompt order match the earlier [opposite-phase experiment](MARGINS.md). Only two columns of the layer 39 projection change. A temporary copy holds the BF16 matrix. The runtime confirms Q8_0 execution. The original matrix and model files are left untouched. All phase calculations are classical.

## What we measure

Run Qwen4 Compact with High effort, greedy decoding, no prompt cache and a 1,024-token generation budget. Each version generates its own prefix in one uninterrupted request per question. Probe separate replays of that prefix at 0, 64, 128, 256, 512 and 1,024 reasoning tokens. Append the reasoning stop token and inspect the first A–D logits. If the model ended reasoning earlier, probe that endpoint once and discard later checkpoints. The zero-token probe uses the High system message. It differs from the earlier Off prompt.

For each distractor j compute the logit difference dⱼ(t) between the key and j. The margin m(t) is the smallest of the three differences. A positive value means that the key wins a forced choice at that prefix. No reasoning text or token sequence goes into the dashboard or score files.

- **First positive** is the earliest observed m(t) > 0.
- **Stable from** is the earliest positive checkpoint with at least one later distinct reading and only strictly positive readings through the observed endpoint. Zero breaks a streak. An isolated positive endpoint is insufficient. A stable start of 0 means the answer already led and never lost its lead at the sampled checkpoints.
- **Earlier or later** compares two observed stable starts. **New or lost** means only one version achieved stability.
- **Correction or regression** compares endpoint signs. End times can differ when reasoning finishes early.

Lines between markers are visual guides. Exact crossing times, positivity between checkpoints and persistence beyond the window are unknown. Reasoning can diverge between versions. This means the measured effect includes both the projection change and subsequent generation. The scores are conditional choices, not final generated answers or demonstrated inference savings.

## Predicting a new phase

The calibration phases are 294°, 54° and 174°, spaced 120° apart. For each question, checkpoint and distractor fit

    dⱼ(t, φ) = aⱼ(t) + bⱼ(t) cos φ + cⱼ(t) sin φ
    m(t, φ) = minⱼ dⱼ(t, φ)

Fit each distractor separately because the strongest competitor can change. Keep only interior checkpoints present in all four calibration and baseline trajectories for a question. The last forecast slot represents the endpoint within the budget. A natural stop before 1,024 is never counted repeatedly as evidence of stability. The original supplies the comparison and does not enter the harmonic fit.

The three points determine three coefficients exactly. They supply no independent fit check. In particular, changing the phase can change the next generated token and break the smoothness assumed by this model.

Evaluate all 360 integer angles. Rank the 357 unmeasured ones lexicographically by minimizing terminal regressions, lost stable answers and delays, then maximizing newly stable answers, earlier stable starts and terminal corrections. Break ties by the smaller sum of stable start times, then the larger minimum margin in the stable suffixes, then the smaller degree. This picks a test angle even when no predicted improvement meets all criteria. Preserve its matrix hash, coefficients, scores and input digest before loading that version.

A phase passes the timing criterion if at least one question becomes stable or stabilizes earlier, with no delay, lost stability or final regression. An accuracy gain additionally needs a correction. Compare the selected angle with simply carrying forward the original outcomes. Exact stable start agreement includes pairs where both lack stability. Comparing six related questions is descriptive.

## Results on December 12, 2026

The forecast favored 70° through 72°. The selected 72° ranked first with a weakest protected margin of only +0.0055. It predicted that Main #101 would become stable at 512, that #115 would hold from 256 and that #138 would hold from 512.

| Stable from, reasoning tokens | Original | 294° | 54° | 174° | Forecast 72° | Observed 72° |
|---|---:|---:|---:|---:|---:|---:|
| Main #101 | — | — | — | 256 | 512 | — |
| Main #69 | 0 | 0 | 0 | 0 | 0 | 0 |
| Diamond #66 | 64 | 64 | 64 | 64 | 64 | 64 |
| Diamond #115 | 256 | 256 | 256 | — | 256 | — |
| Main #138 | 512 | — | 512 | — | 512 | 256 |
| Main #85 | — | — | — | — | — | — |

The 72° model got Main #138 to a stable lead one checkpoint earlier. It lost stability on Diamond #115 and failed to fix Main #101. Its endpoint signs matched the original on all six questions. Main #138 ran to the cap despite the earlier lead. Its original reasoning ended at 529 tokens.

Of 35 distinct comparable probes, the forecast matched 30 signs with a mean absolute error of 0.749 logits. Carrying the original margins forward matched 31 with error 1.115. Using the three calibration margins' arithmetic mean matched 31 with error 0.643. These checkpoints are correlated. The harmonic fit did not beat the simple mean on the held-out phase.

The 54° calibration used 5,104 reasoning tokens compared with 5,311 for the original. Generation took 106.8 versus 112.1 seconds, excluding probe replays. Only two questions ended naturally in either version. This is exploratory timing on the calibration panel.

The model forecast an earlier stable start for #138 at 74° through 126° but also a delay for #115. We [reserved 100°](earlier-plan.json), the midpoint, in a separate exploratory check. Those curves and costs are part of the [efficiency report](../public/efficiency.json). The primary forecast remains locked.

## Local reproduction

Use a separate copy without the two trajectory artifacts and the [same runtime and data](MARGINS.md). The source is [GPQA](https://github.com/idavidrein/gpqa/tree/56686c06f5e19865c153de0fdb11be3890014df7), © Irving David Rein under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original text and keys stay outside the report.

```sh
uv run --no-project --isolated --index-url https://pypi.org/simple --python 3.12 \
  --with numpy==2.5.5 --with tokenizers==0.23.3 python -u benchmark/trajectory.py
uv run --no-project --isolated --index-url https://pypi.org/simple --python 3.12 \
  --with numpy==2.5.5 --with tokenizers==0.23.3 python -u benchmark/trajectory.py --verify
npm test
npm run build
```

The runner atomically replaces the public report. The live view polls every five seconds until completion. Restart the appropriate command after an interruption. Only complete arms are reused. The verification command checks any existing frozen plan before running. The tests reconstruct the matrices, compare the original and 294° endpoints with the previous bounded experiment, and independently reproduce the forecast scores and ranking.

## Exploratory 100° check

At 100°, the first stable reading on Main #138 was at 256 tokens, compared with 512 on the original and a forecast of 128. Despite the earlier lead, reasoning took 1,011 tokens instead of 529. Both models gave the correct generated answer. Main #101 held a lead throughout the sampled window, while Main #69 and Diamond #115 lost their leads. The number of positive endpoint margins fell from four to three. Both models delivered two correct answers within the cap.

The forecast matched 29/35 signs, compared with 27/35 for either the original or the simple mean. Mean absolute errors were 0.772, 1.061 and 0.705 logits respectively. This is a separate follow-up. It leaves the 72° selection and its validation unchanged.
