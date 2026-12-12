# GPQA margin crossings

[Qwentum in English](http://127.0.0.1:5173/#benchmark/en) · [Italian dashboard](http://127.0.0.1:5173/#benchmark) · [Aggregate measurements](../public/margins.json) · [Frozen predictions](margin-plan.json)

## Decision rule

A correction is an incorrect original choice that becomes correct. A regression is a correct choice that becomes incorrect. The independent test passes only if the primary edit produces at least one correction and zero regressions. A tied letter score is flagged and should be inspected. This is a finite-sample rule. It cannot guarantee that a model retains all correct answers on future prompts.

For each item let the margin be the first-token logit of the keyed letter minus the largest logit among the other three letters. A positive margin picks the key. Compute the maximum **after** predicting all four logits, since the strongest distractor can change with phase.

## Forecast

Use the [previous GPQA Diamond run](GPQA.md) as development data. Fit a separate function a + b cos φ + c sin φ per question and letter through the 152°, 197° and 332° observations. The standard rotation at θ = 45° predicts no phase with both a correction and zero regressions. In particular, item 115 is predicted to lose its original positive margin throughout the sweep.

As a second hypothesis, keep the original pair and superimpose the difference between rotations at opposite phases. For each adjacent pair of rows in columns 233 and 466 of the layer 39 projection, define complex amplitudes A and B. Use the same input matrix for both rotations. Round only the final result to BF16.

    W′ = W + R(45°, φ) W − R(45°, φ + 180°) W
    A′ = A + √2 exp(iφ) B
    B′ = B − √2 exp(−iφ) A

The difference cancels the diagonal terms. The squared norm of the edited column pair triples before rounding. This classical, nonunitary edit changes both direction and scale. The standard rotation control at the same phase helps distinguish the two edits. It does not isolate a phase effect at matched norm. Strata Metal 0.1.77 reports that the copied BF16 projection is executed as Q8_0. Only temporary APFS copies are patched.

Approximate the new logits by adding the difference between the two fitted logit vectors to the measured original logits. This assumes local linearity of the model response, which may fail especially for a larger edit. For each integer phase, plot the highest margin among previously incorrect items and the lowest among previously correct items. Both must be positive for the forecast to pass.

- **294°** maximizes the smaller of those two margins after filtering for zero regressions and maximizing the number of predicted corrections.
- **251°** instead maximizes the best margin among previously wrong items under the same filter. An additional standard rotation at 251° serves as the control.
- The positive forecast range for the opposite-phase edit spans 237° through 308°. Most phases are forecasts only. No raw generation is claimed for unmeasured phases.

## Separation of selection and verification

The 198 Diamond questions supplied the calibration logits, answer key and baseline. Reusing the baseline saves a run but leaves the possibility of runtime drift. Predictions for new phases on these same questions are in-sample diagnostics. The runner froze the five entries in the plan, their matrix digests and the primary decision rule before any new inference.

The independent set contains the remaining 250 [GPQA Main](https://github.com/idavidrein/gpqa/tree/56686c06f5e19865c153de0fdb11be3890014df7) questions after excluding all Diamond question texts with case and whitespace normalization. Only the original and the locked 294° edit run on this set. This checks transfer to disjoint questions from the same benchmark. The questions, their shuffled choices and English answer instruction are identical across each comparison. The first-token scoring rule uses A–D logits without extended reasoning. The authors' data are © Irving David Rein, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The dashboard omits source text and answer keys.

The official keyed position is retained even on Main item 157 in the shuffled holdout, where one distractor repeats the correct text. The independent audit also reports the result without that item. No outcome-based exclusions are allowed.

## Run and audit

Start from the [previous scores](gpqa-scores.json) and the original local checkpoint. The GPQA loader downloads the authors' archive if needed. No Python packages are installed into the project. During an active measurement the runner replaces the public snapshot at each arm boundary, on its first answer and every five items. The browser checks once per minute and stops at completion. Complete arms can be resumed from the saved evidence. An interrupted partial arm is rerun from its first item.

```sh
uv run --no-project --isolated --index-url https://pypi.org/simple --python 3.12 \
  --with numpy==2.5.5 --with tokenizers==0.23.3 python -u benchmark/margin_run.py
python3 benchmark/verify-margins.py
npm test
npm run build
```

The standard-library audit reconstructs the keys independently, checks input separation and verifies margins and paired counts against stored logits. The Node tests also reconstruct the BF16 matrix using the direct complex expression. To measure again from scratch, use a separate copy without the saved margin scores or public snapshot. Keep the frozen plan to check the selected phases and exact weight hashes.

## Interpreting the original accuracy

The [Qwen4-35B-A3B model card](https://huggingface.co/Qwen/Qwen4-35B-A3B#benchmark-results) reports GPQA Diamond 86.9. Its default reasoning effort is high. The local Compact model uses reasoning off and grades a single token among four letters. The installed compatibility template matched the [published template](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/tokenizer-compat/chat_template.jinja) byte for byte. Letter IDs 32 through 35 decode to A through D. These checks do not establish parity with Qwen's evaluation.

The local baseline picked B on 86/198 Diamond prompts and 105/250 held-out prompts. B was keyed 44 and 58 times respectively. These counts motivate a separate option-order test. They do not measure a causal effect. On the separate 48 local English prompts, forced-choice scoring yields 36 correct and parsing up to eight generated tokens yields 39 correct. This is a demonstration of scoring sensitivity only. A later [high reasoning pilot](HIGH.md) covers six selected prompts. Rebuild the [audit](baseline-check.json) using the same isolated Python environment and `benchmark/baseline-check.py`.

## Diamond measurements

| Edit | Original correct | Edited correct | Corrections | Regressions | Mean absolute margin error |
|---|---:|---:|---:|---:|---:|
| Opposite phases 294° | 85 | 86 | 1 | 0 | 0.000461 |
| Opposite phases 251° | 85 | 86 | 1 | 0 | 0.000557 |
| Rotation 251° | 85 | 84 | 0 | 1 | 0.000180 |

Item 66 moved from −0.032412 to +0.011452 at 294° and +0.027592 at 251° under opposite phases. The estimates were +0.011404 and +0.027657. Item 115 stayed correct for both and became incorrect under the standard rotation at 251°. All 594 signs matched the estimates, with only three actual crossings across two distinct prompts. The estimate for the margin is conditional on previously measuring the same question at three angles. Regenerate the chart data with `python3 benchmark/verify-margins.py --export`.

## Independent result

Both versions scored 95/250 (38.0%). The 294° edit changed one wrong choice into a different wrong choice. No margin crossed zero, so there were no corrections and no regressions. Excluding item 157 leaves 95/249 for each version. The edit did not meet the locked decision rule. Keep the original checkpoint.

The complete [report](../public/margins.json) covers 1,094 new scored requests. The prior 198-item baseline and three calibration runs were reused. This experiment measured letter selection under a specific decoding protocol, not unrestricted answer quality.
