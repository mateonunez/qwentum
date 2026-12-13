# Future compilation · exploratory protocol

Use the six previously examined Qwen4 Compact High development questions. The historical outcomes were visible before design. Freeze the following comparison before inspecting new predictions. Do not select thresholds on scored results. No inference, live model edits, data exports or writes to the benchmark cache. R107 stays open because learned pause positions are absent.

## Readouts

1. R105. Withhold a whole question, including every later state and teacher observation, from fitting. At each of 0, 64, 128 and 256 reasoning positions fit on the other five original trajectories. Use dual ridge with regularizer 0.1 times mean squared input norm and no intercept. First learn a residual map to the native pre-close state at 512, fold it into four actual output rows, quantize to Q8 and check state error, native A–D logits and agreement. Compare identity and a training-mean state. Native pre-close letters are diagnostic only.
2. Fit three additional corrections to those four output rows, separately targeting the centered forced A–D logits after 256, 512 and terminal reasoning positions. The terminal checkpoint is the earlier of natural closure and the 1024 cap. At 256 the first teacher reconstructs the current forced decision. Preserve the row mean before quantization. Evaluate the Q8 heads as separate decision readouts. Keep greedy reasoning unchanged. Distinguish the result of reading four scores from generating a valid answer.
3. R106. Use equal priors and softmax per head. The phased readout squares the magnitude of the sum of square-root probabilities at phases π(1 − p / max p) per head, then normalizes. Compare the last head alone, arithmetic mean probabilities, zero phases and the unedited same-time forced read. No phase selection, no correct-letter features. Measure the effect on the chosen letter separately from confidence.
4. R108. At the first checkpoint where the winner has at least 0.80 normalized mass and at least two of three heads agree, exit. Single-read controls use the same threshold with no vote. Otherwise defer to the recorded endpoint. Report early errors, lost correct answers, gains, answer changes, and reasoning positions spared. Preserve the distinction between correct early exits, identical terminal answers, and a correct final aggregate. Evaluate sensitivity at 0.70 and 0.90 descriptively only.

## Transfer diagnostic

The separate GPQA Short archive has no dense states. Train a lower-dimensional proxy on all six original development questions using only centered forced t=0 scores to predict the three later score vectors, with the same residual regularization. A linear map on four scores can be folded into the letter rows before rounding. Only the score-space calculation is observable on Short. Never label this as a validation of the dense Q8 heads. Use H34-Control's mean initial read over four repetitions in the original order. Compare against H16.3 on the ten covered prompts, exclude the missing read and disclose its cause. Charge all four reads to the diagnostic. Do not use any Short key in fitting, gating or feature selection.

## Decision

Require no lost correct answers, no incorrect early exits, at least two correct early exits and at least 20% aggregate reasoning saved before considering a pilot. Require a benefit over the unedited confidence gate and both equal-prior controls to attribute value to phase. A positive screen requires independent replication and an implementable, costed interface. Never promote a proxy alone. Only hand off a viable candidate to main after ordinary queue completion. Exact sequence identity is outside this decision-only experiment.

## Exploratory follow-up after the primary result

Inspecting the original six traces showed high confidence in an initially wrong answer that weakened over time. Check the same winner at consecutive forced reads, requiring rising top mass and final mass at least 0.80. Test first eligible exit through 512. Compare the same threshold without a trend requirement and a simple limit at 512. Report the five archived phase runs separately and keep the 100° run as a separate stress test. These are repeated measurements of the same questions. Report the cost of the necessary independent probes. If high confidence still fails, do not tune a new threshold. No promotion on post hoc evidence.
