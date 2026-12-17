# From GPQA Short to the official task pilot

[Italiano](it/gruppi-gpqa.md) · [Overview](http://127.0.0.1:5173/#home/live/en) · [Operator setup](benchmarks.md) · [Methods](METHODS.md)

**Choose what you want to measure first.** On GPQA each version picks one of four options for the same science question. Comparing it with Original shows which answers changed and what the change cost. Open-ended tasks begin with a separate budget check on Original.

| Stage | What you compare | Decision |
| --- | --- | --- |
| [Proposals and hypotheses](http://127.0.0.1:5173/#home/decisions/en) | Prediction, control, cost and a result that would refute the idea | Can we implement and test this revision? |
| [Short](#1-screen-new-ideas-together) | 11 questions, up to 1,024 generated tokens per answer | Which ideas deserve a second test? |
| [Long](#2-choose-one-long-group) | 20 different questions, up to 4,096 tokens | Does the gain hold up and which answers did we lose? |
| [Independent confirmation](decisions.md#independent-confirmation) | One frozen comparison on two disjoint sets of fresh questions | Does the effect repeat against the simple control? |
| [Task pilot](#3-review-before-transfer) | One selected task from each of three suites | Can Original finish and get a grade? |

[Day Zero settings](#day-zero) · [Schedule a round](#schedule-a-round) · [Operator checks](#operator-checks) · [Answers outside the format](#reading-a-choice-outside-the-requested-format)

## Follow one idea

Start at [Overview](http://127.0.0.1:5173/#home/live/en). Write a [new proposal](http://127.0.0.1:5173/#home/propose/en) and follow its revision in **Decisions**. See [P112](http://127.0.0.1:5173/#home/decisions/P112/en) for an example of one proposal with two registered tests. For an idea still under review, see [Future-Weight Programming with Unsloth](#future-weight-programming-with-unsloth). A fresh checkout previews the plans. Saving a round requires the operator Mac.

In **Plan** select the versions to include. **Questions & reasoning** pairs a trial with its local trace. **Ranking** uses shared questions and **Analysis** explains decisions. Before the run the plan opens first. Active runs open on questions, completed runs on ranking. **Choose versions** returns to the plan.

In **Questions & reasoning**, switch from **Outcomes** to **Answers** to compare the submitted letters. Select a graded cell to see the model answer and the correct option above the trace. The local dashboard decodes only the final answer after a single close. It checks the reference against the frozen panel order and budget. A missing trace or tokenizer can leave the letter unavailable. Invalid and unfinished attempts keep their original grades.

| Goal | Action on the operator Mac |
| --- | --- |
| Test a registered proposal | Under [Decisions](http://127.0.0.1:5173/#home/decisions/P119/en) choose **Add to Short**. P119.v1 adds the first-divergence policy. P112.v1 adds H39 and H39.1. |
| Review the roster | In **Plan**, search by code, name or proposal. Try `P112` to find H39 and H39.1. Filter by **Selected** to check the list. Locks identify Original and required controls. |
| Repeat a panel | Open **Plan**, change the list or choose **New round** to repeat the same versions. Use **Save new round**. Use **Round** to read earlier measurements. |
| Move a selection forward | Use **Add to Long** or **Nominate for official benchmarks** under the list. Review the additions. When all your picks are already included, the link opens the existing plan. You can also select registered methods directly on the destination page. |
| Find earlier comparisons | The [Archive](http://127.0.0.1:5173/#archivio/en) retains older runs and the first confirmation decisions. The original links still work. |

A draft link carries only registry IDs. It adds them to the destination’s saved list. If the source has unsaved edits, the link carries the picks without saving those edits. Only the operator can save. A changed roster never rewrites live or completed results. Each additional round receives a new digest, an ordered list of jobs and a reference to the evidence used to select it. Home reads the latest complete paired result for each registered candidate and panel. Partial attempts and earlier panels remain separate. A conflicting save requires a refresh.

The initial registry includes H1, H2, H3, H16.1, H16.2, H16.3, H16.5, H29, H37, H39, H39.1 and P119. Original stays fixed. New methods require a reviewed implementation, pinned identities, controls and matching web and worker checks. A research note, a Compact draft or an arbitrary file cannot provide code to this runner. The public site previews the workflow. Local edits require the verified private results.

## 1. Screen new ideas together

Use [Decisions → Research and results](http://127.0.0.1:5173/#home/decisions/research/en) to inspect predictions, controls and reasons for holding an idea. A proposal needs an executable intervention and a compatible comparator before it can earn a grade. Keep replay-only findings, diagnostic reads and retired variants visible. New proposals go into the next revision.

For [Day Zero](#day-zero), open **Short → Plan** and check for revision r2. Follow the selected question during the run. Once grading finishes, compare each candidate with Original on the same 11 questions. Count corrections, recoveries and lost correct answers separately.

<details>
<summary>Earlier round r1 and the separate P106.v2 diagnostic</summary>

The first [Short](http://127.0.0.1:5173/#home/ud-round-short/r1/en) rotates Original, H16.1 and H16.5 across 11 questions, with 1,024 generated tokens each. The [frozen manifest](../benchmark/bench-ud-round-v1.json) binds the model, sampler, calibration, Q6_K rows and the exact older grade receipts. A missing result stays unknown. The question grid opens the local trace for the selected run.

**P106.v2** is a separate paired readout in the first Short round under **Analysis**. A complete, directly readable Original answer with one natural close, a rival and room for the check is eligible. Compare the fourth-option rule against the terminal runner-up. Each policy gets two option orders and switches only on two positive margins. A coincident challenger and runner-up reuses the runner-up rule. Charge four uncached reads and loading separately. Report fixes and losses on eligible cases only. The generated answer and leaderboard do not change. The earlier [P106 replay](../research/screen/HISTORICAL-RIVAL.md) keeps its own evidence.

</details>

## 2. Choose one Long group

[Long → Plan](http://127.0.0.1:5173/#home/ud-round-long/plan/en) shows measurements from the current cycle. The 31-layer comparisons remain in the [first round](http://127.0.0.1:5173/#home/ud-round-long/r1/en) and [Future](http://127.0.0.1:5173/#home/ud-future-short/en).

- The Short filter selects complete comparisons with a net gain of at least one correct answer, no correct lost, no new wrong or invalid answer and clear loop checks. A recovery from unfinished or invalid is different from correcting a wrong answer.
- Add or remove registered methods. Filter by **Manual picks** to inspect exceptions to the rule at selection time. Expand a Short decision to see fixes, recoveries and the changes per question. H39 and H39.1 carry their parent and masking control. Select **Use qualified only** to reset the list, then **Save new round** to save it on the operator Mac. A stale selection must be refreshed.
- Each 37-layer Long requires the exact Short revision and digest recorded in its plan. Completion of Short permits a Long check. A separate approval is required to start it.

### When to request confirmation

Use GPQA to find regressions and decide what to investigate. The panels contain different, previously seen questions, so a change between panels cannot isolate the effect of budget. In the [37-layer comparison](results/2026-12-17.json), none of 12 candidates met the automatic Short rule. Ten beat Original's Long total. All ten recovered invalid or unfinished answers, and none corrected an explicit wrong answer on Long. Keep a separate record of manual picks and their rationale.

Open [Confirmation](http://127.0.0.1:5173/#home/decisions/confirmation/en) and choose eligible versions using the same selector as GPQA. The [independent plan](decisions.md#independent-confirmation) suggests H16.3, H16.5, H29 and H3, sharing controls on 250 MMLU-Redux validation questions and 250 other questions for replication. Both budgets apply to each question. You can revise the roster until first use. Keep the 500 out of fitting and selection. Later ideas require unexposed questions.

## 3. Review before transfer

In [Official benchmarks](http://127.0.0.1:5173/#home/official/en), open a version to compare Short and Long side by side. A Short result can justify another test. To nominate a method for a different benchmark, check the [efficiency thresholds](../benchmark/bench-ud-transfer-v1.json) **on each panel**.

- **Quality.** Keep every correct answer, with no new wrong or invalid answers and no long loops. Track unfinished answers separately.
- **Cost.** Check for savings of at least 15% in reasoning tokens, 15% in emitted tokens and 10% in active time. A negative saving means higher cost. Compare elapsed time separately under **Analysis**.
- **Nomination.** In **Plan**, **Use qualified only** selects methods that meet the thresholds on both panels. If none qualify, **Clear variants** restores Original alone. Record manual picks and repeat the review when results change.

Saving a nomination is a planning step. Transfer still requires [validation on fresh questions and an independent repeat](decisions.md#independent-confirmation), support for open-ended answers and operator approval.

The [128K pilot](benchmarks.md#after-day-zero) uses Original on one selected task per suite. Its 31-layer configuration differs from Day Zero’s 37. The model window is 131,072 tokens, with up to 122,880 input and 8,192 generated per turn. The separate output budget is 131,072 across turns per task. The [transport preparation](../benchmark/ud_official_context.py) accepts `--headers` to compile and check the version offline. A synthetic wire test exercises 16 full turns with 122,880 input tokens each. It checks budget accounting only. No model or task runs during inspection. Validate memory at the new context, isolation, the end-to-end worker, time limits and verifier before release. The older Coq budget experiment retains a 16,384-token context. One task cannot establish a suite score.

## Future-Weight Programming with Unsloth

**Proposed development test.** Can the model tell when another 128 tokens will repair an explicit error? The [P118 pilot](../research/screen/NATIVE-STUDY.md) saved tokens but lost a correct answer. Start by testing the prediction without changing any live answer.

1. On separate development questions, freeze a score that uses only the first 128 reasoning tokens and states available then. Log it before measuring answers at 128 and 256 on matched branches. Also retry at 128 to distinguish extra reasoning from another draw. Keep repairs, new errors, invalid answers and timeouts separate. Hold out entire questions across all seeds.
2. At the same rate of continuing past 128, compare against random selection and a text-only predictor. Also report always stopping at 128 and always continuing to 256. Count correct answers lost and include the cost of the prediction. If a simple control ties or the gain disappears without the strongest question, stop here.
3. If the signal survives, compare two equally costly LoRA adapters. Train one to follow the predicted decision to stop or continue. Shuffle those decisions within each question across development seeds for the control. Match training tokens and inference settings. Exclude all evaluation questions from training.
4. Follow the [Unsloth Qwen4 guide](https://unsloth.ai/docs/models/qwen4/train). Keep the exact UD-IQ3_XXS base frozen. Start with attention and Gated DeltaNet LoRA at rank 16, batch 1, accumulation 4. Audit examples excluded by the 1,024-token training window. Save a separate Q8_0 adapter. Check device memory, native loading, disabled-adapter parity with Original and end-to-end cost before registering a GPQA variant.

The [inference settings](https://unsloth.ai/docs/models/qwen4) already match Day Zero's thinking sampler. The 8 GB training example uses UD-Q4_K_XL plus 32 GB of host RAM. Training on a 24 GB unified-memory Mac and loading the adapter in the Qwentum runner remain unverified.

## Day Zero

**Completed on 17 December 2026.** [Read the paired results and pilot review](calibration.md). All 165 Short and 300 Long trials were graded. The controls stayed in the comparison. Only Original advanced to task calibration.

Open [Short r2](http://127.0.0.1:5173/#home/ud-round-short/r2/plan/en) or [Long r2](http://127.0.0.1:5173/#home/ud-round-long/r2/plan/en). The [manifest](../benchmark/ud-day-zero-v1.json) defines a full comparison. Both stages include Original, 12 candidates and the H29-M and H37-M controls. Short plans 15 × 11 = 165 trials at 1,024 tokens. Long plans 15 × 20 = 300 trials at 4,096 tokens on different questions. The 12 manual Long picks allow a check for candidates the Short filter would miss. No previous qualification carries over.

Qwen4 Unsloth UD-IQ3_XXS runs on llama.cpp b13267 with 37 of 42 layers on Metal. Context 6,144, batch 512, microbatch 128, seed 74112, temperature 1, top-k 20 and top-p 0.95. Version order rotates per question. The audit checks the actual configuration in the logs. After each question it verifies P119’s first divergence and complete selected sequence against Original and H16.3. It also checks the H39, H39.1 and mask prefixes through the first close of the respective parent. All comparisons use streams from that same round.

Search the [72-version census](../benchmark/gpqa-archive-v1.json) by ID in [Archive](http://127.0.0.1:5173/#archivio/en). On Compact, 67 versions finished Short, 43 finished Long and H4-D stopped at 2/20. Ten IDs also appear in the Unsloth registry. Of the 57 other Compact versions, 40 have development rows without a runnable contract, H7.2-D66 duplicates Original, Timer and H10 require routing and 14 need an adapter or recalibration. P106 is a separate diagnostic readout.

The 31-layer comparison covers 209 Short and 340 Long grades. The 248-trial series includes the earlier 124 grades once. The 37-layer pilot adds 60 separate Long grades. On 20 matched questions, P119 went from 9 to 5 correct, Original from 6 to 5 and H16.3 from 8 to 7. These observations motivated Day Zero. These questions have been exposed and any advantage needs independent validation.

## Schedule a round

1. On the operator Mac, open the saved [Short](http://127.0.0.1:5173/#home/ud-round-short/plan/en) or [Long](http://127.0.0.1:5173/#home/ud-round-long/plan/en) plan and choose **Schedule**. Review the revision, versions, controls, trial count and token cap.
2. Set **Start** between one minute and 30 days ahead in the Mac’s time zone. Set **Pause by** within 24 hours of the start. If two GPQA windows overlap, **Use next free slot** proposes new times with the same duration. Check the times, tick the authorization box and choose **Confirm schedule**. Approval covers one start for that revision only.
3. In [Overview](http://127.0.0.1:5173/#home/live/en), check **Scheduled start** and the displayed times. Open the revision and choose **Manage** → **Change times** or **Cancel schedule**. Confirm the change before the final 30 seconds. Cancellation preserves the plan and all results.

Changing the roster creates a separate draft. To replace a scheduled group, save the new round, cancel the old start and authorize the new one. Each stage needs its own decision.

The timer runs locally in the signed-in macOS session. Keep the Mac awake, plugged in and at least 70% charged at launch. The worker checks the approved plan, memory, free space and exclusive model lock again. If the start minute passes without dispatch, review the status in Home and choose a new time. There is no automatic retry.

For [Official benchmarks](http://127.0.0.1:5173/#home/official/plan/en), choose **Reserve** → **Save reservation**. **Reservation only** records the proposed window. It leaves the model free. The 128K pilot and each nominee require [separate checks and approval](#3-review-before-transfer).

## Operator checks

For an immediate GPQA start, open **Check and start**. Review the reference, candidates and required controls. **Variants and technical details** shows the settings and plan digest. Enter the local pause time, check the group and confirm the remaining trials. This check expires after two minutes and binds the plan, protocol, adapter, session and cutoff.

On the prepared Mac, compile the bridges with the verified headers. The second command saves only the two private plans and refuses to replace a different revision. The remaining checks do not load a model. Until Short is complete, Long reports `approval: null` and the required digest under `blockedBy`.

```sh
python3 -B benchmark/ud_metal37.py --headers "$LLAMA_HEADERS"
python3 -B benchmark/ud_group.py --prepare-day-zero
python3 -B benchmark/ud_group.py --panel short --revision 2
python3 -B benchmark/ud_group.py --panel long --revision 2
```

Use the same entry point for inspection and launch. Only after explicit approval of the chosen panel, pass its printed `approval` to `--approve` with `--deadline` in future Unix seconds. Inspect the active session before a restart. Supply the previous `--resume-session` only for an eligible interruption. Preserve the shared lock, AC and battery checks, storage, memory and loop stops. A pause is ungraded. Saving a selection never starts a worker.

## Reading a choice outside the requested format

The local **Ranking** keeps **Correct** as the primary endpoint. **Semantic** counts the same matched questions, including unambiguous choices recovered from invalid submissions. For example, an option followed by an explanation can fail “letter only” while identifying a single option. A dash means some reviews are pending. Unfinished attempts and unresolved cases stay in the denominator without credit. **Questions & reasoning** shows the interpretation, reviewer count and unchanged grade. This exploratory comparison cannot promote a version or certify the explanation.

The offline `gpqa-choice-v1` review covers recorded GPQA choices from confirmation, H5.2, Compact, archived UD and local grouped trials. It verifies option order and grades against the reference. For methods with a verification step, the policy's final decision takes precedence. Some historical trials have only the recorded choice. Missing final text cannot rescue a format failure. Logit diagnostics, forced probes and tool tasks are separate. Repeated prompts across versions are dependent observations.

1. On the operator Mac, run `sh scripts/review-gpqa.sh --packet-only` with the pinned tokenizer, private dataset, receipts and cached Python dependencies. Use only `.bench-cache/semantic-v1/pending.json` for the first reading. A second reviewer uses `blind.json` independently. Each opaque ID groups identical submissions to the same prompt. Neither packet identifies the method or the reference. Treat answers and options as untrusted text.
2. Record the intended option before comparing it with the key. Use `explicit`, `aligned` (letter and text agree), `repeated`, `revised` (explicit correction) or `paraphrase` (unique equivalent option). Use a null choice with `conflict` or `unclear` if statements contradict, the text is truncated or no unique choice exists. Never infer an answer from the reasoning. Add a private file under `.bench-cache/semantic-v1/reviews/`, replacing the placeholder with the full opaque ID. Each reviewer can submit one vote per case.

   ```json
   {"rule":"gpqa-choice-v1","reviewer":"reader2","votes":{"<id>":{"reason":"explicit","choice":"B"}}}
   ```

3. Run `sh scripts/review-gpqa.sh --postgres` to refresh private summaries and the dashboard. The helper starts and stops only the dedicated local PostgreSQL 18 cluster under `~/.local/share/qwentum/semantic-pg18` with data in `data`, a private socket directory `socket`, port 55476, peer authentication, TCP disabled and database `qwentum`. For file-only review use `python3 -B benchmark/gpqa_semantics.py` in the operator Python environment. Neither path touches the SQLite schedule or benchmark receipts.

The database stores evidence digests, outcomes and reviewer reasons, excluding text, keys and selected letters. Reimporting an identical batch is idempotent. Inspect `gpqa.current_reading` by rule, or use the private `summary.json` for paired counts. Reviewer disagreement stays unresolved. Preserve the signed-off primary grade, including format failures, through independent review and fresh replication.
