# R104 · experimental decoder admission

The main chat owns the native feasibility check and any subsequent scheduling. Keep this experiment distinct from static CLOSE-row edits. Preserve all active runs, workers, locks, plans, resource limits and leaderboard denominators. Only consider a separate pilot at a safe boundary after the existing temporal queue including H38 has completed and exited normally. Never displace scheduled transfer work.

## Frozen comparison

Run 4 in research/evidence/R104.md, source SHA-256 a1d02cd70ced40386da07c5b4650f497a30dc45cacce2f223f5c6358e3340478, is the reference. Inspect with python3 -B research/replay.py R104 4 --source. Only six previously used traces. At 0.625 with a shared gate, two chained offers save 372 of 3072 simulated serial rounds versus 349 direct and 335 with one. Exact pair windows are 46 versus 18. Four offers add no gain. Marginal improvement over one offer is only 37 saved rounds for 36 extra offers. No native timing or independent accuracy evidence.

## Capability and cost gates

**Admission on 2026-12-13 — pending.** Read-only inspection of the installed Qwen4 Compact `q4_lite` Metal engine 0.1.77, build `c6957016d3345de2c4e1c8121cbf5f11dc6e0250`, executable SHA-256 `ca5dc6a15534009f3997cd33ecccc5fd4d9d74b135a0b3ded9b88858b19d0577`. No pilot ID or queue entry. The replay source matches the Run 4 digest above.

| Required operation | Evidence at the installed interface |
| --- | --- |
| Obtain the 2,048 post-normalization coordinates at each verified step | The local `serve/server.py` StrataEngine and `benchmark/run.py` use `GEN` and stream token IDs. The benchmark reads initial logits. No per-step normalized-state callback is exposed. Offline residual dumps do not establish this capability. |
| Verify two external drafts in one causal window | The installed server's `generate_batched` assigns request slots. Built-in draft windows do not expose a caller-supplied pair. The binary includes a Metal proposal limitation. The benchmark-only `--spec-follow` forces a supplied continuation outside serve mode. |
| Retain exactly the accepted prefix | Session save and restore exist. No supported operation was found for committing the accepted length of an external draft and discarding the remainder, including recurrent state. |

This finding applies to the exposed interface. Internal implementation support remains untested. Reassess on a build that supports the entire path. Require a rejection at each depth and compare subsequent greedy tokens and stopping with the stock decoder before timing.

Run 4's middle cost assumption gives `(37 − 36 × 0.60793) × 21.76278 − (342.37 − 293.49) = 280.05 ms` of modeled headroom over one offer across 3,072 tokens. Extra unaccounted overhead of about 0.091 ms per output token would erase this incremental gain. This is a sensitivity calculation using archived costs.

### Conditions for a future pilot

1. Check read-only whether the existing engine can expose the current post-normalization state, verify two supplied proposals in one causal batch, discard rejected KV entries and return exact greedy tokens. Require the same output and context as stock Qwen4. Do not patch a live engine, inject a predicted hidden state into the KV cache or substitute repeated full-prefix forwards. If unsupported, mark pending with the specific missing capability. Do not run a proxy GPQA lane.
2. Before evaluating fresh prompts, freeze the initial three development traces as donors, the next two for fitting both methods jointly and the last as a smoke check. No fitting on benchmark outcomes. Use the same frozen donor vocabulary, four-step eligibility, eight neighbors, temperature coefficient 12, regularization 10, shared threshold 0.625, maximum two drafts and verified local history. Freeze model, engine, prompt hashes, gate coefficients and token IDs. Native access must include the cost of obtaining states. Never grade an unverified draft.
3. Isolated native pilot only if supported. Compare serial, stock suffix, R75 where supported, one offer, direct two and chain two on identical fresh prompts. Rotate order with warmups, repeat controls for jitter and compare full generated token hashes, stop reason and strict grade per prompt. Any token mismatch fails. Report total latency, prompt and decode time, draft CPU, transfers, verification, rollback, rounds, proposals, accepts by depth and paired uncertainty. Require a reproducible net improvement over stock and one offer beyond the measured timing floor.
4. Only on a pass, schedule a distinct paired decoder supplement using all 11 frozen GPQA Short IDs at 1024 followed by all 20 Long IDs at 4096. Reuse compatible sealed controls only for correctness. Measure latency against contemporary controls. Keep the two budgets separate and review Math and Coding independently. No automatic transfer. Record evidence in bilingual Ultima Hypotheses, Tests and live progress. Return capability, boundary and pilot ID or blocker.
