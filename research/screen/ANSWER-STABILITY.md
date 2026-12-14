# Answer stability at matched confidence

[Lab · matched pairs](http://127.0.0.1:5173/#lab/future/P109/en) · [Lab · motion](http://127.0.0.1:5173/#lab/future/P110/en) · [Italiano](../../docs/it/stabilita.md) · [Measurements](answer-stability-v1.json)

**Exploratory screen. Retire P109.v1 and P110.v1. Hold P111.v1.** We tested whether changes in four answer scores expose errors. This analysis reuses recorded measurements. P111 fits small auxiliary regressions. No model weights change and no answers are generated. The variants share one development family. All inspected questions and aliases remain exposed. The criteria below describe the screen and were not preregistered.

## P109.v1 · Stability after a weight edit

Use the original and the measured 294° contrast in the [original experiment](../../benchmark/MARGINS.md). This edit changes scale and direction. It was chosen using Diamond. Both groups have been seen. The local protocol chooses one letter with reasoning off. Confidence is softmax probability over A–D only. For each question compute the Euclidean length of the four logit changes after subtracting their mean. Less motion is the prediction for a correct answer.

Match one initially correct question to one initially wrong question with the same winner and at most 0.02 absolute confidence difference. Sort all eligible pairs by distance, breaking ties by original indices. Greedily take each pair once, without reusing any question. Repeat from scratch requiring the same runner-up too. This changes the sample. The comparison cannot identify a causal effect of second place.

| Recorded set | Same winner | Also same runner-up | Original letter changed |
| --- | ---: | ---: | ---: |
| Diamond, 198 questions | 24/42 (57.1%) | 14/34 (41.2%) | 1 |
| Main outside Diamond, 250 questions | 37/64 (57.8%) | 21/43 (48.8%) | 1 |

The numerator counts pairs where the correct answer moves less. All four descriptive 95% Wilson intervals cover 50%. The ledger also records one- and five-point calipers, unmatched letters, a gap caliper, dropping ambiguous Main 157, boundary motion, motion among alternatives and their entropy. No confirmatory probability or combined accuracy follows from this search. The 294° comparison needs another model pass if unavailable.

For a zero-extra-request control, use [R42](../../public/docs/cards/study/R42.md) on A–D. The shortest state-space distance to a linear boundary is min over b ≠ a of (zₐ − zᵦ)/‖wₐ − wᵦ‖. The four decoded Q8 rows give six lengths between 0.932 and 0.997. The nearest boundary differs from the runner-up on only 1/198 and 7/250 items. Across all correct–wrong pairs the radius ranks the correct item higher 67.1% and 56.5% of the time, versus 67.2% and 56.6% for the raw top-two gap. These pairs reuse questions.

**Reasoning High is separate.** H36 records two 32-token windows before natural closure. Grade the base H16.3 answer. Smaller centered movement favors correct answers in 4/12 Short comparisons and 24/52 Long comparisons. Only 8/11 and 17/20 questions have usable windows. These all-pairs counts reuse questions and lack matched terminal confidence. They cannot validate the reasoning-off result.

## P110.v1 · Signed motion

On the six [development trajectories](HISTORICAL-RIVAL.md), apply four raw Q8 output rows to the archived states before steps 64, 128, 256 and 512. The 32 positions immediately before t minus the preceding 32 give a vector of score changes. Subtract the runner-up component from the winner component. The identities of both letters come from an archived forced close at t. The windows exclude t. This diagnostic uses endpoint information. It cannot predict that pair in advance.

Compare every correct versus wrong checkpoint **within the same question**. D1, D4 and D5 contribute 4, 4 and 3 comparisons. The other three groups have no mixed outcomes. A higher signed movement ranks the correct checkpoint first in 8/11 comparisons versus 6/11 for the final gap. Removing D1 leaves 4/7 versus 6/7. This is a question sensitivity check, not seven independent trials.

Hide the runner-up. Given just the forced winner as an exclusion, the largest remaining velocity recovers the historical rival at 8/24 checkpoints. The recent mean and the native historical mean each get 10/24. With neither final identity supplied, the largest velocity matches the forced winner 6/24 times. The recent mean matches 8/24. These are agreement counts, not correctness or skipped tokens. A native implementation could accumulate four existing logits if exposed. State reconstruction, any forced close, verification and data movement would need pricing.

## [P111.v1 · Memory in the null space](http://127.0.0.1:5173/#lab/future/P111/en)

Center the four output rows to form C. The rank is at most three. For every vector u with Cu = 0, states h and h + u give identical relative scores, including the same confidence and boundary radius. The 2,048-dimensional state therefore has at least 2,045 dimensions invisible to this measurement. That alone says nothing about whether they carry useful evidence. The four actual Q8 rows have centered rank three. At each of the same four checkpoints, use only the current native state to estimate the mean centered forced scores from strictly earlier checkpoints. For each omitted question, fit a centered ridge regression on native relative scores and a second one on its training residuals using the orthogonal state. Each fit uses twenty examples from five questions, an intercept and a ridge penalty equal to the mean squared centered feature norm. The readouts are full precision. Only scoring uses the current forced winner to exclude one option. Raw states and forced scores come from different archived executions. Matching inputs and endpoints cannot authenticate every prefix.

The historical rival matches at 13/24 checkpoints versus 12/24 for scores alone, 11/24 for a training mean per checkpoint and 10/24 for one cyclic shift of training residuals. The average over all 44 derangements of the five training questions per fold is 11.34/24. They form a diagnostic control, not independent samples. Mean squared score error increases from 5.529 to 5.629. Without the D1 evaluation fold both readouts score 12/20. Other folds still train on D1. Across all four possible winner exclusions the difference is 28/96 versus 27/96. The top-two proxy from P110 gets 17/24 with an extra forced endpoint read. A benefit without extra model calls remains unproven.

On fresh development groups test against both controls and measure whether an actual answer changes for the better. Keep the forecast target separate from the key and from the choice to switch. Apply [Home gates](../../benchmark/HYPOTHESIS-PIPELINE.md) before considering any native comparison. No Math or Coding admission.

[CCPS](https://arxiv.org/abs/2505.21772) studies trained probes with deliberate hidden perturbations. [Uncertainty localization](https://arxiv.org/abs/2602.02427) studies perturbations at the embedding level. They motivate distinct tests. This screen uses archived weight edits and native temporal windows.

Portable tests use public data. Full reproduction requires the original private cache, dataset, tokenizer and Compact file.

```sh
python3 -B -m unittest research.screen.test_stability
python3 -B -m research.screen.stability | cmp - research/screen/answer-stability-v1.json
```
