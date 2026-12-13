# Future-Weight Programming

[Open Lab](http://127.0.0.1:5173/#lab/future/P102/en) · [Italian guide](../../docs/it/pesi-futuri.md) · [Development results](future-weights-v1.json) · [Refit sensitivity](future-refit-v2.json)

**Working definition.** Use observed future outcomes on development traces to construct a weight that acts on a present state. During inference it may see only information already available. A useful edit must survive changes of question, quantization and fully charged cost. This is Qwentum terminology. All computation here is classical.

[Future Lens](https://arxiv.org/abs/2311.04897) studies future information in a hidden state. [Multi-token prediction](https://arxiv.org/abs/2404.19737) uses separate prediction heads over a shared network. [WeightCode](https://arxiv.org/abs/2611.25476) studies installing capabilities by manipulating weights. Our test combines three questions from that literature. Can a weight predict the value of a draft, can it change when the model stops, and will the effect survive removing a training case?

## What the three planes mean

1. **[P102 · Threshold](http://127.0.0.1:5173/#lab/future/P102/en).** Select D2. Move from 0% through 48% and 50% to 100%. The horizontal axis mixes two decoded CLOSE rows. The vertical axis shows the first prefix length with positive stop margin. The top strip means no observed crossing through step 512. The line uses exact affine interpolation of the decoded rows. The dots are 101 individually encoded Q8 mixtures at integer percentages.
2. **[P103 · Constraints](http://127.0.0.1:5173/#lab/future/P103/en).** Compare each column with its H37 target. Varying strength only affects the P103 row. Partial exclusion removes the selected trace from the correction. Full exclusion also refits both starting rows, keeping the schedule fixed.
3. **[P101 · Cost](http://127.0.0.1:5173/#lab/future/P101/en).** The horizontal axis prices each attempted block in serial steps. Sliding changes the accounting on the same decisions. It does not refit a policy or measure a device.

## P101.v1 · Estimated payoff of verification

Parents P086 and R104. Goal exact acceleration. Original serial decoding is the reference. The longest matching text suffix proposes at most four verified past tokens, with recent ties first. Let K be the number of consecutive matches with the recorded continuation. Only the evaluator and the other five development questions supply K. The proposal can see the suffix length bucket s = min(length, 4) and the signed 64-coordinate sketch z of the normalized state that selected the current token.

Center K and z by bucket on the five fitting questions. Fit a ridge row with penalty equal to the mean Gram diagonal. Quantize two blocks of 32 values to signed eight-bit integers with float16 scales. Fold the feature means into four biases. Offer when bₛ + wᵀz exceeds one. Compare with bucket means alone, a tuned suffix cutoff and the same fit after shifting K inside each training question and bucket. This is an auxiliary readout. It is not installed in the original head.

| Policy | Checks | Accepted tokens | Modeled saving at one extra step |
|---|---:|---:|---:|
| Text only, both controls | 300 | 465 | 5.37% |
| Q8 row | 387 | 521 | 4.36% |
| Shifted targets | 360 | 492 | 4.30% |

Across 3,072 tokens the modeled saving is (accepted − β × checks) / 3,072. The row gains 56 tokens at the cost of 87 extra checks. It beats text for β below 56/87, ignoring feature extraction, initialization, rollback, queueing and state transfers. Even at zero cost its relative saving over text is only 56/(3,072 − 465) = 2.15%. It misses the exact acceleration gate of 10% against both comparators on this replay. **Drop this revision.** New data, a different draft or a different decision rule would require a new revision.

## P102.v1 · Two anchors

Parents H16.3 and H37. Each changes the single CLOSE row. With the same prefix this preserves every other token's ordering. If aₜ and bₜ denote the two stop margins, the mixture first stops at

    τ(λ) = min { t | (1 − λ)aₜ + λbₜ > 0 }.

Each individual margin is a straight line. The first crossing can jump. On D2 the interval from about 48.052% to 91.303% remains open through 512. The 48% sample changes from 256 to open after Q8. At 50% both remain open. On D3 the 50% mixture closes at 134, later than either endpoint. Scalar interpolation cannot safely interpolate stopping times.

Make a second edit starting from the 50% decoded row. Stack the two known stable states at step 80 into A. The least-norm correction δ = Aᵀ(AAᵀ)⁻¹(1 − g₈₀) makes both margins +1 before quantization. It constrains nothing earlier. After Q8 only D3 has its intended first stop. All four other unanchored traces move. **Drop this revision.**

## P103.v1 · Protect the entire prefix

Parent P102.v1 with H37 as the timing reference. Use the same midpoint. Minimize the squared norm of the correction under 1,830 signed inequalities. For every intended first stop the margin must reach +1 and every earlier margin must stay at or below −1. An open target protects all observed steps. The row is quantized after fitting.

| First stop, by development group | D1 | D2 | D3 | D4 | D5 | D6 |
|---|---:|---:|---:|---:|---:|---:|
| H37 target | 128 | 80 | 80 | 512 | 512 | open |
| P102 Q8 | 95 | 79 | 80 | 144 | 114 | 57 |
| P103 Q8 | 128 | 80 | 80 | 512 | 512 | open |
| Omit correction constraints only | 128 | 256 | 134 | 512 | 306 | 384 |
| Refit both parents too, sensitivity v2 | open | open | 134 | 144 | 395 | 116 |

All six fitted targets survive each of 11 Q8 strengths from 95% through 105% in increments of one percentage point. Only two survive removing their own correction constraints. The last row is a separate **P103.sensitivity.v2** diagnostic. It reconstructs the frozen H16, H16.3 and H37 numerical recipes without each trace, using the previously chosen schedules on the other five. The full-data reconstruction must reproduce all three endpoint and child hashes. Each refit recovers its five training targets. None matches the omitted target exactly. In D4 and D6 the refitted H37 parent itself fails the scale check on its training data. Even excluding those two cases, exact agreement is 0/4. The refits are diagnostics only.

**Hold P103.** An exact stopping time is a poor proxy for a correct answer. The current edit has no demonstrated efficiency gain over H37. A useful next revision would predict a range of acceptable stopping times, with neighboring forced answers and timing accounted for on separate development questions. Require an independent paired test, repeat, no lost correct answers, at least 15% fewer generated tokens and at least 10% less active time against both comparators before claiming an efficiency improvement.

## Evidence boundary and reproduction

All six groups have already been inspected. The parent schedules and diagnostics are informed by them. We make no claim of independent validation, successful GPQA transfer or native acceleration. P101 models acceptances against recorded prefixes. P102 and P103 estimate only the first divergence from an ordinary-token path. They cannot score what happens after an altered stop. No activation vectors, token IDs, prompt text, answer keys or model rows are exported.

The [implementation](future_weights.py) and [refit diagnostic](future_refit.py) use the pinned development archive, Compact weights and benchmark dependencies. Run in an isolated research copy. The files include source and input digests. Floating-point details may vary across machines. The app needs only the included aggregates.

```sh
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1
python3 -B -m research.screen.future_weights | cmp - research/screen/future-weights-v1.json
python3 -B -m research.screen.future_refit | cmp - research/screen/future-refit-v2.json
python3 -B -m unittest research.screen.test_future_weights
node --test src/futurePlane.test.js
node scripts/docs.mjs show P103
```
