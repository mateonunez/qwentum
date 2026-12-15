# Home benchmark plans, versions 2–8

[Example plan](bench-tonight-v2.json) · [Limits and holds](bench-v2.json) · [Browser](../src/home/contracts.js) · [Python](bench_contract.py)

The example seals three Original trials for local budget discovery. It contains no observations. A digest checks integrity. Only a separate operator action releases work. Qualification, offline replay, execution and validation retain separate records.

## Version 4 on Apple Silicon

The [v4 registry](bench-ud-v1.json) binds the two Unsloth GGUF shards, Q6_K reference row, tokenizer, runtime and sampling policy. It admits Original alone. [Original 12](bench-baseline-plan.json) has a sealed, tool-free [English check](bench-baseline-v1.json) with a 1,024-token limit per item. The [transfer pilot](bench-ud-pilot.json) uses the v2 task bank and holds with tighter turn limits. Mixing these suites is rejected. Each plan requires its own approval and matching protocol. [Setup and metrics](../docs/benchmarks.md#check-original-first) cover both.

Read-only checks validate a local receipt and model file identities. Before a release, the runner verifies both full SHA-256 digests and the original CLOSE row. The ranker reads only the current plan digest. Keep prior receipts for auditing. Restoring a legacy runtime also requires the original software and exact local identities to resume an interrupted revision.

## Paired Unsloth GPQA

The v4 [GPQA revision 2](bench-ud-gpqa-fit.json) uses the 31-layer Metal profile. The v5 [supplement](bench-ud-series-v1.json) is a dedicated CLI study. The general editor cannot release it. It requires a complete parent, a verified prompt and sequence for every item, a valid strict grade and clean repeat checks. It changes only the 1,680-byte Q6_K closing row on disposable APFS clones. A fresh process runs each item. Copies of parent traces are bound to their source seals. An interrupted attempt stays ungraded.

Use the [same local environment](../docs/benchmarks.md#check-original-first) with the private task bank. Only build missing helpers with the experiment lock free. Run `python3.12 -B benchmark/prepare_ud_study.py codec` for row reconstruction or select `probe` for development and `tools` for the separate 16K context check. Reuse verified headers with `--headers`. The builder refuses replacement. Preflight commands below do not run inference.

```sh
python3.12 -B benchmark/ud_series.py
python3.12 -B benchmark/ud_development.py
python3.12 -B benchmark/ud_transfer.py --inspect-local
```

The study and development runners each require their own operator-approved digest with `--approve` and an explicit Unix timestamp in seconds with `--deadline`. Each holds the shared lock. After successful development capture, `ud_screen.py --development DIGEST` reconstructs the [screen](ud-replay-v1.json) offline. Keep the six development trajectories separate from scored panels. Only aggregate support and coverage are shown. After the paired study starts, add `--paired` to the transfer inspection to revalidate recorded answers. The [transfer plan](bench-ud-transfer-v1.json) produces a review packet only. No proposal or result can start a task.

## Original budget trial

The paired selection and its task pilot use version 6. The [Future screen](../docs/future-gpqa.md) has its own version 7 plan. The [version 8 plan](bench-ud-budget-v1.json) binds exactly one Original Coq trial at 131,072 cumulative generated tokens to the version 6 Original pilot. Its 65,536-token reference must be graded with score zero at the token limit. The earlier pilot must be idle. The generic launch endpoint rejects version 8.

On the prepared operator machine, `python3.12 -B benchmark/ud_budget.py --deadline UNIX_SECONDS` checks the source, runtime, task and remaining execution window without creating a run. Use a future Unix timestamp in seconds. Only after explicit approval can the operator repeat the command with the same deadline and `--approve DIGEST` using the returned receipt digest. The runner rechecks the receipt under the shared lock. The 30,500-second watchdog and the operator deadline both apply. The result has a separate protocol and directory. There is no automatic handoff to another task or hypothesis.

## Registered Compact rows

New Compact revisions use the [v3 pointer](bench-v3.json) and its [registered edits](bench-registry-v1.json). V2 retains its existing digest, matrix, pilot, task holds, budget rules and three original arms. The registry extends its rotation with eight verified row identities. An imported plan may select a subset. Its order determines the balanced rotation. No local proposal or URL can provide a new weight, file path or procedure.

To review a future addition, pin a distinct row digest on the same matrix, verify the local material against its calibration source, and introduce a successor registry and matching contract readers. Never rewrite a previously issued registry. For H31.4 only, on a machine with the original private calibration inputs, `python3 -B benchmark/bench_row_material.py --stage` stages the derived row locally after checking the frozen constraints and digest. Missing or changed rows block execution. H33.1 requires a verifier for discrete options. It stays outside this file-based protocol.

Run `node scripts/bench-variants.mjs` from the root to rebuild the Home comparison index after reviewing new archived evidence. It reads GPQA panels and supplements separately from the citable catalog. Only a complete panel with a digest contributes counts. Missing panels remain absent. The index grants no execution privileges.

## Preparing a plan

- Choose an ASCII ID matching `[a-z][a-z0-9-]{0,47}` and a revision from 1 to 999999. Give changed settings a new revision. Preserve earlier plans and results.
- Use `pilot` for Original alone. For `comparison`, list Original first, followed by distinct IDs from the pinned registry. V2 permits H37 and H16.3. V3 also permits H29, H31.4, H16.1, H16.2, H25.3-E, H25.3-L, H31 and H31.1. Review pilot results and the budget before releasing comparisons. Reusing an exposed task makes the comparison exploratory.
- Include each suite once. Choose distinct IDs from the [pilot bank](transfer-pilot-v1.json) and distinct caps per suite. The two proof tasks, six DeepSWE tasks and six NL2Repo tasks comprise the bank. Lean is held for capacity, leaving 13 eligible tasks.
- `context` limits input per turn. `turnCap` limits generation per turn. Each `caps` value starts a separate trial with that many generated tokens **across turns**. The execution context is bounded by the sum of input and turn limits. Each setting is an experimental choice. Hitting a ceiling can leave a trial unfinished.
- `capture` controls local trace retention. Keep private prompts, outputs, keys, traces, model files and credentials outside exported plans.
- Use `seal(draft)` to compute `digest` or `validate(plan)` to import a sealed plan. Both operations are asynchronous in the browser. The SHA-256 input is compact ASCII JSON with recursively sorted keys and no top-level `digest` field. List order matters. Only integer JSON literals are accepted for numeric settings in Python.

A read-only check from the repository root prints the exact jobs without launching a model.

```sh
python3 -B - <<'PY'
import sys
sys.path.insert(0, "benchmark")
import bench_contract as contract

plan = contract.load("benchmark/bench-tonight-v2.json")
for job in contract.jobs(plan):
    print(job)
PY
```

Jobs visit the first cap of each suite, then the second cap of each suite that has one, and so on. Within a suite, each selected task receives all selected versions in sequence. The first version rotates by the sum of the zero-based cap, suite and task indices. The zero-based job index is meaningful only within one sealed plan. Pair outcomes by suite, task and cap. Keep scoring rules and unfinished, invalid and wrong results distinct.

## Adding support

1. Preserve existing source files and their digests. Create a versioned successor to the task catalog, pilot bank and variant registry. Link them by digest. The `registry` field pins the [original registry](transfer-nights-v1.json) on v2 and the [extended registry](bench-registry-v1.json) on v3. Both bind the same pilot bank and catalog. Both use the budget and scheduling rules introduced in v2.
2. For a benchmark, supply stable task IDs, provenance, split, public hashes, scoring semantics and an isolated execution and verification adapter. Keep unavailable tasks on explicit hold. For a variant, review its hypothesis and controls, then pin its implementation and weight hashes and verify runner support. A catalog entry alone cannot be scheduled.
3. Add a new contract version for changed semantics. Wire its limits, validation, job ordering, bilingual labels, trace reader and paired results together. Retain the previous reader for archived evidence.
4. Test equivalent browser and Python fixtures, digest drift, rejected inputs, holds, matched ordering, execution isolation, recovery and missing data before releasing new runs.
