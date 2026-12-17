# How to read an experiment

[Italiano](it/metodi.md) · [Catalog](../public/docs/README.md) · [Reader and agent guide](HYPOTHESES.md) · [Grouped GPQA](grouped-gpqa.md) · [Compact protocol](../benchmark/ULTIMA.md#focused-gpqa-long) · [Screening methods](../research/screen/README.md)

**Start with the comparison.** A shorter answer may be a premature stop. An extra correct answer may be a recovery from a timeout. A faster simulation may still cost more on the machine. The three examples below show how to tell.

## Identify the evidence first

| Source | What you can infer |
| --- | --- |
| [Compact snapshot](edition.json) | Recompute paired effects on the recorded panels. The method cards describe the edition at capture time. |
| [Day Zero results](calibration.md) | Compare strict grades, recoveries and the separate final-choice diagnostic for all 15 versions. The task pilot uses a different memory configuration. |
| [Unsloth development study](../research/screen/NATIVE-STUDY.md) | Check a mechanism under controlled interventions. For P118 the same six questions yielded 18 natural answers over three seeds. Count six question groups when assessing independence. |
| [Grouped GPQA](grouped-gpqa.md) | On the operator Mac, compare graded outcomes within one panel and round. Record the model, protocol, seed, budget, revision and plan digest. An ID such as H16.3 can appear under different models and sampling rules. |
| [Independent confirmation](decisions.md#independent-confirmation) | Test the frozen claim on fresh question groups and a disjoint repeat. A roster, a reservation and a result on exposed questions each leave this test open. |

For example, the [P119 replay](../research/screen/FIRST-DIVERGENCE.md) selects between two recorded continuations. It yields 15 correct out of 31 exposed questions. To assess the actual policy, look up [P119 in Decisions](http://127.0.0.1:5173/#home/decisions/P119/en) and inspect the linked Short and Long receipts separately. Charge the extra reads and routing time. Reusing the same questions can check the implementation but cannot establish generalization.

## H37 · What actually changed?

[H37](../public/docs/cards/method/H37.md) adjusts a single row of Qwen4 Compact. This row scores the token that ends reasoning. Two development examples were correct at every fixed checkpoint. H37 targets earlier stops there and protects harder prefixes. The [fitting protocol](../benchmark/H33.md#final-gpqa-supplement) describes its constraints. At inference the row stays fixed.

On the Long panel in the [13 December snapshot](edition.json), these are totals across the **same 20 questions**. Small differences in active time can reflect execution conditions.

| Method | Correct | Wrong | Invalid | Unfinished | Reasoning tokens | Output tokens | Active seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](../public/docs/cards/method/Original.md) | 0 | 1 | 0 | 19 | 79,065 | 79,070 | 1,736.414 |
| [H16.3](../public/docs/cards/method/H16.3.md) | 5 | 13 | 2 | 0 | 10,575 | 10,760 | 275.944 |
| [H31](../public/docs/cards/method/H31.md) | 4 | 12 | 3 | 1 | 13,992 | 14,482 | 346.104 |
| H37 | 6 | 11 | 2 | 1 | 13,049 | 13,379 | 334.566 |

A different reference changes the question.

| H37 compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New explicit errors | Net correct |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 0 | 6 | 0 | 10 | +6 |
| H16.3 | 1 | 1 | 1 | 1 | +1 |
| H31 | 2 | 0 | 0 | 1 | +2 |

**Interpretation.** Original ran out of budget on 19 questions. H37 recovered six and also produced ten new wrong answers. Against H31, H37 retained all four successes and corrected two mistakes, but introduced one new wrong answer. Against H16.3 it lost a correct answer and took longer. A zero-loss, zero-new-error rule would reject a claim of clean improvement. On Short, H37 and H31 both scored 7/11. Neither comparison establishes a general effect.

To reproduce the last row without inference, run `node scripts/docs.mjs show H37` and read `panels.long.paired.H31`. Net correct equals `corrections + recovered − lost`. Check the totals against `node scripts/docs.mjs show H31`. The [script](../scripts/evidence.mjs) verifies equal question order, then pairs the rows at the same index.

## What counts as a measurement?

- **Model and task.** This H37 comparison uses Qwen4 Compact, English forced-choice GPQA Extended questions, High reasoning and greedy decoding. The [browser weight lab](../WEIGHT-SPACE-PROGRAMMING.md) uses a separate BF16 extract for illustration. Interference here uses classical computation. The evidence supports no claim of quantum acceleration.
- **Short.** Eleven questions, 1,024 output tokens each. The 59 completed methods and controls give 649 graded decisions. Some approaches were designed after viewing previous results.
- **Long.** Twenty different questions, 4,096 output tokens each, chosen from prior disagreements. The [focused roster](../benchmark/gpqa-focus-v1.json) retains 35 methods. Older plans described larger schedules. Deferred arms and the two archived H4-D answers stay outside this comparison. Timing supplements are a separate series.
- **Comparison unit.** Within a panel, the question, answer order and budget must match. One question supplies one paired observation. A missing row has no grade. The five [H33 policies](../benchmark/H33.md) can share a replay, so five graded choices need not cost five independent generations.
- **Scope.** These are small, exposed, exploratory subsets. Comparing their accuracies cannot isolate the effect of budget. A budget test needs identical questions at both limits. Keep these figures separate from a vendor benchmark or an unseen validation set.

### Outcome dictionary

| Field | Counted event |
| --- | --- |
| `correct` | A valid generated choice matches the key. |
| `wrong` | A valid generated choice differs from the key. |
| `invalid` | The response fails the required output format. |
| `unfinished` | Generation did not complete under the protocol. |
| `corrections` | Reference wrong, candidate correct. |
| `recovered` | Reference invalid or unfinished, candidate correct. |
| `lost` | Reference correct, candidate no longer correct. |
| `newWrong`, `newInvalid`, `newUnfinished` | Candidate enters that outcome from a different one. These counts can overlap `lost`. |
| `reasoning`, `emitted` | Aggregate reasoning and output token counts reported by the runner. Output already includes reasoning. Check the particular decoder protocol for extra requests. |
| `activeMs` | Sum of recorded active milliseconds, rounded once. Request work is included. Deliberate pacing is excluded. |

Compute accuracy as `correct / n`, including invalid and unfinished answers. Resource deltas are `100 × (candidate − reference) / reference`. A negative resource delta means lower consumption. A missing or zero denominator has no percentage. [Resource history](../benchmark/ULTIMA.md#resource-envelope) documents a pacing change during Long and the ordering changes. Active time alone does not control for thermal state, repeated prefills or shared verification. Repeat timing with matched conditions before making a speed claim.

### When the model gives a clear answer in the wrong format

GPQA scores the final option. The strict grader checks the required format and compares the submitted choice with the key. It never requires the model’s reasoning to match a reference explanation word for word. A blank cell awaiting a grade differs from a graded attempt that ran out of tokens.

In the private [semantic review](grouped-gpqa.md#reading-a-choice-outside-the-requested-format), a reader can identify one option from an unambiguous paraphrase in the final answer. Conflicting choices remain unresolved. Report this count alongside the strict score on the same questions. It leaves the original grade, catalog and admission decision unchanged. The review cannot establish whether the reasoning was sound.

### Read the formulas

Let `hₜ` be the model state at a step and `C` the output row for ending reasoning. On the same prefix, adding `Δ` to that row changes its logit by `hₜᵀΔ`. If `gₜ` is the original logit minus the strongest competing logit, a strictly positive `gₜ + hₜᵀΔ` predicts a stop under the first-crossing test. Once the token choice changes, the recorded trajectory no longer predicts subsequent choices.

`O` is the opening row. In H5-3D, `E` is the end-of-message row. In H16.3, `E` and `L` instead denote early and late mean state vectors. `Q8` denotes the quantized representation. Recheck the decoded edit. A forced checkpoint tests a choice at an imposed time. Reaching it in development says little about whether a new question will be answered correctly. [H7.3](../public/docs/cards/method/H7.3.md) met six targets in calibration and zero exact targets when fitting without the held question.

## R104 · Is a saved round a speedup?

[Run 4](../research/evidence/R104.md#run-4) reconstructed the same 3,072 recorded tokens after verification. Two chained proposals saved 372 simulated serial rounds. Direct transport saved 349 and a single offer saved 335. The incremental saving over one offer was 37 rounds. The native cost of prediction, verification, transfer and rollback remains unresolved. [The readiness check](../research/R104-transport.md) documents the missing runtime operations. The card's review and empirical status answer different questions.

## P001 · When can a test be skipped?

[P001](../public/docs/cards/proposal/P001.md) looks for matching token histories with a gap. It offers a successor only when matches agree. Even an optimistic selector in its candidate class can save at most about 6.905% under the published cost ratio of 0.70782. This falls short of a 10% target on the six development traces. Revisit the bound if the candidate class, traces or verification price changes. [Screening assumptions](../research/screen/prospectus.md) and [subsequent tests](../research/screen/future-evidence.md) explain why individual proposals can change status.

## What would strengthen the evidence?

1. Freeze the mechanism, allowed inputs, budget, controls, exclusions, failure conditions and cost model before collecting fresh answers.
2. Keep entire question families separate across fitting and evaluation. Use an untouched panel with a simple baseline and a control that isolates the intervention.
3. Count searched alternatives across batches. Predeclare how to handle multiple comparisons. Report paired uncertainty, absolute counts and which conclusions change when a question is removed.
4. Repeat on the target runtime, charge all work and preserve negative results. Test transfer to another task separately.

These are requirements for a stronger future claim. They describe the [planned review process](../benchmark/HYPOTHESIS-PIPELINE.md). They do not retroactively upgrade these results.
