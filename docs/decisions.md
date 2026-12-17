# From a proposal to a benchmark

[Italiano](it/decisioni.md) · [Home → Decisions](http://127.0.0.1:5173/#home/decisions/en) · [Current workflow](grouped-gpqa.md) · [Agent contract](../research/SCOUT.md)

**You can review a proposal without running a model.** Open [P118](http://127.0.0.1:5173/#home/decisions/P118/en) in the [local app](../README.md#quick-start). Read **Next step**, then expand **Method and sources**. The pilot asked whether a stable answer lets the model stop early. A wrong answer can also stay stable.

| To understand… | Look for… |
| --- | --- |
| What the proposal predicts | The exact revision, comparator and result that would disprove it |
| What was measured | Linked trials, model and questions completed by both versions |
| What could change the decision | The next step and conditions for reopening it. [Confirmation](http://127.0.0.1:5173/#home/decisions/confirmation/en) covers a separate study on fresh questions. |

## Reading Decisions

**Research and results** brings unreviewed agent notes, registered GPQA contracts and their follow-ups into one list. **Needs review** includes open catalog items and local drafts. **Agent** shows submissions from the private inbox. **Results** shows proposals with a linked measurement, including separate development diagnostics. Check the source and revision before interpreting the status.

On the development Mac, a [private assessment](../research/SCOUT.md) can resolve a pending catalog or personal proposal. Decisions matches both the revision and the full proposal digest inside your browser. The source stays in place. A changed proposal needs a fresh review. The public site cannot read private decisions.

- On the operator Mac, GPQA refreshes every five seconds and the inbox every fifteen seconds while visible. The timestamp shows when both sources were last checked. The refresh button rechecks both sources. A conversation alone creates no record. Follow the [research handoff](../research/SCOUT.md) to submit and review a note.
- Open [P119](http://127.0.0.1:5173/#home/decisions/P119/en) or [P112](http://127.0.0.1:5173/#home/decisions/P112/en) for the latest complete paired result per version. A selected Long candidate can still have no Long score. A manual selection leaves the screening decision intact. **Method and sources** retains the original assessment. Related reviews point to the exact parent revision.
- P106.v2 measures extra reads only. P117 and P118 show [native development evidence](../research/screen/NATIVE-STUDY.md). These observations cannot qualify an arm. The public build uses checked-in evidence and browser drafts, with no private inbox or operator results.

## Research and screening

1. **Research.** Search by code, name, mechanism or source. Filter by origin and status. A research agent supplies a bilingual note with a prediction, cost, control and falsifier. The reviewer binds a decision to that exact revision. Only a development decision opens a prefilled draft. Keep a proposal, a replay and a registered hypothesis distinct. [Local instructions](../research/SCOUT.md).
2. **Screening.** Choose **Add to Short** on a GPQA contract. P119.v1 adds one policy. P112.v1 maps to H39 and H39.1 with their controls. On the operator Mac, review the roster and save the draft. Use [Overview](http://127.0.0.1:5173/#home/live/en) to [manage its start](grouped-gpqa.md#schedule-a-round). Editing a scheduled roster creates a separate draft.
3. **Selection.** Compare complete pairs on Short, then review the proposed Long roster and any manual exceptions. Keep earlier scores tied to their own round. Official nominations and reservations stay in review. Each launch requires separate approval.

## Earlier comparisons in the Archive

1. **GPQA results.** Inspect the [paired decision](http://127.0.0.1:5173/#home/decisions/gpqa/en) for both panels. The [previous selection](../benchmark/ud-selection-v2.json) covers Original and seven variants. None cleared all [transfer criteria](../benchmark/bench-ud-transfer-v1.json) on both panels. H16.2 preserved correct answers but introduced three new wrong answers on Short and five on Long. A higher total can hide regressions.
2. **P112 design.** [P112](future-gpqa.md) compares H39 and H39.1 with their respective parents H37 and H29, masking controls and Original. Seven configurations across 11 Short and 20 Long questions give 217 trials. The original P112 analysis needs all 217. Its pending trials do not block a separately reviewed group. Compare restored formatting on the **same invalid parent answers** with masking. Require at least two recoveries, a strict advantage over masking and no lost parent correct answers. A readable wrong answer still counts as wrong.
3. **Review for replication.** Look for at least two explicit wrong-to-correct changes against the parent and at most 10% extra active time on each panel. Home also checks for loops, lost correct answers and new wrong, invalid or unfinished answers against all three comparisons. A format-only result stays isolated. This [interpretation](../src/home/screenReview.js) leaves the sealed run and grading unchanged.

## Independent confirmation

The 31 questions above are already exposed. The archived 12-question pilot and 84-question study used all 96 eligible GPQA Extended questions outside Main. Repeating a question with new seeds or reordered choices still measures the same group.

The proposed replication pool uses [MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0) by Edinburgh DAWG, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [selection script](../research/screen/fresh_pool.py) pins revision `372ea425445d51e1ba1188c56e5e893f8138621f`, checks source digests and screens against all 546 archived GPQA stems. It excludes exact and near duplicates using normalized character five-grams with Jaccard similarity at least 0.70. It ranks eligible groups by hash and reserves 10 college mathematics and 10 college physics questions for validation, then a different 10 + 10 for repetition. The script needs the private GPQA archive and pyarrow 25.0.1. Use `python3 -B research/screen/fresh_pool.py --sources DIR` with the pinned files or explicitly opt in to downloading them with `--fetch`. Only identities, digests and selection metadata are reserved.

**Audit before scoring.** Check paraphrases, donor and training overlap, prior use and data permissions. Assign aliases the same canonical group. Record the full exposure ledger and have an independent reviewer attest to the freeze before observing results. Hash matching cannot establish this chronology, equivalent difficulty or freedom from pretraining exposure. A successful replication on these questions would support multiple-choice transfer under this protocol.

### Reproduce a decision

[Confirmation](http://127.0.0.1:5173/#home/decisions/confirmation/en) can read two files locally in a browser. On the development Mac, **Read from Mac** recomputes from `.bench-cache/confirmation-review-v3/plan.json` and `trials.json` using an owner-only directory and files. Only the aggregate report reaches the browser by this route. Keep raw measurements private. The [CLI](../scripts/confirm.mjs) uses the same [scorer](../research/screen/confirmation.js).

```sh
node scripts/confirm.mjs freeze "$private/plan.json"
node scripts/confirm.mjs score "$private/plan.json" "$private/trials.json"
```

- **Plan v3.** Bind the registry, exposure ledger, all related claims, implementation, environment, prediction, falsifier and distinct protocols for 1,024 and 4,096 tokens. Use at least 20 new groups in each phase. Reuse questions across budgets within a phase. Validation and repeat must be disjoint. With one candidate, Original and a control this costs at least 240 generations before reuse.
- **Evidence.** Supply the exact seal, attestation and separate native receipts. Each row has a group ID, reference, control and candidate with strict outcome, reasoning and emitted tokens, active milliseconds, early-exit and loop indicators. Include probes, tools, reads, verification and rollback. Charge setup over 1,000 requests. [Synthetic fixtures](../research/screen/confirmation.test.js) illustrate both files. Missing cells remain unknown.
- **Decision.** Use one paired sign per question per comparison. For quality, count explicit fixes against lost correct answers. For latency, count faster against slower trials. Take the largest one-sided p value across both controls, budgets and phases. Apply [Holm correction](https://stat.ethz.ch/R-manual/R-devel/library/stats/help/p.adjust.html) at 0.05 across the entire frozen family, up to 300 claims. Unmeasured claims stay in the denominator. Never reset by page or selective batch. A claim added after the freeze needs a separate preregistration, fresh evidence and a declared error budget. The workload estimator reports a best-case minimum number of wins. It does not estimate power.

| Primary claim | Additional requirement against Original |
| --- | --- |
| Quality | At least two explicit corrections and at most 10% additional time. |
| Speed | Save at least 10% active time and 15% each of reasoning and emitted tokens. Save time on retained correct answers too. |
| Exact decoding | Save at least 10% active time with identical complete token hashes, stopping, outcomes, choices and counts. |

Reject regressions, loops and premature wrong exits. Check benefit over the matched control and sensitivity to dropping the strongest group. Isolate a control tie or a multiple-choice-only method. Keep incomplete, highly concentrated or statistically uncertain evidence inconclusive. A review decision only lists eligible targets.

## Final comparison

Measure Original on separate budget tasks first. Reserve other tasks for evaluation. Freeze the smallest viable budget for each suite, hardware profile, context, tools, watchdogs, scoring and candidate list. Approve one paired comparison per target only after replication, compatibility review and a successful environment check. Report strict grades and total costs, including failed attempts. A single Coq task cannot establish a full Terminal-Bench score. See [current 128K checks](grouped-gpqa.md#3-review-before-transfer) and the [archived evening plan](evening.md).
