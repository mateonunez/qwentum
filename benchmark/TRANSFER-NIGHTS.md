# Original and the next transfer nights

[Italiano](TRANSFER-NIGHTS.it.md) · [Home](http://127.0.0.1:5173/#home/live/en) · [Frozen tasks and scoring](TRANSFER.md)

The local pilot uses Qwen4 Compact, English, High, greedy decoding and the Original GPQA control. The GPQA history stays sealed. A completed pilot produces a budget recommendation per suite. It cannot authorize another model or start a comparison.

## Read the live report

The local Vite page polls a restricted summary every five seconds when visible. It hides active progress after 45 seconds without a current sample. Only verified rows enter the numerator. The plan has 42 slots. Missing images, unavailable capacity, interrupted attempts and infrastructure failures do not count as zero. A cap can leave a useful file. Inspect its reward alongside the end condition.

In **Question by question**, choose a cell to compare all three budgets for one task. **View reasoning** opens its turns. **Follow live** returns to the current attempt. The pilot does not save reasoning text. During generation the chart shows tokens emitted per turn. Counters update every 128 tokens and at the start of each turn. Once generation ends, the purple portion shows reasoning tokens. Model throughput divides generated tokens by active model seconds, including prefill.

**Ranking → Versions** shows graded Original attempts for the selected benchmark and budget. H37 and H16.3 are candidates for the next comparison. A held attempt can have saved turn counts while awaiting a grade. **Ranking → Budget** shows available results without assigning ranks until tasks overlap. The **Comparison plan** summarizes every suite for the selected cap.

The budget ranking uses only task IDs graded at all three caps in the selected benchmark. Graded and cutoff counts use the full plan. A cap is excluded as soon as half the planned tasks hit a limit or time out. Only a complete suite can receive a recommendation. A dash means no observation.

The session worker checks the four GPQA completion receipts, the engine and Original weights, the pilot digest and cached inputs. It holds the inference lock, waits for local Coq builds to finish and runs one trial at a time. It starts or resumes on AC at 70% or higher. At 10% or lower, disconnection or unknown power it stops its own attempt. Critical memory pressure, insufficient disk space or a watchdog stop require review. Keep the lid open, the session logged in and Docker Desktop available. This is a session job, without a recurring schedule.

Each attempt gets an empty conversation and fresh offline Linux guests for work and grading. The 4,096, 8,192 and 16,384 caps cover generated tokens including reasoning, actions and end markers across turns. A request reserves 6,144 additional context positions, with a rolling history and explicit omission counts. File reads are paged. Each action has 90 seconds and an 8 KiB output preview. Active seconds include prefill. Elapsed time includes setup, tools and grading. A completed artifact can be regraded from its private checkpoint after an infrastructure failure. A partial conversation restarts from zero. Never combine different protocol digests.

This is a local tool harness using pinned benchmark materials. Scores describe this harness and subset only. DeepSWE captures the disposable guest index against the pinned base without creating commits. NL2Repo uses a blank Python workspace, the full specification and a separate release test image. Its local offline pip setup can limit compatibility. Inspect collection errors before a decision. Coq uses the pinned toolchain with the same opam repository revision staged as an archive. Lean needs separate capacity checks for 4 CPUs, 16 GiB RAM and 50 GiB storage. Keep that proof on hold when the guest is too small.

## Review subsequent nights

The [schedule](transfer-nights-v1.json) reserves Original, H37 and H16.3 on the same tasks with rotating order. All 23 blocks are held. A block is a unit of paired work, not a calendar estimate.

| Suite | First comparison | Remaining reserve |
| --- | --- | --- |
| DeepSWE | 6 fresh tasks × 3 | 22 fresh tasks in 4 blocks |
| NL2Repo | 6 fresh tasks × 3 | 92 fresh tasks in 16 blocks |
| Terminal-Bench | 2 reused proofs × 3, exploratory only | No independent cases |

The two coding screens use distinct projects from their budget pilot. Review each screen before opening unused blocks. Keep all versions on the same prompt, tool chain, resource limits and approved cap. Record full solves gained and lost, task reward, invalid submissions and cutoffs, reasoning and generated tokens, active and total time. Judge paired deltas against a newly run Original. Keep exploratory cases separate from replication. The six-task screens alone cannot establish generalization.

From the root, run these offline checks in the existing Python 3.12 benchmark environment. The first command prepares private inputs, verifier materials, row bytes and per-block receipts once. Repeating it checks byte identity. No model or task code runs. Each later block still requires exact image verification, a reviewed budget, a comparison adapter and explicit release.

```sh
python -B benchmark/transfer_packets.py --stage
python -B benchmark/transfer_nights.py --batch deepswe-01 --report .bench-cache/original-night-v2/live.json
python -B benchmark/transfer_nights.py --batch nl2repo-01 --report .bench-cache/original-night-v2/live.json
```

The Original worker has separate check and run modes. Use `transfer_night.py --check` to inspect installed images. Only the operator-approved `--run-original` mode can start or resume missing pilot trials. It has no comparison entry point. Do not copy private inputs, submissions, local logs or model bytes into public reports.
