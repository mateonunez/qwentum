# Historical Rival Distillation

[Lab · rows](http://127.0.0.1:5173/#lab/future/P104/en) · [Discarded rivals](http://127.0.0.1:5173/#lab/future/P106/en) · [Margins](http://127.0.0.1:5173/#lab/future/P108/en) · [Italiano](../../docs/it/rivale-storico.md) · [Evidence and digests](historical-rival-v1.json)

**Decision · Development only.** Drop P104.v1, P105.v1 and P107.v1. Keep P106.v1 for observation and P108.v1 for feasibility. Neither warrants a native trial before Math or Coding. There is no measured speedup or new GPQA score. The readouts never write to the model. The exposed panels cannot serve as confirmation.

## What would we like to recover?

[H33.1](../../benchmark/H33.md) takes the strongest historical alternative to the model’s answer using forced closes. It checks the pair in both orders. Recovering that alternative, including the key in a pair and deciding to switch are three separate outcomes. E32 needed eight extra requests, including five historical reads, a terminal read and two order checks. H33.1 charged 125 extra requests and 80,251 repeated input tokens on Long. Its only explicit correction was E32. Even perfect imitation of this teacher cannot demonstrate two corrections on these same questions.

## P104, P105 and P107 · Original development trajectories

One Original trace per question with five strictly preterminal checkpoints at 0, 64, 128, 256 and 512 tokens. The six groups are Main 101, Main 69, Diamond 66, Diamond 115, Main 138 and Main 85, in that order. Other phases have no matching states here. Each fold excludes a complete question. These previously inspected groups are exploratory.

The frozen dense archive reconstructs final, pre-decision states from output logits. We check the archive, prompt order, original matrix, endpoints, grid, letter IDs and raw Q8 head digest. The forced reads are from a different recorded execution. Matching settings and endpoints cannot authenticate every prefix token. The loader uses the original slot solely to undo the keyed differences and score coverage. For every checkpoint it restores all four logits up to their common offset, then subtracts the mean. Every possible dropped slot reconstructs the same centered vector in the fixture. The student receives no key, teacher scores from the held-out group or terminal scores. We condition the comparison on the archived forced winner. Four of six traces reach the cap. A forced winner is a proxy for a natural answer.

Let H contain the 2,048-dimensional states, Y the centered forced scores and W the four decoded rows of the native output matrix. With G = HHᵀ and λ = tr(G)/n, use Δ = (Y − center(HWᵀ))ᵀ(G + λI)⁻¹H. Quantize W + Δ to Q8 with one FP16 scale per 32 values. These auxiliary rows preserve the original decode. P104 fits 25 checkpoint pairs per fold, then projects the mean state once by linearity. P105 fits five pairs of step-512 state and mean historical scores. Rotate each training question’s target block by one question for a negative control. P107 replaces the P106 runner-up with the strongest non-winner from step 512.

| Readout | Same rival / 6 | Key in pair / 6 | Same rival across 24 possible winner exclusions |
| --- | ---: | ---: | ---: |
| Forced terminal top two | 5 | 5 | — |
| Original rows, mean | 3 | 4 | 12 |
| Original rows, step 512 | 2 | 5 | 7 |
| P104 / rotated | 2 / 2 | 4 / 4 | 7 / 12 |
| P105 / rotated | 1 / 2 | 4 / 5 | 5 / 7 |
| P106 with forced runner-up | 4 | 5 | — |
| P107 | 1 | 4 | 6 |
| Historical teacher | 6 | 6 | — |

The 24 exclusions are a sensitivity check on six questions. P106 gains D6 but loses D1 in coverage. None of the three raw readouts recovers the discarded rival on D6. The readout requires 8,704 bytes and 8,192 multiply-accumulates per projection, plus accumulation, access and transfer. P107 projects twice or can reuse native logits. A runtime without state access would have to pay for reconstruction. No student training time, break-even or end-to-end benefit has been measured.

## P106 · Recover the missing option

Let a be the answer, b the terminal runner-up and c the strongest alternative in the native mean. If b and c differ, return the only remaining option. Otherwise keep b. The rule is invariant to relabeling all four slots. It was devised after inspecting E32. These old runs supply a **forced** terminal runner-up. The proposed no-request variant needs the A–D logits at natural answer emission. Their equivalence is unverified. Keep the original answer on missing scores, ambiguous ties or absent history.

| Archived matched choices | Eligible | Comparable | Top two | Native | P106 | P106 outside top two |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Short | 10/11 | 10 | 7 | 6 | 4 | 0/3 |
| Long | 18/20 | 16 | 10 | 6 | 9 | 4/6 |

Require matching replay identity, a valid natural answer, the historical reserve and agreement with the forced winner. Expose all 31 IDs even when excluded. On Long, conditioning on a discarded rival makes the runner-up lose by construction. On the ten observable disagreements, the runner-up wins five, P106 four and native one. A fair draw between runner-up and complement expects 4.5 matches. On Short the analogous split is three, zero and two. The signal fails its broad comparison. A blind switch on disagreement loses E39 on Long and E27 and E30 on Short.

## P108 · Recover the decision boundary

For signed rival advantages f and g under opposite presentation orders, m = (f + g)/2 − |f − g|/2 = min(f,g). A positive mean would overturn correct choices E41 and E49. Requiring m > 0 protects both. E32 has m = +0.01477, E39 −1.05183, E88 −0.00339. E52 passes at +0.05050 and remains wrong. These are measurements from the existing verifier. A higher margin cannot certify factual correctness.

A proposed readout uses the same pre-close state h and rival r nominated without probes. Fit four utility rows U to order-averaged advantages and four rows V to order sensitivity. Predict m̂ = (Uᵣ − Uₐ)h − |(Vᵣ − Vₐ)h|. Retain the answer unless m̂ exceeds an error allowance ε calibrated on separate development groups. This imposes antisymmetric utility and symmetric uncertainty. Test these assumptions with paired slot reversals and cycles of alternatives. Compare to the same utility without the penalty. A full two-head projection costs 16,384 multiply-accumulates before selection overhead. The old panels lack matched states for the same pairs. P108 therefore screens the teacher boundary only. It has no fitted weights or calibrated ε. An absolute error guarantee below 0.01477 would preserve the E32 sign before abstention. A uniform positive threshold of 0.015 on the exact margin would already miss it.

## Admission and reproduction

One exploratory family, historical-rival-v1. The [ledger](historical-rival-v1.json) records searched variants, source hashes and exposed panel IDs. The [register](rivalProposals.js) names parents, revision, prediction, control and falsifier. Fit groups apply only to P104 and P105. No training on evaluation questions. Treat all exposed IDs and aliases as ineligible for validation. No holdout has been opened.

Reopen P106 only if a separate authorized development run already exposes natural scores. Passively compare natural and forced ranks on matched prefixes, including disagreements and valid missing-data counts. Collect P108 teacher labels only under a separately costed, authorized development plan. Require competitive rival recovery, a measurable advantage over the mean-only control and robustness after removing the most favorable group. Before promotion, [Home](../../benchmark/HYPOTHESIS-PIPELINE.md) requires locked implementation, environment, independent cohort, global family, native comparison, repeat and explicit review. Use H16.3 as quality reference, also report Original. Require at least two explicit corrections, zero lost correct answers, no net increase in wrong, invalid or unfinished results, no extra model requests and at most 10% additional active time. Charge setup, state access, projection and all verification. A–D selection cannot directly transfer to open-ended tasks.

Portable check using the public records and synthetic unit fixtures

```sh
python3 -B -m unittest research.screen.test_historical_rival
```

Optional reproduction with the original local development archive, dataset, tokenizer and model on disk

```sh
python3 -B -m research.screen.historical_rival | cmp - research/screen/historical-rival-v1.json
```

[Knowledge distillation](https://arxiv.org/abs/1503.02531) motivates using soft targets. [Tuned Lens](https://arxiv.org/abs/2303.08112) and [Future Lens](https://arxiv.org/abs/2311.04897) motivate learned state readouts. [Position bias](https://arxiv.org/abs/2305.17926) motivates checking orders. The four-option complement and the margin model here are local conjectures.
