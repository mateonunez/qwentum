# H4 · Can a static stop row carry a useful timing signal?

[Italian view](http://127.0.0.1:5173/#benchmark/spectral) · [English view](http://127.0.0.1:5173/#benchmark/spectral/en) · [Frozen setup](spectral-plan.json) · [Fit](../public/spectral.json) · [Generations](../public/spectral-test.json)

## Two separate tests

1. Estimate a desirable stop-logit shift at 36 positions on each of six development questions. Hold out an entire trajectory, refit on the other five and score the Q8 edit on the omitted states. Lower root mean squared error (RMSE, in logit units) is better. Compare against predicting zero everywhere.
2. Fit on all six. Generate with each static row and an unedited control on the same twelve previously used GPQA Extended pilot questions E1–E12. No frequency calculations, forced stops or answer keys enter these generations. Report reasoning tokens before the first close, total output, correct deliveries, losses, explicit errors and unfinished answers. These questions are disjoint from the six development prompts. They were seen in earlier experiments. Treat results as exploratory. Per-version times are descriptive because order is fixed.

## Measurements

One natural greedy High trajectory per question. For each prefix obtain the native next-token logits. Independently append the reasoning stop and measure the reference letter's margin over the strongest other letter. That second readout is a supervised proxy for readiness. It can disagree with an actual delivered answer. The target shift is −1 at t ≤ 16 or margin ≤ 0.5, +2 above a margin of 2 and zero otherwise. The target uses local labels only in calibration and evaluation.

Estimate the 2,048-dimensional effective output state by least squares on the first 6,144 dequantized Q8 output rows. Check 512 disjoint logits beginning at row 128,000 and the held-out closing logit. Halt before fitting if any relative check error exceeds 2% or any absolute stop error exceeds 0.15. The [signal archive](spectral-signals.json) records opening and closing logits, full vocabulary entropy in nats, cosine between consecutive **sampled** states, stop margins and forced letter margins. At t = 0 there is no previous sample. Raw hidden states and generated reasoning stay out of public reports.

The grid includes token zero and 35 positions near-uniform in log(1+t) from 16 to 512. The gap from 0 to 16 is not spectrally resolved. This is a sampled fit over a limited window. The [runner](spectral.py) fits three sine/cosine pairs on log time. All variants use six linear wave coefficients, then a common ridge projection into the static closing row with regularization 0.01 times mean Gram diagonal. The reference row plus the resulting vector is quantized to Q8 before scoring. The six coefficients describe the wave, not all degrees of freedom of the 2,048-dimensional projection.

| Arm | Frequencies |
|---|---|
| A | First three positive ordinates from [Wolfram MathWorld](https://mathworld.wolfram.com/RiemannZetaFunctionZeros.html) |
| B | Equally spaced between the same endpoints |
| C | One seeded random draw per third of the band |
| D | Three peaks selected greedily on the centered native stop margin from training questions, with minimum spacing 1.8 |

D searches 151 candidate frequencies within that band, giving it additional selection flexibility. Repeat the search inside each held-out fold. A single random triplet is a weak control. The experiment cannot establish a unique role for the zeta zeros, infer a natural spectrum from six questions or show quantum acceleration.

## Secondary checks prompted by the 315-token hypothesis

[Forecast reproduction](period.py) · [Results](period.json)

We predicted the correct-letter margin at t = 512 from 0, 64, 128 and 256. We used an unpenalized intercept and unit ridge on sine and cosine. The period minimizes training mean absolute error across the other questions from 128 through 1,024 tokens. Each of the 720 permutations of the six target margins repeats the search. The unedited periods are 319, 317, 308, 314, 313 and 315. MAE falls from 3.465 to 3.384 while correct signs fall from five to four. 234 permutations match or exceed the improvement. The supplied note reported 232. The log-zeta fit here gives MAE 5.235 and two correct signs, differing from the supplied 4.909 and three. These discrepancies remain unresolved. Reducing the time-wave penalty to 0.1 gives MAE 3.676. The other four configurations reuse questions. Three trajectories end before 512, so only 27 of 30 have an exact target there.

The 315-token control uses a centered complex Fourier direction at a fixed period in **linear** time. We approximate the integral with trapezoidal widths over the measured states and fit two real coefficients for its real and imaginary parts on training questions. We also evaluate a constant training mean and a direct state-to-target ridge edit without waves. These additional controls are offline only. The 315-token period was proposed on the same six questions, so its score is descriptive. Sampling to 512 spans fewer than two such cycles.

Run `python benchmark/period.py` and `python benchmark/spectral.py` with the isolated setup described in [Confirmation](CONFIRMATION.md). The latter uses the shared benchmark lock.

## H5 · Does the extra direction help?

[Interactive comparison](http://127.0.0.1:5173/#benchmark/dimensions/en) · [Q8 hashes](dimensions.json) · [Generation plan](dimension-plan.json)

Use the four Diamond 66 probes at 0, 35, 491 and 686. Stack the two or three raw output rows in W. For their observed logits z, the minimum-norm state consistent with them is h = Wᵀ(WWᵀ)⁻¹z. Compute a centered Fourier sum of those four projected states. Solve for a real combination of the real and imaginary parts that moves the first and last stop logits by −1 and +2. This calculation assumes fixed states before requantization.

Two independent directions and two constraints determine one solution when the system has full rank. All six periods produce the identical encoded row. Including the message-end direction E leaves one free parameter. All six periods now give distinct Q8 rows. That difference proves the construction is sensitive to period. It says nothing about accuracy. The four probes are too sparse to infer a natural frequency.

At 315 tokens, C′ = 1.133178C − 0.449539O − 0.087233E. On Main 138 the predicted shifts are −0.417, −0.204, +0.620 and +2.196. Let m be the minimum-norm edit satisfying the two constraints. The reflected edit 2m − Δ also satisfies them and has the same pre-Q8 norm since m is orthogonal to the constraint null space. Both edits cause zero predicted flips over the 24 probes. After quantization their edit norms are 0.425210 and 0.425337.

The [runner](dimension_test.py) compares these edits on the 12 pilot questions. A separate diagnostic attempts a per-position logit dump on Diamond 66, checking the first-position hash, the first closing position and reconstruction errors. If available, a second pair uses states estimated across all 2,048 coordinates. These are estimates at the output head. A single trajectory and reused pilot remain exploratory.

[H5.1 on Diamond 66](H5-PROBE.md) recovered the dense sequence by cached prefix replay and tested both 2,048-coordinate edits on the calibration question. The separate pilot remains paused.
