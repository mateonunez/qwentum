# Running a comparison in Home

[Italiano](it/benchmark.md) · [Home](http://127.0.0.1:5173/#home/live/en) · [Current grouped runs](grouped-gpqa.md) · [Earlier contracts v2–v8](../benchmark/CONTRACTS.md)

Use this reference to check a model, a budget or a saved run. To walk through the results first, use the [visual guide](walkthrough.md). A fresh checkout can display the plans. Generating new answers requires the matching model, task files and operator approval.

[Choose a budget](#budget-for-original) · [Check Original](#check-original-first) · [Inspect GPQA](#gpqa-on-unsloth) · [Read a score](#interpret-the-results) · [Monitor a run](#monitor-a-run)

## Find a run

Use [Overview](http://127.0.0.1:5173/#home/live/en) to [manage scheduled starts](grouped-gpqa.md#schedule-a-round). Open [Decisions](decisions.md) to review the research, reasons for a hold and requirements for a fresh comparison.

| Where to go | What to check |
| --- | --- |
| [GPQA Short](http://127.0.0.1:5173/#home/ud-round-short/plan/en) and [Long](http://127.0.0.1:5173/#home/ud-round-long/plan/en) | Check the saved round, its versions and controls. Each GPQA start needs its own approval. A changed roster goes into a separate round once a start has been scheduled. |
| [Independent confirmation](http://127.0.0.1:5173/#home/decisions/confirmation/en) | Choose versions for the [500-question study](decisions.md#independent-confirmation). A GPQA selection leaves this roster unchanged. |
| [Official benchmarks](http://127.0.0.1:5173/#home/official/plan/en) | Review the proposed task pilot, nominate candidates or reserve a time. A reservation leaves the model free. |
| [Archive](http://127.0.0.1:5173/#archivio/en) | Revisit [Future](future-gpqa.md), earlier Unsloth panels and Compact Q8. Each run keeps its own denominator. |
| [Tools → Local plans](http://127.0.0.1:5173/#home/plans/en) | Edit separate drafts. The [formula workflow](gpqa-screening.md) uses Compact and its own registry. |

**Scheduled start** records one authorization. Look for an active session and fresh progress to confirm that generation began. **Ranking** uses shared graded questions. Open **Questions & reasoning** to inspect a selected answer and its private trace. A recorded grade can be available even when the private trace is missing.

## Budget for Original

The [128K plan](../benchmark/ud-official-128-v1.json) covers one Original task each for Terminal-Bench 4.1, DeepSWE 1.1 and NL2Repo. On 17 December only the first received a grade. [See the measured costs and next comparison](calibration.md).

| Profile | Context window | Input per turn | Output per turn | Generated across all turns per task |
| --- | ---: | ---: | ---: | ---: |
| First 128K pilot | 131,072 | 122,880 | 8,192 | 131,072 each |
| [Earlier task pilot](http://127.0.0.1:5173/#home/ud-tasks/en) | 16,384 | 6,144 | 8,192 | 65,536 / 65,536 / 131,072 in suite order |
| [Earlier Coq budget trial](../benchmark/bench-ud-budget-v1.json) | 16,384 | 6,144 | 8,192 | 131,072 for Coq only |

A larger context retains more history. A larger task budget permits more generated tokens over multiple turns. The **8,192** limit can still cut an action short. For a new attempt review the exact profile, memory, time and isolation checks and get approval. See [transfer review](grouped-gpqa.md#3-review-before-transfer). A successful pilot measures local feasibility on those tasks only.

### 4. Calibrate Original

Open [Official benchmarks → Plan](http://127.0.0.1:5173/#home/official/plan/en). **Earlier pilot** shows the [17 December observations](results/2026-12-17.json). Coq scored zero, DeepSWE paused without a grade and NL2Repo did not start. The [v2 preview](../benchmark/ud_calibration.py) keeps 31 Metal layers and a 131,072-token context. Its input limit differs from that pilot, so it needs a new control.

| Original only | Input per turn | Output per turn | Output per task |
| --- | ---: | ---: | ---: |
| control | 114,688 | 8,192 | 131,072 |
| longer-turn | 114,688 | 16,384 | 131,072 |
| larger-total · on hold | 114,688 | 16,384 | 262,144 |

Start with Coq. Compare the first two profiles on identical task inputs, sampler and seed sequence, with fresh workspaces. Record actions, cutoffs, lost history, verifier grades, wall time, pressure and swap. Keep 128K only after both matched trials have valid measurements and at least one receives full credit. Both must generate tokens and either submit or exhaust the output cap within the time limit. Only NL2Repo allows partial credit.

There is no matched v2 rate yet. Review 256K separately for each task only after the longer turn exhausts 128K without success. Require verifiable progress and enough time including tools and grading. At a steady rate, using the full 256K takes twice the wall time of a full 128K attempt. Local time limits are 30,500 s for Coq and 13,000 s for each coding task. A plausible estimate still needs a time review. Check the matching bridge, memory and isolation before seeking approval. The preview and reservations start no tasks.

### 5. Compare on fresh tasks

Check [independent confirmation](decisions.md#independent-confirmation) for each nominated revision against Original and its control, with validation and a disjoint repeat at both budgets. Keep controls separate from claims. Redux v2 covers multiple choice only. Open-ended use needs a separate compatibility review, including a dedicated adapter for P119, H39 and H39.1. A manual nomination grants no exemption.

All ten tasks in the [old reserve](../benchmark/bench-ud-transfer-v1.json) belong to the [Compact pilot](../benchmark/transfer-pilot-v1.json). Exclude the entire pilot, held IDs and calibration tasks regardless of grade. Count distinct IDs in the [public schedule](../benchmark/transfer-nights-v1.json) by stage. Skip exploratory blocks. **Zero tasks are certified for the final comparison.** The current worker admits none of the additional IDs.

| Outside the previous pilot, pending review | Screen | Replication | Total |
| --- | ---: | ---: | ---: |
| Terminal-Bench | 0 | 0 | 0 |
| DeepSWE | 6 | 22 | 28 |
| NL2Repo | 6 | 92 | 98 |

Terminal-Bench needs new tasks. Audit prior exposure and compatibility for each ID. Freeze each suite’s smallest verified budget, task IDs, hardware, context, tools, time limits, scoring and roster before paired evaluation. Get approval for each comparison. Report grade changes and all costs, including failed attempts. Leave ungraded trials visible.

### After Day Zero

**GPQA and the task pilot have different runtime settings.** [Day Zero](grouped-gpqa.md#day-zero) uses 37 of 42 layers on Metal with a 6,144-token context. The [128K pilot](../benchmark/ud_night128.py) checks for 31 of 42 layers and a 131,072-token context in the engine log. Compare timing within each configuration.

1. **Review the screen.** The [paired review](../benchmark/ud_night_review.py) checks both completed panels, then records gains, losses and the first token where each version diverged from Original. It checks P119 against a replay using H16.3. A candidate marked for independent validation still needs new data.
2. **Check the authorization.** A reservation in Home only saves times. A separately authorized one-time handoff is tied to a specific Long window, both panel digests, the approved software and an absolute deadline. It waits for Long to finish and requires exclusive model access. Only Original is eligible.
3. **Distinguish a memory check from a grade.** The first input tests whether the context fits. It earns no score. Count a task only after verification. A pause or failed check needs review before further work.

### Reading earlier budget estimates

**Budget** compares 64K, 128K and 256K cumulative generated tokens per task. **Inspect turns** shows tool calls and the available local trace.

A measured cell gives elapsed time and score. Only a graded Original attempt that exhausted its allowance supplies a rate. Divide the new cap by that end-to-end rate, including tools and grading, to estimate the time to use every token. A submission can arrive earlier. The local time limits are 30,500 seconds for Terminal-Bench and 13,000 for DeepSWE. An estimate above a limit needs a separate time review. A missing measurement stays unknown.

The [Coq 128K comparison](http://127.0.0.1:5173/#home/ud-tasks-128/en) is a [separate single-task plan](../benchmark/bench-ud-budget-v1.json) for Original. It starts fresh with the remaining budget visible in the prompt. The previous pilot keeps its own receipts and pause state. Review the [operator checks](../benchmark/CONTRACTS.md#original-budget-trial) before release. Consider 256K only if work is progressing and time allows. Look for the smallest cap with a verified success and repeat on other tasks before transferring GPQA candidates.

## Check Original first

For an initial Unsloth check, open [Original · 12 questions](http://127.0.0.1:5173/#home/baseline/en) or select **original-12**. Saved Compact plans keep their own history. The [local check](../benchmark/bench-baseline-plan.json) takes the first four math, logic and Python items in each category of the existing English bank, in a fixed order. The model sees only the prompt and shuffled choices. Each question starts a fresh process, with high reasoning effort, one turn, no tools, at most 1,024 generated tokens and a 600-second timeout including load. The total ceiling is 12,288 tokens.

A valid answer requires one reasoning close, one uppercase letter A–D and a natural stop. Report correct, wrong, invalid and budget-limited outcomes separately. Interrupted attempts stay out of the denominator until graded. **Longest loop** counts the longest span of reasoning tokens repeating an exact pattern of 1–16 tokens at least eight times. A span of zero rules out only this particular pattern. A missing measurement stays blank. Check time to first token, active time and total time before interpreting speed. This familiar small set can expose a broken setup. It cannot certify reasoning quality on difficult tasks.

On a prepared Apple Silicon operator Mac with the local benchmark lock, Clang and Python 3.12, run the following from the repository root. The first command downloads and verifies the [two Unsloth files](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/3260a77d6f04ad2a5b227b1915b6a1d148140fad/UD-IQ3_XXS), the compatible Qwen tokenizer and [llama.cpp b13267](https://github.com/ggml-org/llama.cpp/releases/tag/b13267). Reserve about 39 GiB including the 12 GiB free-space floor. The second command checks the installation without starting inference.

```sh
python3.12 -B benchmark/prepare_metal.py
uv run --offline --no-project --python 3.12 --with numpy==2.5.5 --with tokenizers==0.23.3 python -B benchmark/bench_runner.py --plan benchmark/bench-baseline-plan.json --check
```

**Check and start** requires a separate confirmation. The operator can review the first 12 outcomes before selecting **unsloth-01**, a separate Coq trial with a total budget of 65,536 tokens. Its context fits up to 6,144 input tokens and 8,192 new tokens per turn in a 16,384-token window. The [runtime settings](../benchmark/bench-ud-v1.json) follow the [Unsloth guide](https://unsloth.ai/docs/models/qwen4) for on-demand CPU access to the embedding table. Temperature is 1, top-k 20 and top-p 0.95. The seed starts at 74112 for each question and increases by one each turn. The switch changes weights, runtime and decoding together. Isolate each factor before attributing a change in repetition. New Q6_K edits require their own calibration and approval.

## GPQA on Unsloth

For new rounds use the [grouped GPQA guide](grouped-gpqa.md). The [initial Short manifest](../benchmark/bench-ud-round-v1.json) pins the inputs and supported versions. The [group runner](../benchmark/ud_group.py) checks each later saved revision against these identities. The earlier series below supplies historical evidence. Reusing an observation never adds a new trial to the count.

[Original](http://127.0.0.1:5173/#home/ud-gpqa/en) and [the paired comparison](http://127.0.0.1:5173/#home/ud-study/en) have separate receipts. The [Original plan, revision 2](../benchmark/bench-ud-gpqa-fit.json) places 31 layers on Metal, with a microbatch of 128 and a 6,144-token context. Its two panels use distinct questions from GPQA Extended. Short has 11 items capped at 1,024 generated tokens each. Long has 20 capped at 4,096. Use the same input, seed and strict grading for each version. Prior Compact measurements also changed the runtime and sampling policy. A difference across these runs cannot isolate the effect of quantization.

- **Check for loops.** In addition to the short pattern counter, the comparison checks for at least three exact copies spanning at least 128 reasoning tokens, including longer periods. A clean scan can still miss a model paraphrasing the same thought.
- **Compare answers.** The [first Q6_K comparison](../benchmark/bench-ud-series-v1.json) references the 31 verified Original results and schedules up to 93 new answers. H1 contrasts the closing and opening rows. H2 matches H1’s norm by scaling the original closing row. H3 blends the two decoded edits equally. A blank cell has no grade. Compare costs only on paired questions.
- **Read the development screen separately.** Six different development questions provide fixed prefixes. Support counts positions where the reasoning close survives the top-20 and top-p 0.95 filters. Early probability estimates the chance of a close within 80 positions along those fixed prefixes. The model could follow a different path in generation. A forced read, a duplicate row or an unavailable mechanism earns no GPQA score.
- **Check forced sampling.** The [r1 draw audit](../research/screen/UD-DRAW-AUDIT.md) identifies 35 supported fixed prefixes out of 36. Every forced branch restarts the same random stream. This limits conclusions about the calibration of H16.2, H16.3, H29 and H37. Keep their naturally generated GPQA outcomes separate.
- **Check expression separately.** After Original completes, `python3.12 -B benchmark/ud_choice.py` looks for an isolated leading answer on its own line after one natural reasoning close. Add `--paired` after the comparison starts. Optionally add `--dashboard DIGEST` using the development digest to save a private count-only snapshot under **Choice and format**. The reviewed counts can lag the live run. The diagnostic flags later explicit conflicting answers and leaves ambiguous cases unresolved. It never changes grades or selection. The rule was proposed after seeing invalid answers and needs independent replication.
- **Check the challenger before the verifier.** `python3.12 -B benchmark/ud_selectors.py --development DIGEST` replays the candidate-selection step of H33.1, H33.3, H33.4, H33-Top2 and H36 on six forced stops per development prompt. It reports how many incorrect choices had the correct challenger and how many correct ones faced a challenge. These observations share fixed prefixes and a fitted H36 threshold. No verified switch or saved time is inferred.
- **Leave out a development question.** `python3.12 -B benchmark/ud_folds.py --development DIGEST` refits each supported schedule on five prompts and measures the sixth. Concordance compares stopping probabilities at forced-correct and forced-wrong checkpoints within a prompt. A tie counts as half. Average only prompts with both outcomes. The diagnostic remains exploratory because the six questions have informed past designs.
- **Review transfer.** The [task plan](../benchmark/bench-ud-transfer-v1.json) requires both panels to be complete for each candidate, with no correct answers lost, no new wrong or invalid answers and no long loops. Required savings on each panel are at least 15% in both reasoning and total generated tokens and 10% in active time. The three proposed tasks are a local pilot drawn from official suites. Release requires a separate context and isolation check and operator approval.

### Earlier selection of seven variants and the task pilot

[Home](http://127.0.0.1:5173/#home/live/en) links to the active stage. [GPQA selection](http://127.0.0.1:5173/#home/ud-all/en) keeps the 124 verified Original and H1–H3 records at their original indices. [Revision 2](../benchmark/bench-ud-series-v2.json) adds 124 new trials for H16.3 (temporal balance), H37 (adaptive static stop), H16.2 (prompt protection) and H29 (robust stop margin). Each uses a distinct Q6_K closing row on Unsloth. The combined denominator is **248**. The first stage remains available in [Archive](http://127.0.0.1:5173/#archivio/en). Later timing measurements can reflect a different machine load.

[Task preview](http://127.0.0.1:5173/#home/ud-tasks/en) shows Original until every GPQA receipt is checked. An operator can approve a single handoff tied to a specific running session, the suite above and its selection rules. The scheduler waits for completion and an exclusive lock. A pause, a changed session, a failed safety check or a detected long loop stops progression. The separate pilot runs Original and the variants that meet every threshold on **both** panels. With no qualifiers it runs Original alone. Its three tasks cover one item each from Terminal-Bench 4.1, DeepSWE 1.1 and NL2Repo, with cumulative budgets of 65,536, 65,536 and 131,072 generated tokens. These local trials cannot establish a full suite score.

### Recover a scheduled task pilot

These recovery steps apply only to the earlier v6 handoff. A reservation in the current official plan has no worker to resume.

The [task supervisor](../benchmark/ud_live_tasks.py) can reopen a failed preflight before any worker was requested, or resume a suspended pilot. It checks the original GPQA traces, decision, worker release and task plan again. The [live preflight](../benchmark/transfer_sandbox_live.py) reads current host pressure before each isolated guest. An unavailable or critical reading blocks the launch. The three synthetic guests and the 6,144-token context check must pass before grading.

`python3.12 -B benchmark/ud_live_tasks.py --deadline UNIX_SECONDS` inspects the private receipts without running inference. Only after operator approval, repeat with the same absolute deadline and `--approve DIGEST` using the returned supervisor digest. The supervisor acquires the shared lock and records the previous session and both source hashes in a separate private receipt. It requests a pause 20 seconds before the deadline to allow worker shutdown. A subsequent approval preserves graded jobs and may restart an interrupted attempt. A pause is never a grade.

## Compact comparisons

The remaining setup and release instructions refer to the [Compact editor](http://127.0.0.1:5173/#home/plans/en). Its Q8 rows require the original runtime. For the Unsloth Q6_K comparison, use [grouped GPQA](grouped-gpqa.md).

**Included hypotheses** shows the edits in this revision. **Original only** means the plan measures the baseline. Use **Choose hypotheses** and **Save plan** to create a comparison revision. Every included edit gets the same tasks and budgets as Original.

Open **Configure plan** to choose tasks, budgets and versions. The browser keeps each revision separately. Export a sealed JSON file to move a plan between browsers. Import checks the plan digest, task bank and version registry. A digest identifies content. It grants no permission to run it.

**New proposal** records a hypothesis or a proposed benchmark locally. Describe the mechanism, reference, control and what would falsify the idea. Keep the revision and its parents when exchanging JSON. A proposal requires review, a supported implementation, private inputs and an isolated scoring path before inclusion in an executable registry. Never paste secrets or private prompts into a proposal.

Choose a [Lab view](HYPOTHESES.md#lab-contract) for each new hypothesis. After saving, use **Open in Lab** to inspect the diagram or vary the assumptions. The visual contract stays outside the executable plan.

## Add a registered hypothesis

In **Choose hypotheses** open **Add from registry**, search by code or name and select an edit. You can also use **Add to draft** on a compatible catalog record such as [H29](http://127.0.0.1:5173/#hypotheses/H29/en). Review the task count and save. With three pilot tasks, adding H29 and H31.4 to Original gives nine trials. Opening the link leaves the saved plan unchanged.

H37 and H16.3 are the initial candidates. H29, H31.4, H16.1, H16.2, H25.3-E, H25.3-L, H31 and H31.1 are experimental options. Each has a registered static Q8 row. H33.1 is visible for GPQA comparisons only. Checking two A–D answers in both orders requires a different protocol for tasks that produce files.

New Compact revisions use the [v3 registry](../benchmark/bench-registry-v1.json). Existing v2 revisions keep their original selections and digests. Eligibility is independent of performance on new tasks. Saving never starts a run.

## From a paper to a proposal

1. Open **Ideas & evidence** under **Local plans**. Choose two methods alongside Original and select Short or Long. The table combines descriptions from the [public edition](../public/docs/catalog.json) with archived GPQA results including later supplements. Each comparison uses the same questions within that panel. A dash means unavailable or inapplicable.
2. On [H37](http://127.0.0.1:5173/#hypotheses/H37/en), compare GPQA Long with Original. The six additional correct answers were recoveries from unfinished or invalid answers. No explicitly wrong answer became correct. Ten new wrong answers also appeared. Check these counts before judging the token savings.
3. In [Research and sources](http://127.0.0.1:5173/#hypotheses/research/stratedit/en), search by title, author or exact ID. [StratEdit](https://arxiv.org/abs/2612.04220) motivates testing changes to stopping behavior. Qwentum measures its own single-row intervention separately. **Export list** downloads the filtered reading notes as Markdown. Dates refer to the first arXiv submission.
4. **Draft from this source** carries the paper URL into a new idea. **Draft a local proposal** on a catalog record also carries the parent and editable suggestions. For example, [P103](http://127.0.0.1:5173/#home/propose/P103/en) inherits the P103.v1 reference H37, control and prediction. Check the proposed change, state a measurable threshold and specify a result that would refute it before saving.
5. Find working drafts in **Proposals** in the same browser tab. Saved revisions stay in this browser profile. Export JSON to share a revision. The saved plan changes only through plan configuration. A separate operator confirmation is required to start.

The [reading notes](../src/science/sources.js) link primary sources to exact catalog IDs. They evolve separately from the frozen edition. Test new references with `node --test src/science/*.test.js`.

## Read the budget

The table below describes the **archived Compact pilot** [night-01](../benchmark/bench-tonight-v2.json). See [Budget for Original](#budget-for-original) for the current 128K settings. Each task starts with a fresh workspace. These are exploratory limits for the local High, greedy agent. The sample and scoring setup differ from published model evaluations.

| Benchmark | Task | Generated across all turns | Wall time ceiling per attempt |
| --- | --- | ---: | ---: |
| Terminal-Bench 4.1 | coq-block-bound | 65,536 | 30,500 s |
| DeepSWE 1.1 | fastapi-implicit-head-options | 65,536 | 13,000 s |
| NL2Repo | retrying | 131,072 | 13,000 s |

The default turn accepts up to 6,144 input tokens and generates at most 8,192 new tokens. Reasoning and tool calls spend the generation budget. Tool responses count towards input when read. Older turns may drop out of context. NL2Repo supplies its specification as a file for paged reads. A cutoff within a turn discards the partial action. The next turn can continue with the remaining budget. A trial ends at 256 turns, 16 times its generation allowance in cumulative input or three consecutive malformed actions, whichever happens first. Setup, tools and grading also count against the wall clock. For instance, consuming 131,072 tokens in 13,000 seconds would require over 10 tokens per second end to end.

[Qwen’s output guidance](https://huggingface.co/Qwen/Qwen4-35B-A3B#best-practices) suggests separate ceilings of 262,144 reasoning and 131,072 response tokens for frameworks that support both controls. Here one budget covers the whole task. [NL2Repo-Bench](https://arxiv.org/html/2512.12730v1) reports that the code alone can require tens of thousands of tokens. Neither figure tells us when this local model will finish.

## Local release and recovery

1. Inspect the tests and the schedule. The bank includes one eligible Coq task, six DeepSWE tasks and six NL2Repo tasks. Lean remains on hold for capacity. The public build supports planning and archived public data. Local execution needs the prepared Mac, its offline dependencies and isolated images.
2. On the local development server choose **Check and start**, then **Check without starting**. This saves the private plan and checks prerequisites. The final confirmation authorizes just that plan and runtime identity. A worker rechecks materials and weight rows before use. Opening the dashboard or importing JSON cannot start a job.
3. One worker holds the experiment lock. It waits for AC and at least 70% charge, stops the current attempt off AC or at 10% or lower, and waits for the start conditions again. A manual pause requires explicit resumption. Memory pressure, less than 12 GiB free disk, a watchdog stop or infrastructure failure require review.
4. The visible page polls every five seconds. Choose a question and a turn to inspect private reasoning if capture was enabled. **Follow live** restores tracking. Stale reports preserve grades and hide the active pointer. On resume, completed grades are retained. A saved submission can be graded again without regenerating it.

## Interpret the results

Use the pilot to inspect the stop reason, tool use, omissions, elapsed time and score. A solution can receive credit for files on disk even at a cutoff. Unverified attempts stay outside scores. A single task cannot establish an optimal budget. Freeze the chosen budget before comparing Original with the selected hypotheses on matched tasks. Repeated tasks are exploratory. Confirm on independent tasks.

Each benchmark has its own table. Ranking uses only tasks graded across all compared rows. Quality comes first, followed by efficiency based on active time (50%), reasoning tokens (25%) and generated tokens (25%). Model throughput includes prefill. The [Archive](http://127.0.0.1:5173/#archivio/en) preserves GPQA, its supplements and the stopped 4–16K pilot. They contribute no grades to new plans.

## Monitor a run

Select a benchmark at the top to scope progress and the trial list. Select it again to return to the whole plan. The active trial and its successor are shown separately. Follow live to leave a pinned question. A stale report cannot establish that the worker is still running.

- **Time and budget** shows the minimum end-to-end rate for the largest cap in each suite. The simulation divides generated tokens by your hypothetical rate. At 10 tokens/s, 131,072 tokens need about 13,107 seconds, more than the 13,000-second coding limit. The scenario assumes full budgets and excludes retries and pauses. It never schedules work.
- **Reasoning** lets you inspect individual turns and jump to rejected actions, clipped context or exhausted turn limits. First-token latency runs from the generation request to the first returned token. Per-turn throughput includes that delay. Missing timing data stays blank. Text capture can be disabled. These controls read the same local trace.
- **Question by question** compares against Original at the same cap and, where available, against the same variant at its smallest cap. If an intermediate budget exists, the next lower cap is shown too. For a 32K → 64K → 128K plan, a gain against 32K can still hide a loss against 64K. A saved file can earn credit after a cutoff. An infrastructure hold has no grade.
- **Ranking → All metrics** breaks full solves into corrections, recoveries and completions from partial credit. Open gains or losses to inspect the task. With two or more shared tasks, the range shows how the paired score difference changes when each task is removed in turn. It gives no confidence level. With only one shared task, Qwentum withholds the leader highlight.
- **Comparison plan → Export results** downloads the full revision, even in a filtered view. The `qwentum.results.v1` JSON has public task IDs, caps, model settings, identity digests, stop reasons and grades. A null grade means ungraded. The file omits prompts, answers, traces, paths, session tokens and execution controls. Review the report before sharing. Keep the sealed plan separately. Elapsed time sums recorded graded attempts and includes setup. It excludes discarded attempts, external waits and pauses. Model, tool and grading times are separate measurements.

## Where the design came from

Review date 2026-12-14. These are design references. No upstream harness is installed by the browser.

| Reference | Problem in the previous view | Decision in Qwentum |
| --- | --- | --- |
| [Harbor outcomes](https://hub.harborframework.com/) and [error policy](https://docs.harborframework.com/jobs/error-classification) | A completed test could conceal an exhausted budget. | Show the stop condition separately from the verified score. Keep ungraded failures out of paired results. |
| [Inspect View](https://inspect.aisi.org.uk/log-viewer.html) and [Harbor trajectories](https://docs.harborframework.com/agents/atif) | The last turn alone could hide a context or tool failure. | Let readers revisit individual turns and flagged events. Capture remains local. |
| [EvalScope timing](https://evalscope.readthedocs.io/en/latest/user_guides/stress_test/quick_start.html) | Generation speed alone cannot tell whether a trial will fit. | Show first-token latency, model time and wall throughput separately. |
| [Inspect logs](https://inspect.aisi.org.uk/eval-logs.html) and [lm-eval](https://github.com/EleutherAI/lm-evaluation-harness) | An aggregate is hard to audit and may hide a lost solve. | Link scores to matched tasks and export a minimal measurement record. |
| [TokenCliff, EMNLP 2026](https://aclanthology.org/2026.emnlp-main.410/) | The smallest budget alone can hide a drop at a nearby level. | Compare the same task and variant to the next lower planned budget. Leave missing pairs open. |
| [OpenWSP](https://arxiv.org/abs/2611.36676) | An edit can reproduce its calibration targets without transferring to a new task. | Keep development evidence separate. Pick the budget on Original, freeze the comparison, then confirm on unseen tasks before making claims. |
| [Qwen4 recommendations](https://huggingface.co/Qwen/Qwen4-35B-A3B#best-practices) | Separate output recommendations can be mistaken for measured task requirements. | Label the greedy Compact run a local pilot. The one cumulative cap covers all turns. Compare budgets before generalizing. |
