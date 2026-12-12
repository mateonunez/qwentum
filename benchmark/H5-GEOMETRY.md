# H5 · What the 3D experiment can identify

[Interactive view](http://127.0.0.1:5173/#benchmark/dimensions/en) · [Offline results](h5-geometry.json) · [Original experiment](SPECTRAL.md)

This diagnostic uses three output rows and the archived development probes. It does not launch a model, touch the shared inference queue or change the frozen generation plan. The only output of `python -B benchmark/h5_geometry.py` is the diagnostic JSON. Use the same environment as H5. Run `node --test benchmark/h5_geometry.test.js` to check the artifact.

## Separate scale from direction

Let m be the shortest edit satisfying the two Diamond 66 constraints and v the difference between the 315-token edit and m. In the 3D subspace every admissible edit has the form m + λv, with m perpendicular to v. Its squared norm is ‖m‖² + λ²‖v‖². At the 315 edit norm only λ = ±1 remains. Scaling only the free component preserves both constraints before Q8. At unit scale it contributes 2.741% of squared edit norm.

| Period, tokens | Original λ | Time-weighted λ | Q8 prefix after matching the original fit to the 315 edit norm |
|---:|---:|---:|---|
| 200 | −20.008 | +9.073 | f9205055 |
| 300 | +2.033 | +4.597 | d2c9eb6e |
| 315 | +1.000 | +4.040 | d2c9eb6e |
| 330 | −1.819 | +8.436 | f9205055 |
| 500 | +11.466 | +5.502 | d2c9eb6e |
| 700 | +3.507 | +5.085 | d2c9eb6e |

The script checks full byte equality. Before matching, all six rows differ. A win against the mirror would support one sign of the free component at this amplitude. It would leave the 315-token frequency unidentified.

## Sampling sensitivity

The four token positions are 0, 35, 491 and 686. Weighting the centered observations and their Fourier sum by trapezoidal widths (17.5, 245.5, 325.5, 97.5) changes λ at 315 by a factor of about four. The sign changes for 200 and 330. Neither quadrature can recover what occurred across the unsampled 456-token interval.

Omitting token 35 yields one identical Q8 row across all six periods. Omitting token 491 also yields one identical row, different from the first. Three centered observations span at most a plane. Within that plane the two independent anchor constraints again fix a unique edit. This is a rank diagnostic, not validation of a frequency.

## Thresholds and blind spots

At a fixed probe the pre-Q8 stop margin is affine in λ. Solve for a tie by dividing the negative center margin by its slope. The first crossings relative to the center are −31.784 at Main 138 token 529 (suppress a natural correct stop) and +87.907 at Main 101 token 0 (close immediately). These are stress tests, not recommended settings. A different stop earlier in generation would invalidate subsequent fixed-state projections.

Q8 norms are measured on decoded weights. Q8 logit shifts are estimates using minimum-norm states in the span of C, O and E. Quantization can introduce an unobserved out-of-span component. The matching flip counts on the tested grid do not bound the full model error.

Both H1 and H2 predict zero changes on the same 24 pre-Q8 probes. Yet each shortened reasoning on four of the six archived generations. For Diamond 66 the count fell from 686 to 134, between the probes at 35 and 491. Zero sampled changes cannot exclude earlier termination.

## Next discriminating comparison

Hold sampling fixed when comparing 3D and 2,048D. On the same validated dense states compare the 3D projection and full states using both the four original positions and all 687 positions. This separates the effects of measurement density and dimension. On dense full states, compare 315 with matched-norm alternative periods, a time shuffle, the minimum edit and the unedited control. Check actual greedy termination and correct answers on fresh questions. The reused 12-question pilot is exploratory.
