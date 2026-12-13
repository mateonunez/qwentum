# Where does the next token become predictable?

13 December 2026 · [Home](http://127.0.0.1:5173/#home/screen/en) · [Initial screen](prospectus.md)

**Decision.** Retire the fixed P028 atlas at the stated cost and the current P086 minimax rule. Keep the same-token state retrieval result as a diagnostic. The small modeled benefit of a hybrid over a text suffix does not justify a native candidate. H37 remains an observed stopping result. No new GPQA enrollment, weight change or native speed result.

## What these numbers measure

All six development questions have been used repeatedly. The first 512 recorded tokens per question give 3,072 positions and 3,066 within-question transitions. The stopping replay also uses the margin at prefix length 512. The model is the installed Qwen4 Compact. Its state hₜ selects the already known token xₜ. Only then can a predictor propose xₜ₊₁. Checking the input and output row alignment on all archived IDs is an evaluator check. It cannot provide a shortlist to the predictor.

The six questions are the experimental units. Repeated positions are correlated. Every variant, fold and control below is exploratory. Leave-one-question-out fitting limits leakage inside a test but cannot undo previous exposure or method selection on this archive. There is no independent validation or multiplicity-adjusted discovery here. All native result fields remain empty for this family.

## P028 · The correct row must be present

[Implementation](sky.py) · [Results and hashes](sky-result.json) · [Constrained routing idea](atlas-research.md)

Two streamed passes over all 248,320 Q8 output rows build a three-axis projection from WᵀW and a matched random orthonormal control. The largest relative eigen residual among the three axes was 3.56 × 10⁻⁶ or less. Sort each [HEALPix](https://arxiv.org/abs/astro-ph/0409513) cell by projected row norm, breaking ties by token ID. Keep four rows. Query with the normalized state plus the unit input embedding of the current token. The projected atlas holds 722 rows in 189 of 192 cells.

| Test on 3,066 transitions | Leading axes | Random axes |
|---|---:|---:|
| Correct successor anywhere in the table | 777 | 79 |
| Correct successor in the selected cell | 12 | 2 |
| Correct top choice | 9 | 2 |
| Maximum non-overlapping pairs in the selected cells | 11 | 2 |

The stability rule from the prospectus obtains 1 hit on 225 offers. The highest margins at matched per-trace volume obtain 2. That comparison uses retrospective ranks. The stability rule borrows a design idea from H37 without applying H37.

Even a perfect selector on these cells could save at most 11 × (1 − β) / 3,072 of serial cost in the one-extra-token model. At β = 0.70782 this is **0.105%** before setup or lookup cost. Arbitrary routing into the same table still has at most 777 possible hits against the required 1,052. Dynamic vocabulary selection would change that bound. [Speculative Decoding with a Speculative Vocabulary](https://arxiv.org/abs/2602.13836) motivates that separate question.

## P086 · Which two continuations survive?

[Exact regret](regret.py) · [Counts](regret-result.json) · [State retrieval](transport.py) · [Per-question outcomes](transport-result.json)

Use the four most recent distinct followers of xₜ within the verified prefix. P086 minimizes the worst loss relative to the best row over the segment between the last two observed successor states. For a fixed pair the maximum occurs at an endpoint or where the two selected lines intersect. Of 1,398 decisions with at least two candidates, 465 have exactly two and force every selector to agree. On the other 933, P086 loses to the midpoint on every trace, with 5 gains and 36 losses.

For each available follower y, look backwards for the most similar state that preceded y after the same current token. Rank by

    s(y) = max ⟨unit(hₜ), unit(hⱼ)⟩ over j < t with xⱼ = xₜ and xⱼ₊₁ = y.

The maximum uses verified history only. Ties among candidates use recency. The text control ranks each follower by its longest matching suffix. The shifted control rotates past similarities by one occurrence before assigning them to followers.

| Two forecasts at the same 933 decisions | Correct token included |
|---|---:|
| Full state, 2,048 coordinates | 434 |
| Signed projection, 64 coordinates | 420 |
| Longest matching text suffix | 383 |
| Eight-state Fourier power | 361 |
| Eight-state normalized bispectral phase | 358 |
| Historical frequency | 312 |
| Midpoint | 298 |
| Shifted similarities | 269 |
| P086, endpoints only, or recency | 267 each |

Full state versus text gives 62 gains and 11 losses, with positive differences on all six traces. Taking one choice from the same pool gives 367 versus 308. A 64-coordinate key keeps 420 of 933 at a nominal 32-fold reduction in key storage at equal precision. Computing the sketch and moving states still cost time.

The phase feature uses F₁² conj(F₂) / (|F₁² conj(F₂)| + 10⁻⁶) for each projected coordinate. Stack real and imaginary parts before cosine retrieval. Windows end at the known state, with zero padding at the start. [Bispectrum inversion](https://arxiv.org/abs/1705.00641) motivates studying phase beyond power. These are classical transforms. This particular phase feature underperformed power and text.

## A different test · What if the continuations are supplied?

[Probe](anticipation.py) · [Fold results](anticipation-result.json)

Fit on the other five questions. Start with a smoothed bigram predictor with four prior counts distributed according to an add-one unigram prior, including an unknown class. Center signed 64-coordinate sketches within each current token on training data. Fit a shared ridge residual to next-token indicators, using the mean Gram diagonal as the ridge penalty. Project the sum onto the probability simplex. The control rolls training features within each question and current token. Reversing the residual is a second control.

For diagnosis only, pair two disjoint occurrences of the same suffix with different known successors. Compare the sum of the two assigned probabilities with the sum for swapped labels. Pairs are constructed after prediction. Longer suffix tests reuse positions and cannot be added to the first test.

| Identical final tokens | Pairs | State wins / losses / ties | Shifted wins / losses / ties |
|---|---:|---:|---:|
| 1 | 384 | 263 / 101 / 20 | 186 / 180 / 18 |
| 2 | 151 | 105 / 40 / 6 | 76 / 67 / 8 |
| 3 | 63 | 41 / 18 / 4 | 32 / 27 / 4 |

Without supplied alternatives, state gets **358/3,066**, token identity 356, shifted 357 and reversed residual 316. Top-one changes versus identity by +2, +7, −2, +1, −3, −3 across the six questions. The unknown class pools 1,145 unseen targets for Brier scoring and can never count as a correct token. Neither state nor identity recovers any of the 391 unseen current-successor pairs with individually known tokens under this test. This limits any claim about generating a novel continuation.

[Do language models plan ahead for future tokens?](https://arxiv.org/abs/2404.00859) distinguishes future-oriented computation from features shared with the present. Our readout can also exploit past context. [Nearest Neighbor Language Models](https://arxiv.org/abs/1911.00172) provide a precedent for retrieving continuations using hidden states.

## Can the information pay for verification?

[Four-token simulation](blocks.py) · [Policies and held-out cutoffs](blocks-result.json)

Removing the four-follower cap and considering every suffix recurrence gives 1,005 hits from state versus 924 from text at 2,149 eligible positions. Sequential one-token verification reproduces the [earlier replay](README.md) with 635 accepted on 1,518 attempts. The break-even incremental price is 0.4183 of a serial step before any retrieval overhead. Even a perfect abstention rule on the same single proposals misses the 10% target at β = 0.70782.

For blocks, copy up to four already verified tokens after the winning occurrence. Never extend beyond the known prefix. Accept only the uninterrupted exact prefix against the recorded continuation, consuming the reference token plus accepted tokens. On the five other questions fit a confidence cutoff from deciles 0 through 90 plus abstaining entirely. Maximize accepted tokens minus a hypothetical **one extra serial step per attempted window**, breaking ties toward fewer attempts. Test on the withheld question. This price is independent of the single-token slider.

| Policy | Checks | Accepted tokens | Modeled saving at price 1 |
|---|---:|---:|---:|
| Full state | 450 | 604 | 5.01% |
| Compact state | 321 | 474 | 4.98% |
| Suffix | 300 | 465 | 5.37% |
| Suffix gate, state donor | 282 | 422 | 4.56% |
| Minimum similarity across two successive states | 355 | 482 | 4.13% |
| Suffix plus state tie-break and gate | 278 | 449 | 5.57% |
| Same hybrid gate, plain suffix donor | 282 | 445 | 5.31% |

The last three variants were added after seeing the first four, all in the same search family. The hybrid ranks each occurrence by matching suffix length plus 0.25 times cosine. The cosine term can break ties and refine admission without reversing any full-token advantage. The hybrid's net difference from plain text is **six serial steps** across 3,072. Its per-question differences are −6, −1, +6, +4, +1 and +2. Extra overhead above six steps would erase this modeled lead.

For frozen decisions the maximum incremental price per check for a 10% saving is (accepted − 307.2) / checks. This gives **0.660** for state and **0.510** for the tie-break. Measure real verification, feature access, lookup, rollback, setup and memory traffic before admission. [AdaPLD](https://arxiv.org/abs/2606.05742) studies adaptive retrieval and span construction. [DFlash](https://arxiv.org/abs/2602.06036) motivates a separate block drafting comparison if the runtime exposes it. The [R104 capability check](../R104-transport.md) documents the local interface limits.

## H37 · A hole between two working stops

[Reachability design](stop-research.md) · [Replay](stop.py) · [Intervals](stop-result.json)

The existing [Focus report](../../public/dimension-gpqa-focus-v1.json) records H37 at 6/20 versus H31 at 4/20 on Long, with the same four successes retained. Short is 7/11 for both. H7.3 also gains E82 and E94 but loses E89 and E91. H37 and H7.3 have an identical emitted-sequence digest on E82, and different digests on E94. These questions are exposed observations only. Do not select thresholds on them.

Rebuild both frozen Q8 rows from the original **development** inputs, verify each digest, then interpolate their decoded CLOSE margins at each prefix. Use one fixed mixture λ for the whole trace. A scalar edit to CLOSE preserves the order of ordinary tokens on shared prefixes. Restrict surviving λ values to the half-interval with nonpositive margin at each step. An earlier first hit removes a mixture from later consideration. Equality follows the benchmark's strict positive test, with isolated ties carrying zero length.

| Development trace | H16.3 | Equal mixture | H37 |
|---|---:|---:|---:|
| 1 | 128 | 128 | 128 |
| 2 | 256 | open through 512 | 80 |
| 3 | 128 | 134 | 80 |
| 4 and 5 | 512 | 512 | 512 |
| 6 | open through 512 | open through 512 | open through 512 |

On trace 2 the low-λ region up to about 0.48052 closes at 256 and the high-λ region above about 0.91303 closes at 80. The intervening **43.25%** of mixture space remains open through 512. Each margin is linear in λ, while the first positive crossing is discontinuous. This observation applies to interpolation of decoded rows. A new Q8 encoding or native run may change the intervals.

One-step extrapolation 2gₜ − gₜ₋₁ produces 261.40 units of false-alarm length summed over prefixes and six questions, against only 1.53 units of correctly predicted first closure. Total symmetric-difference error is 264.43 versus 4.57 for persistence. The intercept-only variant is worse still. Stop here. If revisited, test disjoint reachable intervals with a frozen policy and a fresh development set. The sparse events do not establish that a stop is correct. [Answer convergence](https://aclanthology.org/2025.emnlp-main.904/) and [When Does Learning to Stop Help?](https://arxiv.org/abs/2606.30852v3) motivate separately checking answer stability and total cost.

## Reproduction

Run from the repository root with the pinned local development archive and Compact weights. No engine launch is needed. The stop replay also needs the local benchmark Python dependencies. The sky pass streams the entire head twice. Keep it separate from timing-sensitive trials. Hashes are stored in the result files. Tiny floating-point differences may vary by BLAS.

```sh
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1
python3 -B -m unittest research.screen.test_future
node --test research/screen/*.test.js
for method in sky regret anticipation stop transport blocks
do
  python3 -B -m "research.screen.$method" | cmp - "research/screen/$method-result.json"
done
```
