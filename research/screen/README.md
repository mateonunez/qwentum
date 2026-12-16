# Hypothesis screening

Open [Decisions](http://127.0.0.1:5173/#home/decisions/en) or [Decisioni](http://127.0.0.1:5173/#home/decisions/it) to review new proposals and linked measurements. The [research handoff](../SCOUT.md) records how a note becomes a reviewed revision. The procedure below documents the local batch scorer. Its verdicts never start a model.

| What you need | Evidence to inspect |
| --- | --- |
| Revisit an early screen | The [archived Ultima screen](http://127.0.0.1:5173/#ultima/hypotheses/screen/en) and [batch examples](examples.json) preserve the scoring assumptions. Its descriptive GPQA table excludes incomplete pairs and suppresses time comparisons when pacing differs. |
| Check a development signal | Compare [P117](INTERFERENCE-MEMORY.md) or [P118](SEMANTIC-CONVERGENCE.md) with the [native study](NATIVE-STUDY.md). Development diagnostics have their own denominators. |
| Check whether a change fixes the answer | [Repair direction](REPAIR-DIRECTION.md) · [Analisi in italiano](REPAIR-DIRECTION.md#italiano). The P118 replay separates a change in forced choices from a correction and a natural answer. |
| Decide whether to spend more tokens | [Prefix studies](PREFIX-STUDIES.md) · [Analisi in italiano](PREFIX-STUDIES.md#italiano). Compare geometry and text with simple clocks, then isolate the effect of sampling on P119. |
| Prepare a GPQA comparison | Inspect the [exact contract](../../src/home/stagePlan.js). P112.v1 maps to H39 and H39.1 with controls. P119.v1 retains its ID. Its [replay](FIRST-DIVERGENCE.md) and the operator's graded Short and Long trials are separate evidence. Follow the [grouped GPQA guide](../../docs/grouped-gpqa.md) · [Guida in italiano](../../docs/it/gruppi-gpqa.md). |
| Confirm a claim | Use [confirmation v3](../../docs/decisions.md#independent-confirmation) · [Conferma in italiano](../../docs/it/decisioni.md#conferma-indipendente). Freeze the family of up to 300 claims across batches, apply Holm correction and require disjoint validation and repeat groups. The fixed ×100 screening correction below applies only to its own batch. |

The [first 100 proposals and their structural limits](prospectus.md) describe designs P001–P100. A screen can eliminate a configuration before implementation. Only a scored trial counts in the benchmark.

The [development follow-up](future-evidence.md) tests P028, P086 and first closure between H16.3 and H37. It separates pair discrimination, unrestricted prediction, verification cost and final quality. View the same evidence in [Home screening](http://127.0.0.1:5173/#home/screen/en). These exploratory results do not enter the measured-trial ledger.

## Workflow for a batch of up to 100 ideas

1. Write down what the method can see at decision time, what it predicts, one primary goal, a simpler control and a result that would refute it. Group aliases. A searched angle, layer or threshold is another trial if it is separately tested on fresh questions. Tune on development only.
2. Run the cheapest causal replay. Drop a failed configuration under its tested assumptions. Keep a mixed result, uncertain benefit or single-question effect local. Document what would change the decision. Missing rows, runtime features or repeats are pending.
3. For survivors, lock all candidate plans together before seeing fresh answers. Count one independent question per group. Keep paraphrases, donor traces, fitted examples and repeated checkpoints together. Never tune on the fresh batch or use GPQA transfer questions as a development bank.
4. Use a separate authorized native test with matched warmups, alternating order, fixed prompts, model, scoring, budget, load and hardware. Record auxiliary work, verification, transfer and rollback in total active latency. Repeat the same frozen comparison in a distinct run. Never pool repeat timings as extra questions.
5. Discuss only `review` entries. Include ID, locked protocol, mechanism, reference, control, paired gains and losses, timing, tokens, setup, repeat and unresolved risks. Approval for a pilot and any enrollment remain separate. Existing Ultima rules and both GPQA budgets still apply, followed by separate transfer decisions.

## Run locally

Use Node 26 and the project's Python environment with NumPy and the pinned archive required by [future_compile.py](../future_compile.py). No replacement inputs are generated when the cache is missing. From the repository root run

```sh
node --test research/screen/screen.test.js
python3 -B -m unittest research.screen.test_replay
python3 -B research/screen/replay.py | node research/screen/batch.mjs score - | cmp - research/screen/examples.json
```

The two probes reuse six Qwen4 development questions. They illustrate rejection and are excluded from the new batch. All estimated costs omit predictor CPU and transfer overhead. No live decoding or physical quantum hardware was involved.

- **Geometry.** Compare a nearest normalized pre-decision state with the longest matching token suffix and serial decoding. Each verified step reveals one token. A proposal copies a successor from a strictly earlier match and advances only on exact agreement with the recorded continuation. Hash all 512 emitted tokens per trace. These unfinished prefixes do not measure final accuracy. The illustrative cost is 21.76278 ms × (rounds + 0.70782 × offers). Saving 635 rounds for 1,518 offers across 3,072 tokens breaks even at 0.4183 step per offer. The 10% time target needs at most 0.21594 before additional overhead.
- **Phase.** At 0, 64, 128 and 256 reasoning tokens, use only observed forced A–D logits in their restored order. With p from softmax, sum complex amplitudes √p exp(i θ (1 − p / max p)) over observed checkpoints, normalize squared magnitudes and stop at 0.8. Compare θ = π, θ = 0 and a single forced endpoint. The original key is used by the archive reader to undo keyed logit differences and by the scorer, never passed to the predictor. Charge generation time proportional to the prefix plus every used probe. Count the forced answer as one additional token. Forced choices and their timings are proxies for natural answers.

For new offline candidates, import `replay` from `research.screen.replay` in a trusted Python module and print the JSON array it returns. Pass `geometry={name: picker}` and/or `phases={name: (method, angle)}`. No arguments runs both examples. A picker receives verified tokens, earlier matching positions and the aligned state prefix. It returns an earlier position or None. A phase method receives a copy of the visible logit prefix and angle, returning 0–3 or None. It is also called with zero phase. Use source-defined functions with frozen parameters. Runtime reflection hashes function source and angle. For external dependencies, learned parameters or closures supply a complete implementation digest instead. Only run trusted local code. A causal API is not a security sandbox.

## Input and local report

`freeze` takes an ordered JSON array of 1–100 plans. `score` takes the same ordered batch as objects containing `plan`, `rows` and optional `replication`. Inspect the example adapter for a working input. Keep raw records and locks local and outside the app. A trial with missing measurements uses an empty or partial rows array. Malformed batches fail before a report is printed.

```sh
node research/screen/batch.mjs freeze plans.json > batch.sha256
node research/screen/batch.mjs score trials.json batch.sha256 > report.json
```

For development, omit the lock. After successful scoring, replace only `research/screen/results.json` with the aggregate report to display that batch in Qwentum. Preserve the previous report alongside its private inputs before replacement. Never put prompts, keys, paths or private content in the labels. Scoring only writes to stdout.

| Field | Contract |
| --- | --- |
| version, id, goal | 1, unique public identifier, one of exact / speed / quality |
| family, ablation | geometry / no-geometry, phase / zero-phase, weights / matched-edit, or other / named matched control |
| reference, control | Two distinct public identifiers. Use a competitive reference and disable only the proposed mechanism in the control. |
| implementation, protocol | Lowercase SHA-256 digests of the executable configuration and measurement protocol including data hashes, runtime and scoring. |
| fit, questions | Arrays of stable opaque IDs. Include all previously seen development IDs in fit for fresh work. IDs can use letters, digits, dot, underscore, plus and hyphen and must start with a letter or digit. |
| split, cost, supported, setupMs | development or fresh, model or native, Boolean runtime feasibility, nonnegative predeclared setup cost in ms including fitting. Reassess if actual setup exceeds the bound. |
| rows and replication | One object per question containing id, reference, control and candidate. Each arm has positive ms, nonnegative integer emitted and reasoning, status correct / wrong / invalid / unfinished, and early true for early exits. |
| exact evidence | Supply sequence SHA-256 for each complete emitted token stream, including its stop marker. Include choice when available. For serial draft simulations, optional rounds and offers enable the break-even calculation. |

The lock binds the ordered plans and policy. It detects changed inputs. It cannot certify freeze time, truth of declarations, clean data, matched costs or independence. Audit the underlying artifacts. Reordered copies of identical observations do not count as a repeat.

## Decisions and uncertainty

The 10% time and 15% emitted-token targets come from [Ultima](../../benchmark/unified-plan.json). Remaining cutoffs are local screening choices. No quota is filled.

- **Exact** requires identical token hashes, counts, choice and grade against both comparators, with at least 10% time saved against the reference. Prefix-only evidence cannot qualify.
- **Speed** needs both savings thresholds and lower total time on retained correct answers. **Quality** needs at least two wrong-to-correct fixes and at most 10% extra reference time.
- Both comparisons must preserve every correct answer, have no wrong early exits and no net growth in wrong, invalid or unfinished responses separately. Faster recoveries with increased error counts and no lost correct answer stay local for investigation. The candidate must beat the ablation on the primary outcome. Removing the most favorable question must leave a positive benefit.
- For speed and exact, require positive time savings after setup over an illustrative 1,000 requests. Payback is the ceiling of setup ms divided by mean saved ms per request. Rank within a decision and goal, prioritizing fixes for quality and net seconds otherwise.
- Fewer than six independent questions stay pending. A fresh, locked native comparison and a distinct successful repeat are required for review. Each pass uses a one-sided paired sign test on time or correctness, excluding ties. Both comparators must pass. Use the larger p multiplied by 100, capped at 1, and require ≤0.05. Six unanimous wins yield 1/64 before correction. Eleven yield 1/2048. For quality only discordant grades count. The two-fix minimum alone cannot qualify.
- The test addresses direction under independent fair signs at the null. It does not bound savings magnitude or prove no harm on unseen prompts. The fixed correction covers one prespecified family of up to 100 trials, not repeated looks, recycled test sets or unrecorded searches. Confirm transfer on independent material.
