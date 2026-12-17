# Which hypothesis is worth measuring next?

[Italiano](it/screening-gpqa.md) · [Grouped GPQA](grouped-gpqa.md) · [Compact Q8](http://127.0.0.1:5173/#home/gpqa/en) · [Plan a trial](benchmarks.md)

## Choose the comparison

| What you have | Next step |
| --- | --- |
| A registered method on Unsloth UD-IQ3_XXS | In [Short → Plan](http://127.0.0.1:5173/#home/ud-round-short/plan/en), search by ID, name or proposal. Save a new round, then [schedule one start](grouped-gpqa.md#schedule-a-round). Review Short results before choosing a separate Long group. |
| A research proposal | Open [Decisions](http://127.0.0.1:5173/#home/decisions/research/en) to inspect its evidence and controls. Only reviewed implementations can enter a grouped run. |
| A new formula for Compact | Follow the local workflow below. Its Q8 edits and grades stay with Compact. Reusing the idea on Unsloth requires a separate Q6_K implementation and calibration. |
| Measurements from another system | Use [external measurements](#optional-external-measurements). Imported results support a review. They leave the native queue unchanged. |

## Preview an edit without running a model

Open [New hypothesis](http://127.0.0.1:5173/#home/gpqa/create/en) in the [local app](../README.md#quick-start). Name the draft **Orthogonal close**, select **Projection** and check that the direction reads `perp(O - E, C)`. Set the norm to `0.120` and choose **Save time and tokens**. Look for **33 + 60 generations** in the preview. The three versions on 11 Short and 20 Long questions give 93 planned answers. You can stop here.

![Compact formula editor. The preview lists the proposed edit, Original and a shuffled control with the same requested norm.](assets/new-hypothesis.png)

**What would support this idea?** Compare the direction with a shuffled edit of the same size. If both save the same time and preserve the same answers, the direction itself has yet to explain the saving.

## Run a local Compact comparison in Home

These steps need the private Compact setup. For the Unsloth workflow, use [grouped GPQA](grouped-gpqa.md).

1. Choose [New hypothesis](http://127.0.0.1:5173/#home/gpqa/create/en) to write a new direction from the original weights. Give it a name, choose a goal, enter the direction, review the control and select **Save and prepare**. A new revision preserves the earlier formula and its results. Change the goal by creating a revision. Compare formulas with different goals in separate runs.
2. To scale an existing edit, open [New variant](http://127.0.0.1:5173/#home/gpqa/new/en). For a full-strength method, open **Compare → Test on GPQA**. Tick multiple rows and open **Prepare** for a group. For an existing written proposal, choose **Define GPQA formula** to create a revision. A different decoder, target layer or verifier needs its own implementation.
3. Choose **Short → Long** or **Short only**. The first uses all 31 questions, the second stops after 11. For one formula, Original, the shuffled control and the candidate generate 33 Short answers and 60 Long answers. Shared versions run once per panel. No grades come from the archive.
4. **Check plan** validates the local assets and resources without inference. Review the counts and weights. **Confirm and start** authorizes only this plan and stop point. A changed plan or expired check requires another check. Draft edits survive a refresh in the same tab. Launch tickets do not.
5. [Live](http://127.0.0.1:5173/#home/gpqa/runs/en) refreshes every five seconds. Pick a question to inspect its local trace, active time and tokens. **Pause** requests a stop at the next check. To continue, select the same run in Live, check it again and choose **Confirm and resume**. Only ungraded work repeats. Starting from Prepare creates a separate run.

In **Proposals**, **Hide from GPQA** removes one local revision from screening in this browser. **Show in GPQA** restores it. Both actions preserve the proposal and recorded results.

### What changes in the model

The [formula editor](http://127.0.0.1:5173/#home/gpqa/create/en) uses three pinned 2,048-dimensional rows of the local Compact output matrix. C closes reasoning, O opens reasoning and E ends a message. The input is a direction. The only modified row is C on a private clone.

| Expression | Meaning |
| --- | --- |
| `perp(O - E, C)` | Remove the projection of O − E onto C. |
| `reflect(E, O - C)` | Flip the component of E parallel to O − C. |
| `tanh(C * O) - E * roll(C)` | Multiply matching coordinates, apply tanh elementwise and shift C right one position with wraparound. |
| `unit(O) - 0.3 * unit(E)` | Normalize the two inputs separately before subtraction. |

Use `+`, `-`, `*`, parentheses and numbers up to 9.9999 with at most four decimal places. The [parser](../src/home/weightFormula.js) limits programs to 31 operands and operations in total. The [worker](../benchmark/home_formula.py) checks the types again. It accepts a vector result and computes `Q8(C + r × unit(direction))`. The chosen norm r ranges from 0.010 to 0.420 in steps of 0.001. This design limit brackets the sizes of the registered edits on this model. It carries no guarantee about accuracy.

The control shuffles the coordinates of the edit once with seed 74112. The two norms match before encoding. **Check plan** reports their decoded norms and changed coordinate counts relative to C. A zero direction, duplicate encoded row or source mismatch blocks launch. One shuffle is a diagnostic control. It cannot establish that the direction generalizes.

Up to 12 candidates can share a plan. The ten registered edits also support interpolation with `Q8(C + s/100 × (D − C))`, where D is a registered row and s is an integer from 1 to 99. The control in that case uses D at full strength. Formula runs use `qwentum.gpqa.local.v2`. Old v1 plans remain readable. The local plan records program tokens and the revision digest. The descriptive text stays in browser storage. The worker never runs pasted code.

Local execution needs the development service (`npm run dev`), the prepared macOS/APFS environment, Qwen4 Compact, pinned Strata, tokenizer, English GPQA assets and the private Q8 registry. The public build can preview the plan. The [worker](../benchmark/home_gpqa.py) shares the benchmark lock, runs one worker at 50% target duty and requires AC power, at least 70% charge at launch and 12 GiB free. Unplugging, 10% charge or less, unsafe memory pressure or insufficient space stops work. Plans, reports and traces under `.bench-cache` are private.

Live compares only questions graded for the candidate, reference and control. Positive cost percentages indicate savings. Active time includes prompt processing and stepwise readout. Elapsed time includes pacing. Outcomes are exploratory even after both panels finish. Independent validation and transfer require separate decisions.

## Read one Compact comparison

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

## Optional external measurements

Open **Prepare → Advanced** for the saved selection and file workflow. This separate interface exchanges measurements with other implementations.

1. Save **New proposal** or pick a catalog method. Search a code or name across the catalog, including unmeasured entries. Select candidates with the checkboxes. The saved selection keeps the order, reference and objective on this browser. Earlier D revisions remain searchable alongside P-local revisions. A local proposal retains its own reference and revision. Lab projections are assumptions only.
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

**Add to transfer** opens a separate plan editor only for registered methods. A discussion, selection or review never starts a job. **GPQA only** methods such as H33.1 need a task-specific verifier before transfer. Review open-ended tasks separately.

For maintainers, `node scripts/gpqa-screen.mjs` rebuilds the compact public index from complete reports after an authorized evidence update. `node --test src/home/gpqa.test.js` checks the projection and import boundaries. Keep the cited catalog edition intact.
