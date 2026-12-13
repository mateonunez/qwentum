# Can we predict the first CLOSE one step ahead?

**Development update.** [Interval replay](future-evidence.md) reproduces the endpoint rows and rules out the linear forecast on these six paths. The tests below use the benchmark's zero-based prefix length when reporting a stop. The native causal forks remain untested.

## What H37 establishes

[H37](../../benchmark/final_methods.py) fits one static CLOSE row. Only development traces 1 and 2 (zero-based) answered correctly at every sampled checkpoint. Their H16.3 targets move from 256 and 128 to 80. The other four retain their targets with a 1.1 pre-quantization protection margin on negative prefixes. The [audit](../../benchmark/gpqa-final-v1.json) checks 1,830 signs at 21 Q8 strengths. Its minimum margin at 0.95 is only 0.018259.

This tests control of a boundary on recorded trajectories. At an identical prefix, editing only CLOSE preserves the ordering of every other token. H37 cannot reveal which ordinary token wins next or whether an earlier answer is correct. The [Focus comparison](prospectus.md) changes several design choices together. [H16](../H16-temporal.md) has four informative checkpoint transitions out of 30, [H31](../H31-temporal.md) leaves unsampled gaps and [H38](../H38-interference.md) shows that routing can trade away correct answers.

[Liu and Wang (2025)](https://aclanthology.org/2025.emnlp-main.904/) separately test answer consistency and end-signal boosting. [Datta et al. (2026)](https://aclanthology.org/2026.findings-emnlp.2412/) probe forced answers. [Dong et al. (2026)](https://arxiv.org/abs/2606.30852v3) price probes and compare static budgets under a common risk limit. These motivate distinct measurements of stopping, answer changes and cost.

## Proposed test of reachability

Interpolate the two decoded CLOSE logits from H16.3 to H37 with a single fixed λ ∈ [0,1] per run. At state hᵢ selecting xᵢ, let gᵢ(λ) be that affine logit minus the largest non-CLOSE logit. On a greedy reference path with CLOSE suppressed, count decisions from one and maintain

    I₀ = [0,1]
    Iᵢ = Iᵢ₋₁ ∩ {λ : gᵢ(λ) < 0}
    Fᵢ = Iᵢ₋₁ ∖ Iᵢ

Use native tie rules at equality. Every surviving λ shares the same prefix by induction. Thus two interval endpoints suffice to track survivors. Fᵢ contains exactly the interventions first closing here, even when the slope changes sign. Requantizing intermediate rows would break affinity.

After verifying xₜ for t ≥ 2, predict Fₜ₊₁ as the portion of Iₜ where 2gₜ − gₜ₋₁ predicts a CLOSE win. Only the evaluator sees gₜ₊₁. Compare against extrapolating only the intercept and against adding a constant to gₜ calibrated for equal alert rate on development. Persistence always predicts an empty set on survivors. Score symmetric-difference length per question, event recall and false alarms. Reject predictive value without lower error than persistence and improved recall at no greater false-alarm rate than both active controls. Sparse events mean insufficient evidence.

## Causal check and cost

Freeze on development before fresh non-GPQA prompts. Replay λ = 0, ½, 1 natively from identical prompts. Any unexplained first-hit or prefix mismatch invalidates the implementation. At the first disagreement, fork CLOSE now versus one greedy non-CLOSE step then CLOSE, restoring identical answer decoding and total caps. Compare paired strict gains, losses, invalid and unfinished answers. Stable wrong answers remain wrong.

Charge calibration, suppressed reference, all three arms, both forks, warmups, prefill, state access, extra dot products, vocabulary reductions, synchronization, cache copies, probes, rollback, output tokens, memory and elapsed time. Require supported hooks, independent replication and net savings over static and unmodified controls at frozen risk. This diagnostic authorizes no skipped verification or promotion.
