# Archived evening plan · 20:00–08:00 Europe/Rome

[Current workflow](grouped-gpqa.md) · Short, selected Long and the 128K task pilot. The sequence below belongs to the earlier pilot. Follow the current workflow for new runs.

[Italiano](it/serata.md) · [Home](http://127.0.0.1:5173/#home/live/en) · [Decision rules](decisions.md) · [Operator setup](benchmarks.md)

**Two manual releases, one worker at a time.** Start by measuring Original on Coq. After that session exits and releases the lock, review the GPQA release separately. Short and Long run in sequence under one GPQA approval. Home displays the plan and can request a pause during a live session. It schedules nothing.

| Study | Trials | Generated tokens per trial | Estimated elapsed time |
| --- | ---: | ---: | ---: |
| [Coq · Original](http://127.0.0.1:5173/#home/ud-tasks-128/en) | 1 | 131,072 across turns | 8,550 s |
| [GPQA Short](http://127.0.0.1:5173/#home/ud-future-short/en) | 77 | 1,024 | 3,678 s |
| [GPQA Long](http://127.0.0.1:5173/#home/ud-future-long/en) | 140 | 4,096 | 9,495 s |

This [planning example](../src/home/eveningPlan.js) totals **6 h 02 min**. Starting at 20:00 gives roughly 02:02 before preflight, reviews, interruptions and new overhead. Coq extrapolates from an exhausted 64K pilot including tools and grading. GPQA prices each trial at the observed time of its parent on that question. Use current local readings when available. Missing timings stay unknown.

## Release checks

1. Confirm AC, at least 70% charge, at least 12 GiB free disk, readable memory pressure below critical and an available shared lock. Set the deadline to the Unix timestamp **in seconds** for the intended 08:00 in Rome. Check the calendar date and UTC offset. Reassess the remaining window before each release.
2. **[Coq v8](../benchmark/ud_budget.py)** requires the v6 pilot paused or complete without holds, its handoff finished and its Original Coq receipt showing zero reward at 65,536 tokens. Inspect with `--deadline` and the chosen timestamp. Only after explicit approval, supply the returned receipt's `digest` via `--approve` with that same deadline. The supervisor rechecks the binding under lock and checks guest isolation and context before grading. The task watchdog is 30,500 s. The supervisor requests a pause 20 s before the deadline.
3. **[GPQA v7](../benchmark/ud_future.py)** has its own [offline checks](future-gpqa.md). Verify the release, historical evidence, initial rows and restored projection. With separate operator approval, supply its returned `approval` via `--approve` and a future `--deadline`. The time limits are 600 s per Short trial and 1,800 s per Long trial. The supervisor checks the deadline while running. Allow for worker shutdown.

## Interruptions and evidence

Off AC or at 10% charge or below, active work stops. A worker waiting for power before a trial can poll automatically. A power interruption during GPQA generation or a Coq context check can end that session. Check the process and a fresh session update before considering a retry. Never clear a lock manually.

For a pause, storage or pressure stop, review the cause first. For a watchdog, loop, prefix mismatch or infrastructure failure, investigate before any new release. Preserve private `live.json`, protocol, preflight or approval records, interruption logs and sealed results. Match session, job and protocol. A pause earns no grade. A newly approved retry keeps verified rows and may restart an unfinished trial. A verifier retry must use the identical saved submission.

## Morning decision

- **Budget.** A verified Coq success makes 128K a candidate budget. If work stops at the cap, check actual tool progress, omitted context, repeated turns and the 8,192-token turn limit before considering 256K in a new plan. DeepSWE 128K projects to 14,822 s against 13,000 s allowed. Review throughput and the time limit first. [NL2Repo](benchmarks.md#recover-a-scheduled-task-pilot) stays with the separate pilot.
- **Screening.** Inspect all 217 [P112 comparisons](future-gpqa.md). Separate readable format, explicit corrections, recoveries, losses, wrong, invalid and unfinished answers. Compare H39 and H39.1 with their respective parents, mask controls and Original. Only complete panels inform the [decision](http://127.0.0.1:5173/#home/decisions/gpqa/en). New ideas enter a later revision.
- **Transfer.** Require independent validation, a disjoint repeat and manual review of open-ended compatibility. Start each suite with a separate Original budget study on independent tasks. Reserve unseen evaluation tasks, freeze the budget, tools, grading and candidate list, then authorize a paired comparison per suite. Report active and elapsed time separately, including tool and verification costs. One local pilot cannot establish a suite score.
