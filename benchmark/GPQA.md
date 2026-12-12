# Interference forecast and GPQA Diamond

[Italian dashboard](http://127.0.0.1:5173/#benchmark) · [English dashboard](http://127.0.0.1:5173/#benchmark/en) · [Machine-readable checkpoint](../public/gpqa.json)

Can a phase that improves the relative probability of correct letters on a local English development set transfer to a separate science benchmark? The data source is [GPQA Diamond by Rein et al.](https://github.com/idavidrein/gpqa/tree/56686c06f5e19865c153de0fdb11be3890014df7), © Irving David Rein, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The runner uses the authors' archive, shuffles questions and choices, adds a response instruction and keeps the text out of the public report. The [paper](https://arxiv.org/abs/2311.12022) describes the expert-written questions. No question text or answer explanations are needed for calibration.

## Frozen hypothesis

The edit mixes two columns of the layer 39 shared expert down projection with θ = 45° using complex pairs of adjacent real rows. See [the weight transformation](../WEIGHT-SPACE-PROGRAMMING.md). The coefficients of the updated weights vary with cos φ and sin φ before rounding. We hypothesize that a first harmonic can approximate the four answer logits too. This approximation can fail under nonlinear processing, weight rounding and quantization. It is a classical calculation with no gradients or quantum hardware.

1. For each of the 48 [local English prompts](english.txt), use three measured logit vectors at 0°, 120° and 240°. The unmodified baseline has θ = 0°. A phase of 0° at θ = 45° is a real edit.
2. Fit each letter separately. For anchor angles α and observed logits z, estimate the logit at φ as the sum over α of z(α) × (1 + 2 cos(φ − α)) / 3. Evaluate all integer phases from 0° to 359°. This takes three edited development runs, not 360 inference runs.
3. Compute conditional loss for item i as logsumexp(z_A, z_B, z_C, z_D) − z_correct, in nats. Gain equals the original loss minus edited loss, averaged over items. A positive gain means that the geometric mean probability assigned to the answer key went up.
4. Save the [ranking](forecast.json) with hashes of the [probe results](anchors.json) and development prompt IDs. Lock the best forecast, the best at circular distance at least 45° from it and the worst as a control. The GPQA job checks the forecast before starting inference. GPQA scores never enter phase selection.

| Role | Phase | Predicted gain on development items |
|---|---:|---:|
| First choice | 152° | +0.004933 |
| Second choice | 197° | +0.003146 |
| Negative control | 332° | −0.007497 |

The estimated positive range is 75° through 230° inclusive (156 phases). The previous 347° result on those same local questions is a consistency check. It was known before this experiment and was excluded from the three-point fit. The predicted gain was −0.007298 and the observed gain was −0.007333. Approximation on those items does not establish transfer to new questions.

## Independent evaluation

Each arm receives the same 198 English prompts from the Diamond split. We use Python's random.Random(347), shuffle rows once, then shuffle the four option indices separately per question. Original and edited versions share the exact input token IDs. Reasoning is off. We record a single first-token logit vector, choose the highest logit among the four letter tokens and calculate conditional loss. We do not grade generated explanations. The longest prompt contains 2,772 tokens in a 4,096-token context. Two items (193 and 198 in the shuffled order) repeat a distractor. Both have a unique correct option and are kept in every arm.

The primary measure is the mean paired gain in conditional loss. The secondary measure is forced-choice accuracy. We report corrections, regressions and all letter changes including wrong-to-wrong changes. An increase in probability can leave the chosen letter unchanged. Do not compare this accuracy to the older generated-answer test or the Qwen model card. The evaluation uses Qwen4-35B-A3B Compact on Strata Metal 0.1.77. Both files store the test matrix as BF16 and the runtime reports serving it as Q8_0. Each arm uses a fresh process, a copied model, a single unscored warm-up and no prompt cache. Timing is descriptive because arm order is fixed.

The dashboard polls every 15 seconds. The runner replaces a snapshot after the first item, every five items, and at arm transitions. A partial edit is compared to the same prefix of the baseline. Unpaired items are excluded. For complete arms, the 95% interval uses percentiles of 10,000 paired bootstrap means, seed 347. These intervals describe item sampling only, with no adjustment for multiple comparisons, runtime drift or correlated questions. A single run per version cannot quantify repeatability on GPQA. Any unexpected winner is exploratory and needs confirmation on fresh data.

## Reproduce locally

The [local benchmark](README.md) lists the machine requirements. The commands reuse complete arms and recheck the frozen forecast. For a fresh measurement, work in a separate copy without the saved anchors, forecast, GPQA scores or snapshot. Preserve the original English report. Every script runs from the project root.

```sh
for script in phases forecast gpqa; do
  uv run --no-project --isolated --index-url https://pypi.org/simple --python 3.12 \
    --with numpy==2.5.5 --with tokenizers==0.23.3 python -u "benchmark/$script.py" || break
done
python3 benchmark/verify-gpqa.py
npm test
npm run build
```

The runner stores per-question letter logits, losses, choices, correctness and timing for complete arms in `benchmark/gpqa-scores.json`. Only aggregates and the frozen curve are included in the dashboard. The source archive and engine logs live in the ignored `.bench-cache` directory. Re-running after interruption starts the incomplete arm from its first item.

## Observations on December 12, 2026

All 792 scored requests completed. Verification with the source answer key and an independent standard-library scorer reproduced every choice and loss.

| Version | Correct | Mean loss | Gain vs original | Paired 95% interval | Higher key probability |
|---|---:|---:|---:|---:|---:|
| Original | 85/198 | 2.039391 | — | — | — |
| 152° | 84/198 | 2.037682 | +0.001709 | [−0.000658, +0.004006] | 120/198 |
| 197° | 83/198 | 2.039203 | +0.000187 | [−0.001725, +0.002133] | 87/198 |
| 332° | 84/198 | 2.040555 | −0.001164 | [−0.002544, +0.000220] | 100/198 |

The three observed gains followed the predicted signs and rank. All intervals include zero. Three phase measurements cannot validate the remaining 357 forecasts on GPQA. Even the exploratory difference between the two extremes, 152° versus 332°, has a paired 95% interval spanning zero (−0.000545 to +0.006194 nats).

All edits changed the correct choice on shuffled item 115 to a wrong one. At 152°, the probability of the correct letter fell from 47.19% to 46.62% among A–D. The 197° edit also lost item 132. None of the edits corrected a wrong answer. Retain the original model. For the next experiment, score margins between the right answer and its strongest competitor on development data, then test on fresh questions.
