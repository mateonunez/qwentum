# H5.1 · Predicting the first stop on Diamond 66

[Live view](http://127.0.0.1:5173/#benchmark/dimensions/en) · [Frozen predictions](h5-probe-plan.json) · [Observed results and margins](../public/dimension-probe.json) · [Signals](dimension-signals.json)

This is one development question used for calibration. The two H5 forecasts were recorded before either edited generation. H1 is a retrospective positive control. All four responses passed strict grading.

| Output row | First predicted stop | Observed reasoning tokens | Change from original | Request time |
| --- | ---: | ---: | ---: | ---: |
| Original | — | 686 | — | 18.35 s |
| H1 | 134 | 134 | −552 | 7.91 s |
| H5 · 315 | 311 | 311 | −375 | 11.31 s |
| H5 · mirror | 134 | 134 | −552 | 7.75 s |

Each time covers one request including prompt processing after warm-up. Model loading, editing and diagnostic extraction are excluded. This comparison cannot establish a latency advantage between the two 134-token runs.

## Measurement

Use the isolated Python environment in [Confirmation](CONFIRMATION.md) and run `python -B benchmark/h5_probe.py` from the repository root. The script takes the benchmark lock and runs only Diamond 66. It leaves the confirmation queue and the 12-question pilot untouched. The frozen plan checks the original row, prompt, Q8 edits and predictions on reruns.

All scored generations use Qwen4 Compact, Strata 0.1.77 Metal, English, High, greedy decoding, 1,024 new tokens and no prompt cache. Each uses an isolated copy. The H5 pair changes only the closing output row relative to the control.

The standalone logit dump was empty. Only the diagnostic pass uses a cached growing prefix, one next-token distribution at a time. Setting the replay turn token to the opening marker aligns the initial prefill boundary with the reference. The first non-stop logit hash and stop score match the original exactly. All 687 winners match the uncached sequence through its natural stop. This verifies decisions, with no claim of bitwise identity for all later logits.

At each position fit a 2,048-coordinate output state by least squares against 6,144 logits. Across 512 independent check rows the maximum relative L2 error is 2.04 × 10⁻⁷. The worst absolute error on the excluded closing logit is 2.00 × 10⁻⁶. The state cache stays local.

## Interpretation

For each decoded Q8 edit add the dot product of the state and the row difference to the original closing logit. Subtract the largest competing logit. A positive margin wins under greedy decoding. Each predicted path ends at its first win. The live generations matched every preceding token. The projection cannot predict the subsequent answer once the paths diverge.

The [315 edit and its reflection](SPECTRAL.md) use the same two anchor constraints. Their decoded edit norms were 0.292524 and 0.292389. At token 134 the original margin was −0.903. The mirror reached +3.962 and 315 remained at −2.179. The latter reached +0.279 at 311. The period is a design input, separate from the stop position.

This checks the mechanism on the fitting trajectory. To test utility, keep both rows fixed on unseen questions and compare with the original, H1 and a minimum-norm edit. Count lost correct answers, gains, invalid formats, reasoning tokens and request time separately. A unique advantage of this frequency and a quantum speedup remain untested.
