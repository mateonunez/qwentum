# Ultima · Transfer v1

The [catalog](transfer-v1.json) stages task inputs only. GPQA stays sealed. The legacy eight-question exercises are historical. The GPQA runner still stops at selection. Original is the only pilot participant. [Subsequent nights](TRANSFER-NIGHTS.md) have a separate, held comparison plan.

## Original budget pilot

The [review manifest](transfer-pilot-v1.json) is separate from the comparison roster and the GPQA scheduler. View the [English](http://127.0.0.1:5173/#ultima/pilot/en) or [Italian](http://127.0.0.1:5173/#ultima/pilot/it) plan. The page is read-only. An explicitly started local worker supplies a separate live report. Verify the local prompts, tokenizer and Original configuration against the frozen catalogs and print the ordered trials offline.

```sh
uv run --offline --no-project --python 3.12 python -B benchmark/transfer_pilot.py --list
uv run --offline --no-project --python 3.12 python -B benchmark/test_transfer_pilot.py
```

Use the two Terminal-Bench math tasks and six Python tasks from each of DeepSWE and NL2Repo. Sort within each suite by initial token count then task ID. Sample the midpoint ranks of six equal quantiles for Python, with zero-based rank `floor((2i + 1) n / 12)`. This covers a range of input lengths. Difficulty is unknown. A later comparison can reserve the other 28 DeepSWE and 98 NL2Repo projects for fresh evaluation. Reusing the two proofs only supports an exploratory comparison.

Run the same 14 cases at 4,096, 8,192 and 16,384 generated tokens in that order, once explicitly released. The upper bound is 401,408 generated tokens across 42 attempts. Reset the agent session and workspace at every attempt. Keep the system instructions, tool schema, task bytes, context policy, time limit and environment images identical across caps. Use greedy High in English and the unedited Compact configuration. Count reasoning, tool-call text and answers across all turns. Account for input, tool output, repeated prompt tokens, verification and elapsed time separately. Cap exhaustion ends the attempt without a free final answer. Grade the saved artifact in isolation and record the reason the agent stopped.

For version 1, `transfer_pilot.review` accepts one suite's normalized rows with fields `suite`, `id`, `variant`, `cap`, `end` and `reward`. The external verifier supplies the reward. A missing trial or infrastructure failure keeps review open. A cutoff is either a token limit or a timeout. Exclude caps with cutoffs on at least half the attempts. Suggest the smallest remaining cap with the highest mean reward across all three caps that also preserves every full solve observed at any cap. Require at least one full solve. Otherwise review the budget or the harness. The recommendation has no scheduling effect.

The 6,144-token GPQA context is not a pilot allocation. A cumulative generation cap across tool turns is distinct from the per-request window. Before launch, pin and validate the model bridge, context size, file paging, tool limits, image identities and grading isolation on a disposable fixture. Never place tests or solutions in the agent's input. Preserve the exclusive lock, AC and battery checks, and critical memory stop. Keep the subsequent comparison empty until the Short and Long rankings have been reviewed. Rerun Original alongside the selected models with matched settings on the comparison cases.

## Budget review

The three caps test sensitivity to truncation. They are local choices. Treat each suite separately. For every transition record changes on the same task, additional input and generated tokens, tool cost, active model time, verification time and elapsed time. Distinguish token exhaustion from timeouts and from repetitive output before deciding whether another doubling is useful. A repeated suffix on its own does not establish that the agent failed. Keep the v1 selection rule and the following interpretation separate.

- [Artificial Analysis](https://artificialanalysis.ai/evaluations/terminalbench-4-1) runs all 66 tasks three times. Here one proof changes the two-task average by 50 points. Read both outcomes and inspect every cutoff.
- [DeepSWE v1.1](https://deepswe.datacurve.ai/blog/deepswe-v1-1) dropped elapsed time from cross-host comparisons. Report it as a local engineering cost. Compare binary reward per project under matched settings.
- [NL2Repo](https://arxiv.org/html/2512.12730v1) reports mean test pass rate and fully solved projects. The strongest agent in that paper fully solved only five of 104. Keep the project as the unit, with weight 1/6 per pilot project. Report partial progress even if v1 leaves the budget undecided because no project is perfect. For future selection, consider preserving any complete projects without requiring one before considering partial progress.

## Local preflight

The [receipt](transfer-environment-v1.json) records the pilot digest, 14 image manifest digests and a synthetic isolation test. All staging lives in the private `.bench-cache/transfer-sandbox-v1` directory. Only the prompt is copied to each input directory. Never expose the sibling private directory or the project checkout to an agent. The directories alone do not provide isolation.

On the prepared Mac the following commands validate the cached descriptors and rerun the synthetic fixture. Neither can start a benchmark. The fixture starts three disposable VMs sequentially. Run the VM check only when there is headroom.

```sh
uv run --offline --no-project --python 3.12 python -B benchmark/transfer_environment.py
uv run --offline --no-project --python 3.12 python -B benchmark/transfer_sandbox.py
```

Harbor 0.25.0 and datacurve-pier 0.3.1 have separate local environments and package lists. Their task parsers read the two proofs and six maintenance tasks. NL2Repo checks inspect the six project descriptors and their declared tests as data. The offline check compares previously retrieved Linux amd64 metadata with the frozen digests. The OpenHands 0.56 and runtime references on GHCR are candidates pending compatibility checks. Recheck image identities at pull time.

The fixture uses pinned vfkit, an Alpine arm64 guest, QEMU user emulation and Python 3.12 amd64. One unprivileged work process emits a fixed tiny Python file. Separate clean guests grade that file and a deliberately broken copy. Each has one CPU, 512 MiB, loopback only, no host shares and no persistent disk. Only the built-in synthetic file is accepted. This smoke test does not execute official images, validate the model bridge or establish fitness for grading arbitrary submissions. See the [local pilot](TRANSFER-NIGHTS.md) for subsequent verification and remaining limits.

## Provenance and scoring

The [Qwen4-35B-A3B card](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/README.md#benchmark-results) and [score chart](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png) identify the benchmark families. Qwen credits Artificial Analysis for Terminal-Bench. The chart gives no dedicated competition mathematics score. The authors' public releases below provide tasks and scoring procedures. The local subsets, Compact weights, agent, tokenizer and budgets do not establish parity with Qwen's published runs.

| Lane | Selection from the pinned release | Primary local endpoint per variant |
| --- | --- | --- |
| Math | [Terminal-Bench 4.1](https://github.com/harbor-framework/terminal-bench/tree/v4.1.0/tasks), all 2 of 66 entries tagged Math | Separate proof verifier result on each of [Coq](https://github.com/harbor-framework/terminal-bench/tree/v4.1.0/tasks/coq-block-bound) and [Lean](https://github.com/harbor-framework/terminal-bench/tree/v4.1.0/tasks/takens-embedding-lean). Report both cases. |
| Python · maintenance | [DeepSWE 1.1](https://github.com/datacurve-ai/deep-swe/tree/0b9fabbb63b9104d678fe965e1632f2dd9eaa2ea), all 34 of 113 tasks with Python metadata and v1.1 images | Binary verifier reward, pass@1 across tasks. Keep partial test fractions separate. |
| Python · creation | [NL2Repo](https://github.com/multimodal-art-projection/NL2RepoBench/tree/781a1da1ee41fb8edb0bed22f586d69111610edf), all 104 specifications and 25,640 declared tests | Average the per-project fraction of tests passed. Also report fully solved projects. The [paper](https://proceedings.mlr.press/v306/ding26j.html) describes the task. |

Keep all three scoreboards separate. Freeze the comparison roster only after reviewing both GPQA rankings. Exclude policies requiring an A–D answer from open-ended tasks until separately adapted and validated. Preserve static edit hashes. Use identical prompt bytes, immutable initial environments, agent tools, reasoning settings and limits within each paired comparison. Run one worker under the existing exclusive inference lock. Capture regressions and gains against Original, invalid and unfinished attempts, reasoning and total tokens across turns, active generation time, tool and verification time and elapsed time. Report any missing infrastructure trials explicitly and withhold the full-panel rank until resolved.

## Before execution

1. Validate isolated generation and verification with a disposable unscored fixture. Keep verifier tests, reference solutions and keys out of model context. Do not mount the checkout, home directory or host credentials into the agent workspace. Do not execute tasks on the host.
2. Check Harbor for the proof tasks and Pier newer than 0.3.0 for DeepSWE. Preserve per-task limits and collection hooks. DeepSWE needs an isolated source checkout. Its runner must never operate on this project's Git history. Check Linux amd64 image support and the authors' OpenHands integration separately for NL2Repo.
3. Validate a local agent interface to the modified Compact model. The current GPQA loop produces letter choices and cannot substitute for a tool-using harness. The local Original-only pilot uses a separate bridge and does not authorize comparison runs.
4. Input counts use the local High compatibility template, before agent instructions, files, tools and history. All 34 DeepSWE statements fit 6,144 tokens with 4,096 reserved for output. No NL2Repo specification fits that window. Require explicit paged reading and cost accounting. Never silently truncate. The Lean task declares 16 GiB RAM and 50 GiB storage, requiring a separate capacity check alongside Compact.

## Local verification

From the repository root, stage missing data with the following command. Omit both flags to recheck cached bytes offline. The script validates the release identifiers, source hashes and local tokenizer, reads task files as data and performs no generation. Revisions and digests are recorded in the catalog. Only loopback requests from the dashboard can retrieve individual task previews.

```sh
uv run --no-project --isolated --python 3.12 --with duckdb==1.5.6 --with tokenizers==0.23.3 python -B benchmark/transfer.py --fetch --stage
```

[SmallMath](https://matharena.ai/smallmath/) is a separate numerical diagnostic. MathArena evaluated this model at low effort. The [CC BY-NC-SA 4.0 dataset](https://huggingface.co/datasets/MathArena/smallmath/tree/bac2249b870933b3719bb3cc8b947458afbfe0d9) contains six levels of 100 problems. The local draft uses the supplied English problems with an added boxed integer instruction, greedy High, 4,096 generated tokens and exact signed integer comparison after a natural close. Keys remain local. No SmallMath items enter the official-suite panels.

## Charge-aware GPQA recovery

Use the same isolated Python environment as the existing unified runner for `benchmark/charge_runner.py`. The current macOS login session runs it separately from Vite. Private status lives in `.bench-cache/ultima-charge.json`. Check AC and battery every 15 seconds. Start at or above 70% on AC. At or below 10%, on loss of AC or an unknown reading, signal only the owned runner and let it save graded rows. Resume after the power gate clears. An unfinished answer restarts at token zero. Other exits, including critical memory pressure, require inspection. The sleep assertion applies on AC only. A reboot or logout ends these session jobs.
