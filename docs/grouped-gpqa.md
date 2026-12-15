# From GPQA Short to the official task pilot

[Italiano](it/gruppi-gpqa.md) · [Overview](http://127.0.0.1:5173/#home/live/en) · [Operator setup](benchmarks.md) · [Methods](METHODS.md)

## One workspace for all three stages

Start at [Overview](http://127.0.0.1:5173/#home/live/en). A fresh checkout previews Short, Long and the official task plan. For an example with recorded answers, open [H16.1 on E30](http://127.0.0.1:5173/#home/short/E30/H16.1/en) from the Compact archive. The steps below require the operator Mac.

In **Plan** select the versions to include. **Questions & reasoning** pairs a trial with its local trace. **Ranking** uses shared questions and **Analysis** explains decisions. Before the run the plan opens first. Active runs open on questions, completed runs on ranking. **Choose versions** returns to the plan.

| Goal | Action on the operator Mac |
| --- | --- |
| Test a registered proposal | Under [Decisions](http://127.0.0.1:5173/#home/decisions/P119/en) choose **Add to Short**. P119.v1 adds the first-divergence policy. P112.v1 adds H39 and H39.1. |
| Review the roster | In **Plan**, search by code, name or proposal. Try `P112` to find H39 and H39.1. Filter by **Selected** to check the list. Locks identify Original and required controls. |
| Repeat a panel | Open **Plan**, change the list or choose **New round** to repeat the same versions. Use **Save new round**. Use **Round** to read earlier measurements. |
| Move a selection forward | Use **Add to Long** or **Nominate for official benchmarks** under the list. Review the additions. When all your picks are already included, the link opens the existing plan. You can also select registered methods directly on the destination page. |
| Find earlier comparisons | The [Archive](http://127.0.0.1:5173/#archivio/en) retains older runs and the first confirmation decisions. The original links still work. |

A draft link carries only registry IDs. It adds them to the destination’s saved list. If the source has unsaved edits, the link carries the picks without saving those edits. Only the operator can save. A changed roster never rewrites live or completed results. Each additional round receives a new digest, an ordered list of jobs and a reference to the evidence used to select it. Home reads the latest complete paired result for each registered candidate and panel. Partial attempts and earlier panels remain separate. A conflicting save requires a refresh.

The initial registry includes H1, H2, H3, H16.1, H16.2, H16.3, H16.5, H29, H37, H39, H39.1 and P119. Original stays fixed. New methods require a reviewed implementation, pinned identities, controls and matching web and worker checks. A research note, a Compact draft or an arbitrary file cannot provide code to this runner. The public site previews the workflow. Local edits require the verified private results.

## Schedule a round

1. On the operator Mac, open the saved [Short](http://127.0.0.1:5173/#home/ud-round-short/plan/en) or [Long](http://127.0.0.1:5173/#home/ud-round-long/plan/en) plan and choose **Schedule**. Review the revision, versions, controls, trial count and token cap.
2. Set **Start** between one minute and 30 days ahead in the Mac’s time zone. Set **Pause by** within 24 hours of the start. If two GPQA windows overlap, **Use next free slot** proposes new times with the same duration. Check the times, tick the authorization box and choose **Confirm schedule**. Approval covers one start for that revision only.
3. In [Overview](http://127.0.0.1:5173/#home/live/en), check **Scheduled start** and the displayed times. Open the revision and choose **Manage** → **Change times** or **Cancel schedule**. Confirm the change before the final 30 seconds. Cancellation preserves the plan and all results.

Changing the roster creates a separate draft. To replace a scheduled group, save the new round, cancel the old start and authorize the new one. Each stage needs its own decision.

The timer runs locally in the signed-in macOS session. Keep the Mac awake, plugged in and at least 70% charged at launch. The worker checks the approved plan, memory, free space and exclusive model lock again. If the start minute passes without dispatch, review the status in Home and choose a new time. There is no automatic retry.

For [Official benchmarks](http://127.0.0.1:5173/#home/official/plan/en), choose **Reserve** → **Save reservation**. **Reservation only** records the proposed window. It leaves the model free. The 128K pilot and each nominee require [separate checks and approval](#3-review-before-transfer).

## 1. Screen new ideas together

Use [Decisions → Research and results](http://127.0.0.1:5173/#home/decisions/research/en) to inspect predictions, controls and reasons for holding an idea. A proposal needs an executable intervention and a compatible comparator before it can earn a grade. Keep replay-only findings, diagnostic reads and retired variants visible. New proposals go into the next revision.

The first [Short](http://127.0.0.1:5173/#home/ud-round-short/r1/en) rotates Original, H16.1 and H16.5 across 11 questions, with 1,024 generated tokens each. The [frozen manifest](../benchmark/bench-ud-round-v1.json) binds the model, sampler, calibration, Q6_K rows and the exact older grade receipts. A missing result stays unknown. The question grid opens the local trace for the selected run.

**P106.v2** is a separate paired readout in the first Short round under **Analysis**. A complete, directly readable Original answer with one natural close, a rival and room for the check is eligible. Compare the fourth-option rule against the terminal runner-up. Each policy gets two option orders and switches only on two positive margins. A coincident challenger and runner-up reuses the runner-up rule. Charge four uncached reads and loading separately. Report fixes and losses on eligible cases only. The generated answer and leaderboard do not change. The earlier [P106 replay](../research/screen/HISTORICAL-RIVAL.md) keeps its own evidence.

## 2. Choose one Long group

[Long → Plan](http://127.0.0.1:5173/#home/ud-round-long/plan/en) pairs each method with its own Original, including [the prior campaign](http://127.0.0.1:5173/#home/ud-all/en) and [Future with P119](http://127.0.0.1:5173/#home/ud-future-short/en). Reused scores count once. The historical Long column never fills a new Long cell. Historical duration sums only selected arms with a complete prior panel. The page lists any missing timings separately.

- Default to complete Short comparisons with a net gain of at least one correct answer, no correct lost, no new wrong or invalid answer and clear loop checks. A recovery from unfinished or invalid is different from correcting a wrong answer.
- Add or remove registered methods. Filter by **Manual picks** to inspect exceptions to the rule at selection time. Expand a Short decision to see fixes, recoveries and the changes per question. H39 and H39.1 carry their parent and masking control. Use **Use qualified only** to reset to the rule and **Save selection** to persist on the operator Mac. A stale selection must be refreshed.
- [Long](http://127.0.0.1:5173/#home/ud-round-long/en) uses 20 different questions at 4,096 tokens per version. The first Short must finish before Long can start. Later Short rounds can provide new evidence without replacing that receipt. The worker revalidates the old panels and new receipts, then freezes a new group at launch. Approval covers exactly that digest. The earlier P112 and P119 schedules remain separate.

### Operator checks

For an immediate GPQA start, open **Check and start**. Review the reference, candidates and required controls. **Variants and technical details** shows the settings and plan digest. Enter the local pause time, check the group and confirm the remaining trials. This check expires after two minutes and binds the plan, protocol, adapter, session and cutoff.

Use the prepared Python environment on the operator Mac. The commands below inspect the plans without starting inference. Long inspection requires a completed Short. If missing, build the private readout once with the pinned header directory via `--headers`.

```sh
python3 -B benchmark/ud_round.py --panel short
python3 -B benchmark/ud_group.py --panel long --revision 1
python3 -B benchmark/ud_official_context.py
```

For a saved second Short round, inspect with `python3 -B benchmark/ud_group.py --panel short --revision 2`. Use the same entry point for inspection and launch. Only after explicit approval of the chosen panel, pass its printed `approval` to `--approve` with `--deadline` in future Unix seconds. Inspect the active session before a restart. Supply the previous `--resume-session` only for an eligible interruption. Preserve the shared lock, AC and battery checks, storage, memory and loop stops. A pause is ungraded. Saving a selection never starts a worker.

## 3. Review before transfer

Use [Official benchmarks](http://127.0.0.1:5173/#home/official/en) to inspect both panels. The [review thresholds](../benchmark/bench-ud-transfer-v1.json) require retaining correct answers, no new wrong answers or invalids, no long loops, and savings of at least 15% in reasoning, 15% in emitted tokens and 10% in active time per panel. Open a version to inspect both panels side by side. Passing Short for Long and meeting the efficiency targets for transfer are separate decisions. A negative saving means higher cost. Track unfinished answers and elapsed time separately. Use **Plan** to save nominations on this Mac, including manual picks. When at least one method meets both sets of thresholds, **Use qualified only** selects those methods. Otherwise **Clear variants** restores Original alone. **Analysis** shows the matched costs. These packets are planning only. A changed result requires a new review. A manual addition cannot waive validation or authorize a worker. These are exposed questions. Require disjoint validation, an independent repeat, an open-answer adapter and operator approval before transferring a method.

The [new profile](../benchmark/ud-official-128-v1.json) starts with Original on one selected task per suite. The model window is 131,072 tokens, with up to 122,880 input and 8,192 generated per turn. The separate output budget is 131,072 across turns per task. The [transport preparation](../benchmark/ud_official_context.py) accepts `--headers` to compile and check the version offline. A synthetic wire test exercises 16 full turns with 122,880 input tokens each. It checks budget accounting only. No model or task runs during inspection. Validate memory at the new context, isolation, the end-to-end worker, time limits and verifier before release. The older Coq budget experiment retains a 16,384-token context. One task cannot establish a suite score.
