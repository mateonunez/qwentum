# Running a comparison in Home

[Italiano](it/benchmark.md) · [Home](http://127.0.0.1:5173/#home/live/en) · [Contract format](../benchmark/CONTRACTS.md)

Start with [GPQA screening](gpqa-screening.md) to compare methods and prepare an independent review. Return here for a task-specific plan.

**Included hypotheses** shows the edits in this revision. **Original only** means the plan measures the baseline. Use **Choose hypotheses** and **Save plan** to create a comparison revision. Every included edit gets the same tasks and budgets as Original.

Open **Configure plan** to choose tasks, budgets and versions. The browser keeps each revision separately. Export a sealed JSON file to move a plan between browsers. Import checks the plan digest, task bank and version registry. A digest identifies content. It grants no permission to run it.

**New proposal** records a hypothesis or a proposed benchmark locally. Describe the mechanism, reference, control and what would falsify the idea. Keep the revision and its parents when exchanging JSON. A proposal requires review, a supported implementation, private inputs and an isolated scoring path before inclusion in an executable registry. Never paste secrets or private prompts into a proposal.

Choose a [Lab view](HYPOTHESES.md#lab-contract) for each new hypothesis. After saving, use **Open in Lab** to inspect the diagram or vary the assumptions. The visual contract stays outside the executable plan.

## Add a registered hypothesis

In **Choose hypotheses** open **Add from registry**, search by code or name and select an edit. You can also use **Add to draft** on a compatible catalog record such as [H29](http://127.0.0.1:5173/#hypotheses/H29/en). Review the task count and save. With three pilot tasks, adding H29 and H31.4 to Original gives nine trials. Opening the link leaves the saved plan unchanged.

H37 and H16.3 are the initial candidates. H29, H31.4, H16.1, H16.2, H25.3-E, H25.3-L, H31 and H31.1 are experimental options. Each has a registered static Q8 row. H33.1 is visible for GPQA comparisons only. Checking two A–D answers in both orders requires a different protocol for tasks that produce files.

New revisions use the [v3 registry](../benchmark/bench-registry-v1.json). Existing v2 revisions keep their original selections and digests. Eligibility is independent of performance on new tasks. Saving never starts a run.

## From a paper to a proposal

1. Open **Ideas & evidence** in Home. Choose two methods alongside Original and select Short or Long. The table combines descriptions from the [public edition](../public/docs/catalog.json) with archived GPQA results including later supplements. Each comparison uses the same questions within that panel. A dash means unavailable or inapplicable.
2. On [H37](http://127.0.0.1:5173/#hypotheses/H37/en), compare GPQA Long with Original. The six additional correct answers were recoveries from missing or invalid answers. No explicitly wrong answer became correct. Ten new wrong answers also appeared. Check these counts before judging the token savings.
3. In [Research and sources](http://127.0.0.1:5173/#hypotheses/research/stratedit/en), search by title, author or exact ID. [StratEdit](https://arxiv.org/abs/2612.04220) motivates testing changes to stopping behavior. Qwentum measures its own single-row intervention separately. **Export list** downloads the filtered reading notes as Markdown. Dates refer to the first arXiv submission.
4. **Draft from this source** carries the paper URL into a new idea. **Draft a local proposal** on a catalog record also carries the parent and editable suggestions. For example, [P103](http://127.0.0.1:5173/#home/propose/P103/en) inherits the P103.v1 reference H37, control and prediction. Check the proposed change, state a measurable threshold and specify a result that would refute it before saving.
5. Find working drafts in **Proposals** in the same browser tab. Saved revisions stay in this browser profile. Export JSON to share a revision. The saved plan changes only through plan configuration. A separate operator confirmation is required to start.

The [reading notes](../src/science/sources.js) link primary sources to exact catalog IDs. They evolve separately from the frozen edition. Test new references with `node --test src/science/*.test.js`.

## Read the budget

The first revision of [night-01](../benchmark/bench-tonight-v2.json) is a local budget pilot with Original. Each task starts with a fresh workspace. These are exploratory limits for the local High, greedy agent. The sample and scoring setup differ from published model evaluations.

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
