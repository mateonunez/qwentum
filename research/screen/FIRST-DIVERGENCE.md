# P119.v1 · First Divergence

[Italiano](../../docs/it/prima-divergenza.md) · [Hypothesis](http://127.0.0.1:5173/#hypotheses/P119/en) · [Open the Lab](http://127.0.0.1:5173/#lab/view/P119/en)

**On hold.** The rule was proposed after inspecting the same 31 GPQA questions. This is a paired replay of the [UD comparison](../../benchmark/bench-ud-series-v2.json). Only its input paths ran on Qwen4 Unsloth UD-IQ3_XXS. The new policy has no native timing or independent validation.

## What the fork means

For a shared prefix, read the Original and H16.3 output rows with the same sampler state and random draw. At the first different token, take H16.3 if it emits CLOSE while Original continues. Otherwise retain Original. A common stop, end of sequence or identical run stays with Original. Follow the selected decoder through the answer. The decision can be made from that prefix alone. The replay uses its entire recorded continuation without splicing tokens.

The edit changes the score of CLOSE. Even if CLOSE is never drawn, inserting it among the top 20 can lower the cumulative probability of the leading tokens below the 0.95 threshold. Another ordinary token can enter the retained set. The same draw can then select a different token. On 18 of 31 H16.3 pairs the first difference was between two ordinary tokens. In the other 13 the edit closed first.

| Path | Correct | Wrong | Invalid | Unfinished | Emitted | Reasoning | Correct lost vs Original |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 10 | 4 | 4 | 13 | 64,058 | 63,441 | 0 |
| H16.3 | 14 | 12 | 5 | 0 | 14,143 | 13,444 | 3 |
| H16.2 | 14 | 11 | 5 | 1 | 22,216 | 21,552 | 0 |
| P119 replay | 15 | 4 | 3 | 9 | 45,286 | 44,809 | 0 |

One wrong answer was corrected. Three unfinished answers and one invalid answer became correct. Another unfinished answer became wrong. Short gained two correct answers (6/11) with 13.1% fewer emitted tokens. Long gained three (9/20) with 31.1% fewer. The combined 29.3% saving excludes routing overhead. H16.2 costs 23,070 fewer emitted tokens for one fewer correct answer overall. The Lab also applies the rule to H37, H16.2 and H29 as exploratory controls.

## How much does timing explain?

Choose exactly five edited paths on Short and eight on Long. Among selections costing at most 45,286 emitted tokens, 1,151,620 of 38,898,015 (2.96%) gain at least five correct answers without losing any. Now also preserve the number selected in each time band. Use the zero-based first split and start a new band at 80, 128, 192, 256, 384 and 512. The fraction rises to 2,662 of 12,941 (20.57%). All 19,200 time-matched assignments avoid losses before filtering on cost. The losses fall in bands where the rule always picks Original. These descriptive counts cannot establish a predictive effect.

Freeze one rule before evaluating new questions and seeds. Check native prefix parity, compare H16.2 and a time-matched control, report each error category and include all readout costs. Repeat independently. [Coupling theory](https://arxiv.org/abs/2408.07978) motivates a separate sampler control. Changing the coupling changes paired paths even when each marginal stays fixed.

## When CLOSE has zero probability

The Lab includes a synthetic example of [nucleus sampling](https://arxiv.org/abs/1904.09751) after top-k. Moving only the unnormalized weight of CLOSE from 0.01 to 2 lets a fourth ordinary token through. The first token drops from 62.50% to 60.61%. A draw of 0.61 now selects the second token. CLOSE has zero probability after filtering in both cases.

Here is the [calculation](nucleusWindow.js). Order K ordinary weights from largest to smallest. Let Sⱼ be the sum through j, n the first index with Sₙ ≥ p Sₖ, a the next weight (zero at the end), and c the weight of CLOSE on the same scale. Ordinary tokens win ties. Exactly one extra ordinary token enters while CLOSE stays excluded when

```text
Sₙ / p − Sₖ₋₁ < c ≤ a
```

The left inequality puts the first n tokens below the new cutoff p(Sₖ₋₁ + c). The right one ensures that the next ordinary token still comes first and suffices. With the common inverse CDF draw, disagreement across this boundary has probability a/(Sₙ + a) times the sum of Sⱼ/Sₙ for j from 1 to n. Each term counts one disjoint interval swept by a moving boundary. In the example this gives 7.61% over uniform draws. A maximal coupling can reduce it to 3.03% while preserving each distribution. This diagnostic is independent of the GPQA grades.

## Reproduction

The Lab recomputes each selection from the [public aggregate](first-divergence-v1.json). Each group stores a 4 × 4 transition matrix in row-major order, Original by edit, and two token totals per measure. Grade order is correct, wrong, invalid, unfinished. Missing data disables the view. With the original sealed local archive, compare the [read-only export](first_divergence.py) byte for byte from the repository root.

```sh
python3 -IB research/screen/first_divergence.py | cmp - research/screen/first-divergence-v1.json
```

The export reads 248 recorded sequences once, including 124 reused references. It emits no prompts, answer keys, token sequences or per-question grades. Neither opening the Lab nor reproducing the export runs inference.
