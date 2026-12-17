# What did the longer run buy us?

[Italiano](it/calibrazione.md) · [Results as JSON](results/2026-12-17.json) · [How to read a score](METHODS.md) · [Operator guide](benchmarks.md)

**17 December 2026.** Original used all 131,072 tokens on a Terminal-Bench task. It ran four commands and never submitted a solution. In 14 turns it hit the 8,192-token turn limit before issuing a command. The first thing to test is whether more room to finish an action helps at the same total cost ceiling.

The measurements below are from **Qwen4-35B-A3B UD-IQ3_XXS, llama.cpp b13267 on Metal**. The [13 December catalog](edition.json) records a different Compact model and runtime. Keep those comparisons separate.

## Why start with Original?

[Day Zero](grouped-gpqa.md#day-zero) tested 15 versions on the same 11 Short and 20 Long questions. That gives 465 grades across 31 previously seen questions. Each version had 37 of 42 layers on Metal, a 6,144-token context and a limit of 1,024 generated tokens on Short or 4,096 on Long.

| Selected versions | Short correct | Long correct | Long mistakes fixed | Long recoveries | Long correct answers lost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 4/11 | 5/20 | — | — | — |
| H16.3 | **7/11** | 7/20 | 0 | 3 | 1 |
| H16.5 | 5/11 | **11/20** | 0 | 7 | 1 |
| P119 | 4/11 | 5/20 | 0 | 1 | 1 |

H16.3 fixed one explicit error on Short and recovered two unfinished answers. It also turned a different unfinished attempt into a wrong answer. H16.5 on Long saved 31.9% of generated tokens and 32.4% of active time. Its seven gains came from three invalid and four unfinished answers. It lost one correct answer. **No variant met the [transfer criteria](grouped-gpqa.md#3-review-before-transfer) on both panels.** Fresh questions and independent repeats are still needed.

Of the 465 strict grades, 177 were correct, 134 wrong, 79 invalid and 75 unfinished. A [separate reading of the final response](grouped-gpqa.md#reading-a-choice-outside-the-requested-format) recovered a choice in 73 of the 79 invalid cases. It found 58 correct choices, 15 wrong choices and left six conflicts unresolved. This diagnostic leaves the original grades and eligibility unchanged.

## What happened on the selected tasks?

The [first pilot](../benchmark/ud-official-128-v1.json) used Original with **31 of 42 layers on Metal**. Each task had 131,072 generated tokens in total. Each turn could fit 122,880 input tokens and 8,192 new tokens in a 131,072-token context.

| Task | Generated | Turns | Outcome |
| --- | ---: | ---: | --- |
| Terminal-Bench 4.1 · coq-block-bound | 131,072 | 19 | Limit reached. The verifier gave the files on disk 0. |
| DeepSWE 1.1 · fastapi-implicit-head-options | 46,664 | 16 | Paused at the end of the run window. Ungraded. |
| NL2Repo · retrying | — | — | Did not start. Ungraded. |

The Coq attempt took **3 h 44 min 56 s**. Reasoning used 129,907 generated tokens. Four turns ran commands. The other 15 used 115,839 tokens, including the last 1,151 tokens left in the task. The [agent](../benchmark/bench_agent.py) discards a partial command and carries forward up to 512 tokens of unfinished reasoning. No retained history was dropped or clipped for lack of input space. The 96,899 input tokens are a sum over 19 turns.

An earlier [65,536-token trial](../benchmark/bench-ud-transfer-v1.json) also scored zero on this task, with a much smaller context. That comparison changed two limits at once. Neither attempt establishes the minimum budget for the suite.

### Did the context fit?

On a 24 GiB Mac the initial memory check processed 122,880 input tokens and generated eight in 803 seconds. It had no grade. The runtime allocated 2,560 MiB of key/value cache and 640 MiB of indexer cache, **3.125 GiB together**. These buffers cover only part of the memory in use.

Pressure readings went from normal near startup to warning during the Coq task. The task finished without a critical memory stop. Peak resident memory and peak swap were not recorded. Doubling the context at the same cache layout would require an estimated 3.125 GiB more for these buffers alone. Generating 256K **across turns** can keep the current window.

## Next comparison on Original

[Preview the plans](../benchmark/ud_calibration.py) from a checkout with Python 3.12 and NumPy 2.5.5. This prints JSON without loading a model, reserving a worker or starting a task.

```sh
python3.12 -B benchmark/ud_calibration.py
```

| Profile | Input per turn | Output per turn | Total output per task | Use |
| --- | ---: | ---: | ---: | --- |
| control | 114,688 | 8,192 | 131,072 | Establish a matched reference. |
| longer-turn | 114,688 | 16,384 | 131,072 | Test whether more turns reach a useful action or submission. |
| larger-total | 114,688 | 16,384 | 262,144 | Hold unless the second profile exhausts its budget while making verifiable progress. |

1. Start with Coq. Compare the first two profiles on identical task inputs, fresh workspaces, the same sampler, seed sequence and time limit. The earlier pilot had a different input allowance. Treat it as historical evidence. Record actions, cutoffs, lost history, verifier outcome, end-to-end time, pressure and swap.
2. Repeat per task. If the run spends the extra tokens on unfinished actions, review the action protocol before raising the total. If the verifier accepts a solution, keep the smaller successful budget and test it on fresh tasks.
3. Check time before increasing the total. At the observed 9.71 generated tokens/s end to end, spending 262,144 tokens on Coq would take about 7 h 30 min if the rate held. Its time limit is 30,500 s. DeepSWE and NL2Repo each allow 13,000 s. Spending 128K or 256K in full there would require 10.08 or 20.16 tokens/s respectively. These are capacity estimates. A solution can arrive earlier.

These are offline plans. Home retains the previous pilot. A new worker release needs the matching bridge, an isolated environment, fresh memory and time checks and operator approval. No budget has a verified success on all three tasks.

## Read the data

The [count-only file](results/2026-12-17.json) contains all 15 versions. Look up `gpqa.panels.long.variants["H16.5"]`. In `paired`, add `fixed`, `fromInvalid` and `fromUnfinished`, then subtract `lost`. This yields six more strict successes than Original. A loss can also appear in a new error category. The `diagnostic` counts are separate. In `pilot.tasks`, a null grade means no verdict. Public totals support these arithmetic checks. Regrading requires the private inputs and receipts.
