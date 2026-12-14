# Which hypothesis is worth measuring next?

[Italiano](it/screening-gpqa.md) · [Open GPQA screening](http://127.0.0.1:5173/#home/gpqa/en) · [Plan a trial](benchmarks.md)

## Read one comparison

Open [H37](http://127.0.0.1:5173/#home/gpqa/H37/en). The 11 Short questions have a 1,024-token cap. Long uses 20 different questions at 4,096. Never subtract the two percentages to estimate a budget effect. A budget experiment needs the same questions at both caps.

| Long baseline | Correct before → after | Explicit mistakes fixed | Invalid or unfinished recovered | Correct lost |
| --- | ---: | ---: | ---: | ---: |
| Original | 0 → 6 | 0 of 1 | 6 of 19 | 0 |
| H16.3 | 5 → 6 | 1 | 1 | 1 |

With **Compare with → H16.3**, inspect E82 (fix), E91 (recovery) and E49 (loss). Select a number to open the archive. **Lab** opens the paired view at the first fix, loss or recovery when present. Against Original, H37 also produced ten new wrong answers and two new invalid outputs. A new wrong answer counts any transition into wrong. The old Long baseline had only one explicit error. The local quality rule requires two fixes, so this panel cannot establish that claim against Original. Choose the reference before new measurement.

The historical screen includes controls and completed supplements. Short covers 67 versions and Long covers 43. A dash means no complete panel or an undefined denominator. The signed **gap closed** equals net additional correct answers divided by baseline misses. It can be negative and is undefined for a perfect baseline. This is a local descriptive statistic.

## What we took from OpenWSP

[OpenWSP, sections 2.2–2.3](https://arxiv.org/html/2611.36676v1) distinguishes reading model weights, editing behavior and improving a skill. It varies access to the model, limits forward calls and separates practice from evaluation. Qwentum asks three related questions.

1. What information and design effort did the method use? Record signals, model calls and setup time. Distinguish a fixed weight edit from a decoder or hybrid method.
2. What behavior changed? Compare each question against a reference and an ablation. Count collateral losses, protocol errors, unfinished answers and costs alongside gains.
3. Does the benefit transfer? Lock the family, validate on unseen questions, repeat, then review each target task. The [local three-task pilot](../benchmark/bench-tonight-v2.json) measures budget feasibility. It cannot certify transfer.

The paper's tasks and scores are separate. Qwentum enforces file constraints locally. Runtime access, actual forward counts and measurement provenance need independent checks by the operator.

## From a proposal to a screening file

1. Save **New proposal** or pick a catalog method. Search a code or name across the catalog, including unmeasured entries. Select candidates with the checkboxes. **Selection** keeps the order, reference and objective on this browser. Earlier D revisions remain searchable alongside P-local revisions. A local proposal retains its own reference and revision. Lab projections are assumptions only.
2. Choose **Correct errors**, **Save time and tokens** or **Same sequence, faster**. Download **Screening template**. Freeze the intended implementation, ablation, environment and budgets externally before collecting native observations. No upload or inference starts in this view.
3. Fill in the exported `qwentum.gpqa.discovery.v1` file using private local measurements. Import complete Short panels first. Long can stay blank. To add Long, import the combined file for the same selection. Each import replaces the session view. Keep the original file privately.

| Contract | Fields and checks |
| --- | --- |
| Identity | Keep the ordered candidates, revision, lineage, prediction, mechanism, reference, control description and falsifier. Complete empty predictions and controls. Use distinct implementation digests, matched controls and a confirmed runtime. |
| Design | `access.signals` lists one or more of `weights`, `outputs`, `activations`, `routing`. Set `intervention` to `static`, `decoder` or `hybrid`. Use the same unit of model work across methods. Record `0 ≤ usedForwards ≤ maxForwards` for design. Registered rows require static weight access. |
| Panels | Preserve IDs, order and caps. Record SHA-256 for protocol, environment, implementation and unique panel receipts. Use lower-case hexadecimal. List fit IDs in `plan.fit` and exclude both panels from fitting. Do not include prompts, keys, traces or executable code. |
| Triples | Each ID needs reference, control and candidate. Supply `status` (correct, wrong, invalid, unfinished), `emitted`, `reasoning` and active `ms`, including runtime verification. Exact tests require `sequence` SHA-256 and `ended: true`. Record setup separately in `plan.setupMs`. Payback is setup divided by mean time saved per request, rounded up when positive savings exist. |

The [screening rules](../research/screen/evaluate.js) require zero lost correct answers. Quality needs at least two explicit fixes. Speed needs at least 10% time and 15% token savings. Exact requires a matching sequence and at least 10% time savings. Other checks include outcome mix, control, sensitivity to a single question and setup cost. Even a clean development result needs independent replication.

## Independent confirmation

Export **Validation draft**. Complete pairs of imported panels carry their file digest and recognized implementation fields into the draft. A digest identifies bytes. Verify all receipts externally. Complete the separate screen digest, prediction, task targets, protocol, environment, setup bound and fresh IDs. Include E1–E96 and any additional exposed examples in `exposed`. Use disjoint Short and Long panels and keep fit IDs out. Track aliases and duplicate content upstream.

In **Validate**, open the entire [v2 campaign](../src/home/campaign.js) before testing. Keep one family of at most 300 declared claims, including searched variants. Retain the seal. Download the evidence template and import both measurements and a distinct repeat for each panel. The least favorable paired test against reference and control across both budgets and repeats determines the claim p-value. Holm adjustment covers the whole family. At 300 claims the smallest possible first rejection requires at least 13 favorable signs with no losses. This is a theoretical floor. Power depends on the expected effect. An 11-question panel cannot meet it.

**Add to draft** opens a separate plan editor only for registered methods. A discussion, selection or review never starts a job. **GPQA only** methods such as H33.1 need a task-specific verifier before transfer. Review open-ended tasks separately.

For maintainers, `node scripts/gpqa-screen.mjs` rebuilds the compact public index from complete reports after an authorized evidence update. `node --test src/home/gpqa.test.js` checks the projection and import boundaries. Keep the cited catalog edition intact.
