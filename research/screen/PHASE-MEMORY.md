# Phase, compressed geometry and attention memory

[Italiano](../../docs/it/fase-memoria.md) · [Lab](http://127.0.0.1:5173/#lab/future/P115/en) · [Aggregate data](phase-memory-v1.json) · [Calculation](phaseMemory.js)

14 December 2026 · Qwen4 Compact · Development only. P112–P115 form one search family. Six reused development traces and historical GPQA panels are exposed. These decisions follow inspection of those data. No new grades, inference, measured latency or native KV reads. No entry into the execution registry.

| Revision | Decision | Next evidence |
| --- | --- | --- |
| [P112.v1](http://127.0.0.1:5173/#hypotheses/P112/en) | First feasibility check | Count repeat closes per turn and verify a session-local switch against a simple mask |
| [P113.v1](http://127.0.0.1:5173/#hypotheses/P113/en) | Drop | Fixed 64-coordinate tie-breaking loses even with free reads |
| [P114.v1](http://127.0.0.1:5173/#hypotheses/P114/en) | Hold | Measure real attention access, matched draft verification and rollback |
| [P115.v1](http://127.0.0.1:5173/#hypotheses/P115/en) | Hold | First isolate each intervention, measure the price and repeat on fresh groups |

## P112 · Does the row still help after the first close?

[Early stopping audit](https://arxiv.org/abs/2611.00166) motivates counting work after reasoning. Phase means before or after the first CLOSE in the current turn. The proposed row returns to Original immediately after H37 selects CLOSE. No emitted token is edited. Begin each new turn with H37. This is a classical logit intervention.

The [registered variants](../../benchmark/bench-registry-v1.json) have 6 invalid outputs on Short (11 variants × 11 questions) and 19 on Long (10 × 20, H25.3-L deferred). Zero and three respectively have repeated closes. These counts describe variant–question pairs. For each question, group completed outputs with the same reasoning length and at least two versions. Different sequence digests appear in 0/21 Short groups and 1/37 Long groups. On E91 five versions first close at 114. Length alone cannot establish equal prefixes. The private pair check found identical first 116 tokens for H37 and H25.3-E followed by a repeated pair for H25.3-E. This is one exposed example. Preserve the original invalid grade.

[H37](../../public/docs/cards/method/H37.md) itself has no recorded double close on these panels. Check incidence first. On new development turns compare permanent H37, restoration, masking further CLOSE and Original. Verify the shared prefix for H37 conditions and keep parser, budget, scoring and prompt identical. Track format, valid actions, actual solutions and switch cost. Require two independent recoveries and zero losses for further review. A cheaper equivalent mask ends the weight hypothesis. Bench v3 installs a static row and cannot execute this switch.

Format recoveries only justify investigation. The quality gate requires at least two explicit wrong-to-correct fixes, zero losses, at most 10% more active time, and all other Home checks. For exact acceleration require at least 10% lower active time against both serial and text controls under the identical phase policy.

## P113 and P114 · What can the shortlist contain?

The [geometry paper](https://arxiv.org/abs/2609.37717) motivates testing which coordinates carry information. Sample coordinates 16 + 32k for k from 0 to 63 and normalize. This differs from the earlier [signed projection](future-evidence.md). At t, the verified token xₜ and its pre-decision state are known. Compare previous occurrences j < t of xₜ in that trace. Copy at most four tokens after j through t. A check consumes one reference step and the exact matched prefix. Text uses a longest suffix of length at least three, with the most recent tie. P113 instead breaks equal lengths by cosine then recency.

[KVShot](https://arxiv.org/abs/2604.26412) motivates P114. Offer the text donor and up to three other visits by cosine at every recurrence. For a future implementation use the last full attention layer, a fixed query head and its paired KV head. For each visit j, read the key and value at j+1 in pre-decision indexing, which ends at the earlier xⱼ. Average those values with softmax attention from the current query. Rank by cosine to that average and abstain below a threshold fixed on separate development groups. Compare with keys only, geometry only, shifted values among earlier visits and four text donors with the same window and calibration budget. Require prefix-only access and count query extraction, transfers and lookup. The archive has reconstructed states, tokens and margins. It has no aligned queries, keys or values. The maximum below gives an ideal selector every decision, including abstention.

## P115 · Can this pay before the phase change?

[Adaptive retrieval](https://arxiv.org/abs/2606.05742) motivates selecting blocks. Cross permanent H37 and P112 with serial, text and P114 decoding. Stop drafting on the first CLOSE. Prevent lookahead from committing any token beyond it. Match each accelerated arm to its own serial policy token for token, including stops. Compare quality separately to Original and H37. After CLOSE, P112 changes the logits, so the existing trajectory cannot supply the subsequent answer.

Each [H37 stop](stop-result.json) gives a separate sensitivity replay up to that first crossing, including CLOSE. D6 is censored at 512. The five prefixes overlap the original six traces. No new independent observations arise. Price β is the extra serial steps for one block check. Net steps S = accepted − β × checks. For an ideal selector let F(t) be the maximum net steps remaining. At each position take the better of skipping and k − β + F(t + 1 + k) for every feasible exact prefix length k. This bound allows perfect foresight, zero feature costs, abstention and shorter drafts. The four-text-donor ceiling uses the identical freedoms.

| Prefix set and price | Text replay | P113 replay | Four text donors, ideal | Mixed pool, ideal | Maximum over text replay |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6 × 512, β = 1 | 165 | 163 | 552 | 563 | 13.69% |
| 5 H37 stops, β = 1 | 109 | 107 | 232 | 232 | 10.18% |
| 6 × 512, β = 0.5 | 315 | 313.5 | 781.5 | 793 | 17.34% |
| 5 H37 stops, β = 0.5 | 165 | 163.5 | 318.5 | 319 | 13.37% |

The percentage is (F − S_text) / (tokens − S_text). At β = 1 only 123 of 1,208 remaining steps can be saved on the five prefixes. The 10% target leaves at most 2.2 steps for all extra work. Omitting D4 lowers the ceiling to 8.19%. At half price the worst single omission gives 10.96%. Equal ceilings cannot establish equal real selection quality. The actual KV benefit is unknown.

Count prefill, feature access, projection, memory traffic, rejected drafts, verification, restoring KV and recurrent state, switching, and final output in matched active time. Report setup and peak memory separately. Apply [qualification and repeat rules](../../benchmark/HYPOTHESIS-PIPELINE.md) on unseen groups before transfer. A screen cannot release a run.

## Reproduction

The portable tests check public GPQA aggregates, input digests, controls and synthetic edge cases. With the original pinned private archive the read-only adapter prints the aggregate JSON for comparison from the repository root.

```sh
node --test research/screen/phaseMemory.test.js
node research/screen/phaseReplay.mjs /path/to/dense.npz
```

The implementation digest identifies the screening calculation. There is no native implementation digest for an unbuilt intervention.
