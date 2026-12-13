# Ultima hypothesis pipeline

**Home · Local review workflow · 13 December 2026** · [Active GPQA schedule](ULTIMA.md#focused-gpqa-long) · [Research screen](../research/screen/README.md) · [Transfer pilot](TRANSFER.md)

The next cycle should answer one question at each step. What would falsify this conjecture? Can the mechanism work on this model? Does it improve the outcome on unseen questions? Does that benefit survive the move to a specific task?

This workflow leaves the active schedule, all three supplements and the transfer hold unchanged. The screen currently produces local reports. No report enrolls a variant or starts inference.

## Use Home

1. Open [Screening](http://127.0.0.1:5173/#home/screen/en). Create a proposal or refine one from the catalog. Each edit appends a local draft with a parent, prediction, control and rejection criterion. Export the register to preserve it outside this browser. Export the plan draft and fill in the missing evidence before testing.
2. In [Qualification](http://127.0.0.1:5173/#home/review/en), open one v2 JSON plan for the entire confirmatory family, up to 300 claims. Declare all previously seen group IDs in `exposed`, all training groups in `plan.fit` and the ordered, untouched IDs, protocol digest and token cap per panel. Include source revision, parents, implementation, screen, discovery and environment SHA-256 digests, setup bound and intended tasks. The nested v1 scorer plan requires fresh native tests. Set runtime support and open-ended task readiness from external evidence. The UI cannot establish either from the historical scores.
3. Preserve the digest and a dated freeze receipt externally. Download the trial template. For each panel provide distinct primary and repeat receipt digests and the measured setup cost. Both `rows` and `replication` require one record per question with `id`, `reference`, `control` and `candidate`. Each arm supplies `status`, active `ms`, `emitted` and `reasoning`. Exact acceleration additionally requires equal sequence hashes, equal choices and `ended: true`. Price verification and rollback in the active cost.
4. Import the trials together. Check the paired outcomes and sensitivity, then record and export a separate decision for each eligible suite before leaving the page. Home checks consistency of submitted identities and measurements. Authenticity, exhaustiveness of exposure history, independent execution, actual grading and authorization remain external checks. There is no queue writer. Old GPQA comparisons are descriptive.

## The path through Ultima

| Stage | Evidence required to advance | What happens when evidence is weak |
|---|---|---|
| 1 · Propose | A testable prediction, observable inputs, one primary goal, a simpler control and a falsifier | Merge aliases, clarify the claim or identify the missing capability |
| 2 · Screen | A feasible upper bound where available, then a causal replay or the smallest valid feasibility test | Record the limiting assumption and the cheapest experiment that could change the decision |
| 3 · Discover | Matched native runs on development questions, a mechanism-specific advantage and a credible cost estimate | Refine a named failure on development data or stop this revision |
| 4 · Confirm | A locked candidate tested against both comparators on untouched questions, including the prespecified budget checks | Keep partial, mixed and underpowered results out of the finalists |
| 5 · Repeat | A separate execution of the unchanged comparison with matched costs and reproducible results | Investigate instability before any transfer decision |
| 6 · Transfer | Separate admission decisions for Math, Python maintenance and project creation, followed by isolated grading | Record the result per suite, including failures and unsupported tasks |

Any number of proposals may enter. No stage needs to fill a quota. A candidate can be useful on one task and unsuitable for another.

## What the two workstreams exchange

Research owns generation, controls, offline evidence and the reason to reopen a proposal. Ultima owns admission, execution, paired grading, replication and the per-suite decision. Both use the same immutable revision and evidence links. The operator decides when to release a new run.

| Record | Minimum contents |
|---|---|
| Proposal | Stable source ID, revision, parent revisions, mechanism, information available at decision time, prediction, target metric, falsifier, prerequisites and intended tasks |
| Screen | Exact assumptions, input and implementation hashes, cost model, coverage, comparator, result, uncertainty, reason and condition for another look |
| Candidate | Source links, one executable configuration, reference, matched control, goal, decision rule, model and runtime identity, all fitted or inspected question groups, expected setup and per-request cost |
| Trial | Ordered cohort, locked policy and data digests, disjoint groups, budget, prompt, grader, resource profile, stopping rule, run identity and any interruption |
| Decision | Paired outcomes, cost, sensitivity, evidence links, verdict, reason, next permitted action and the stage that owns it |

Keep P proposal IDs, R experiment IDs and H benchmark IDs. A proposal can have several experiments. A candidate may combine several parents. Preserve the links instead of renumbering history. A changed weight row, layer, threshold, decoder or control creates a new revision. Record the single change being tested and compare against its parent. A retry of the same interrupted trial keeps its identity and skips graded rows.

### Compatibility with the existing screen

The [proposal catalog](../research/screen/proposals.js) supplies bilingual descriptions, formulas, tests, prerequisites, source links and a manually assigned class for the bound. The [batch scorer](../research/screen/batch.mjs) accepts a separate plan and private observations. Map the candidate into its existing fields before adding new fields to a successor format.

| Existing contract | What the next version must add |
|---|---|
| `version`, `id`, `goal`, `family`, `ablation`, `reference`, `control` | Revision graph, testable prediction with units, direction and threshold, source evidence, intended tasks |
| `implementation`, `protocol`, `fit`, `questions`, `split` | Question group and exposure ledger across batches, input and environment identities, dated freeze receipt before any evaluation |
| `supported`, `cost`, `setupMs`, paired rows and `replication` | Measured cost breakdown, run receipts, independent repeat identity, complete final token and stop evidence for exact decoding |
| Ordered plan digest, counts, paired metrics, sensitivity, payback and verdict | Campaign-wide testing ledger, per-suite eligibility, signed-off admission decision and archive links |

Keep raw prompts, keys, private paths and per-question records local. A plan hash checks the content. The receipt must also establish when it was frozen. Preserve each report before updating the dashboard. A local `review` verdict opens a discussion. Only a separate admission record can enter a future queue.

| Screen output | Next action |
|---|---|
| `hold` | Name the missing data, capability or repeat. Keep the revision visible with its release condition. |
| `drop` | Close that configuration under the tested assumptions. Link any later redesign as a child. |
| `repeat` | Record whether the question is stability, sample size or a new mechanism. Only the last one creates a new candidate. Predeclare any additional sampling before looking at more results. |
| `review` | Inspect the sealed comparison and repeat, then record a separate decision for each eligible suite. |

The structural screen precedes these four trial verdicts. Its labels cannot populate a scored row.

### A worked decision

The [first 100 proposals](../research/screen/prospectus.md) illustrate why the assumptions travel with the verdict. At the modeled verification cost of 0.70782 serial steps per offer, 96 configurations fall below the 10% time target even under optimistic conditions on six recorded traces. P096 requires an unavailable encoding. P085 and P086 need a two-choice coverage test. P028 still needs a direct test. None has a measured speed win.

For the same-token copy family, at most 726 disjoint pairs can succeed across 3,072 positions. Even perfect abstention gives at most 6.91% savings. Reopen this bound if the price drops to 0.57686 or less, or derive a new bound if the action changes. A lower price removes this particular objection. Actual verification and rollback still need timing.

## Redesign GPQA around the claim

1. **Calibrate on development only.** Run Original on the same questions at increasing budgets within verified context limits. Record fast correct, slow correct, explicit wrong, invalid and unfinished outcomes. Flag repetition separately. If Original rarely finishes, revisit the budget or harness before spending the full comparison budget.
2. **Choose informative discovery cases.** Include each relevant outcome type. Use the same question at two caps to isolate budget effects. Match prompts, answer order and all other settings. Keep the historical Short and Long panels separate because their questions differ. A balanced diagnostic sample cannot estimate population accuracy.
3. **Reserve independent confirmation.** Group aliases, reordered options, repeated checkpoints and related traces together. Exclude every group seen during fitting, selection, debugging or previous scored exploration. Audit dataset overlap by content as well as ID. Freeze the representative sampling rule before seeing baseline outcomes. If too few groups remain, request fresh material and record insufficient evidence.
4. **Protect the holdout.** Display progress and operational errors while the cohort runs. Release comparative outcomes only at the declared decision point. A revised candidate returns to development, and exposed groups become ineligible for its next confirmation. A repeat on the same IDs checks execution stability and contributes no new independent questions.

### Two regression tests from the current run

- Across 59 Short versions, the only gains over Original came from E30 and E41, both unfinished at baseline. Zero explicit wrong answers became correct. Report recovery and correction in separate columns. Preserve the complete transition table, including failures introduced on other questions.
- H31 and H31.1 matched on all 11 Short token sequences and only 16 of 20 Long sequences. Share computations only when the executable configuration and measurement conditions are identical. Treat matching outputs as a reason to run a discriminating check at a different budget before pruning.

### Example of a refinement request

On the 20 Long questions, [H37](../public/dimension-gpqa-focus-v1.json) preserved all four correct answers from [H31](../public/dimension-long-extension-v1.json) and corrected two explicit mistakes, E82 and E94. E49 went from invalid to wrong. Against Original, all six correct answers recovered unfinished cases. The choice of reference changes the claim.

A useful follow-up would test whether protecting ambiguous prefixes preserves the two kinds of gains without adding explicit mistakes. Name H37 as the parent, keep a matched edit without protection, and compare with Original. Use the exposed examples only for regression checks. Estimate the benefit on fresh groups. This example creates no queue entry.

## Decide what a win means before running

Use the [current screening thresholds](../research/screen/evaluate.js) as proposed starting points. Choose one primary goal per revision. Compare against a competitive reference and a simpler matched control. Always report Original. When Original rarely finishes, add a competent finishing reference so preservation is measurable.

| Goal | Practical threshold against the reference | Evidence to inspect |
|---|---|---|
| Quality | At least two explicit wrong-to-correct fixes with at most 10% extra active time | Which mistakes changed, how many timeouts were recovered and whether the same mechanism beats the control |
| Efficiency | At least 15% fewer generated tokens and 10% less active time | Reasoning and total tokens separately, plus time saved on questions still answered correctly |
| Exact acceleration | At least 10% less active time with identical complete token streams and stops against both comparators | Sequence hashes, accepted and rejected proposals, verification, cache restoration and measured throughput |

For each comparator preserve every correct answer, allow no incorrect early exit and require no net increase in each of wrong, invalid and unfinished counts. Show gross transitions too. Count model timeouts and invalid outputs in the denominator. Missing measurements or infrastructure failures leave the trial incomplete. Require an advantage over the ablation and check that removing the most favorable question still leaves a benefit.

Alternate execution order with matched warmups, hardware, runtime, power policy and telemetry. Record elapsed time, active time and deliberate pauses separately. Include input processing, prediction, verification, device transfer and rollback once in active latency. For speed claims also report setup cost, break-even requests and net savings over the declared workload. The current 1,000-request example is a sensitivity assumption. Suppress timing ranks under mismatched pacing.

### Scaling from 100 to 300 ideas

Keep the exploration log separate from the confirmatory family. Record all searched configurations. Only a configuration selected entirely on development data can enter a fresh comparison. Lock the complete list of confirmatory claims, including separately tested variants, comparators, budgets and analysis points, before opening the holdout. Running in chunks changes storage only.

The original research scorer caps a batch at 100 and applies a fixed factor of 100. The [Home evaluator](../src/home/campaign.js) uses one ordered family and a Holm correction at 5% across all its claims, counting incomplete claims at probability one. Use raw one-sided paired sign probabilities with one observation per independent question, excluding ties. When both comparators and multiple budgets must pass, take the largest required probability for that claim. Count optional alternative ways to win as separate claims. Retain missing or stopped claims in the family with no rejection. Freeze the repeat rule up front and require both passes. Never pool repeat rows or evaluate until a threshold happens to pass.

For example, 300 actual confirmatory claims give a first cutoff of 0.05 / 300. Even 12 unanimous, independent wins yield 1 / 4,096, above this cutoff. Thirteen yield 1 / 8,192. An 11-question panel cannot clear this first hurdle. Check attainable sensitivity before allocating hardware. The test addresses direction. Report effect size, uncertainty, task coverage and failures separately. A sparse panel can justify more evidence without proving improvement or failure.

## Release finalists by task

Apply the quality safeguards first. Within each goal retain candidates that offer a distinct tradeoff in correctness, tokens or active time. Include Original and the relevant controls. Freeze the shortlist for each suite before seeing target scores. An A–D verifier needs a separately validated open-ended adaptation. A transferable static edit keeps its decoded identity.

Follow the [Original budget pilot](TRANSFER.md#original-budget-pilot) and the isolated grader checks before any release. The pilot informs budgets only. Rerun Original under matched conditions. Keep tool time, verification time, total model cost and end-to-end time visible.

| Current local selection | Decision unit | Fresh evidence available after the planned pilot |
|---|---|---|
| Terminal-Bench math subset | Report the Coq and Lean proofs individually | Both tasks are in the pilot. Reuse is exploratory. Independent confirmation requires more tasks. |
| DeepSWE Python maintenance | One binary outcome per project | Up to 28 projects after excluding the six pilot projects |
| NL2Repo project creation | Mean per-project test fraction and fully solved projects | Up to 98 projects after excluding the six pilot projects |

Validate overlap and access before claiming fresh coverage. These are local Compact experiments on selected benchmark tasks. Keep the published Qwen4 setup and the local subset clearly identified. Report each suite separately. A failed transfer remains evidence for a new revision on development data.

## Move superseded views to the single Archive

Migration follows a working replacement. Keep live scheduling, active hypotheses, outstanding holds, the current plan and transfer review in Ultima. Move superseded comparison views, closed pilots, replaced rankings and old protocol versions into the [existing Archive](../src/ArchiveIndex.jsx). Retain rejected candidates and negative evidence alongside successes. Keep the full revision history reachable from each active candidate.

Before redirecting any view, inventory its original route, locale, IDs, artifacts, dependencies and owner. Compare old and replacement views against the same snapshot. Require identical scored and pending counts, denominators, decisions, reasons, links and replay identities. Exercise saved links in English and Italian, including partial and interrupted trials. Preserve old URLs as aliases. Roll back the view mapping on any discrepancy.

Keep original manifests, signed-off decisions, reports, digests, exit receipts, workers, locks and queues in place. A navigation change must never trigger inference, regrade history or alter a live dependency. No migration is part of this draft.
