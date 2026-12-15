# P118.v1 · Semantic Convergence

> This page records the original analysis. See the [subsequent native study](NATIVE-STUDY.md) for measured outcomes and current decisions.

[Italiano](../../docs/it/convergenza.md) · [Lab and decisions](http://127.0.0.1:5173/#lab/future/P118/en) · [Policy](convergence-plan-v1.json) · [Replay](semantic-convergence-v1.json) · [Card](../../public/docs/cards/proposal/P118.md)

**Decision · insufficient evidence for an exit.** The added orthogonal term makes zero different first decisions across six exposed prompts. Isolate that term. Keep the simpler rule as the comparator. A low-motion output plane is a proxy for stability. We have no complete paired early answers, rescue rate or native timing for P118.

## Order and decision record

Main owns scheduling and amendments. This ledger records research decisions only. The first open dependency is native calibration integrity. No experiment has been added to the active queue. A new search or changed rule needs a new revision. The [Lab](http://127.0.0.1:5173/#lab/view/P118/en) reads the same revisions and their individual reopening criteria.

| Record | Current decision | Evidence that could change it |
| --- | --- | --- |
| [UD r1](UD-DRAW-AUDIT.md) | Preserve the reset experiment. Mask unsupported states and targets in the r2 preparation. | Restore parity and compare sampler positions on the same supported prefixes. |
| [R108](../evidence/R108.md) | Retire the shared confidence cutoff. It retained zero of four correct endpoints in its primary replay. | A different causal trigger with correctly retained exits and charged reads. |
| [P109](../../public/docs/cards/proposal/P109.md) · [P110](../../public/docs/cards/proposal/P110.md) | Retire these implementations. Matched stability and rival motion failed their controls. | Show a gain over simpler controls after removing the strongest prompt. |
| [P111](../../public/docs/cards/proposal/P111.md) | Isolate null-space motion. Its advantage disappears without D1. | Compare the explicit ablation on fresh groups in P118. |
| [P112](../../public/docs/cards/proposal/P112.md) · [P116](../../public/docs/cards/proposal/P116.md) | Insufficient post-close and adjacent-step support. | Measure restoration separately and obtain more informative within-prompt transitions. |
| [P113](../../public/docs/cards/proposal/P113.md) | Retire the fixed 64-coordinate rule. | A selector that beats text after charging checks. |
| [P114](../../public/docs/cards/proposal/P114.md) · [P115](../../public/docs/cards/proposal/P115.md) | Isolate cache research. Hindsight bounds do not establish achievable savings. | Real state access, safe restoration and native comparisons against text. |
| [H2](http://127.0.0.1:5173/#home/ud-all/en) | Keep as an exposed contrast. The Unsloth roster and the historical Compact edition have different runtimes. | Independent paired testing with all time and outcome categories. |
| **P118.v1** | Primary speed question, on hold. One mechanism, Semantic Freeze. | Verify r2 first. Require complete, aligned answers and independent testing below. |
| [P117](INTERFERENCE-MEMORY.md) | Isolate exact decoding. | Match every emitted token, sampler progression and stop versus serial. Beat text and save at least 10% active time in a separate repeat. No emitted-token reduction applies to this track. |

## 1 · Integrity before speed

The [projection reader](convergence.py) authenticates the r1 archive and checks the tokenizer, data shape, recorded protocol, shard size, CLOSE row and A–D row digest. It decodes only five Q6_K output rows from the pinned Unsloth shard using the [b13267 layout](https://github.com/ggml-org/llama.cpp/blob/b13267/ggml/src/ggml-quants.c#L1829-L1860). It does not rehash the full model. Maximum CLOSE reconstruction error on supported states is about 0.000002. Centering the four decoded rows leaves rank three. These are native **pre-CLOSE** channels. The archived logits after injecting CLOSE are different measurements.

The read-only mask includes h[t] when x[:t] is intact and excludes the 58 states following D3’s substitution. It leaves 3,020 states and 35 of 36 fixed targets. The remaining r1 grades are 14 correct, 16 wrong, five invalid and zero unfinished. Missing remains missing. No prompt has six supported correct checkpoints. Late means exclude the substituted tail. H16.2 depends on H16 targets. H16.3, H29, H37 and H31 have additional dependencies documented in the audit. No row or grade changes here.

**Blocked on native receipts and operator authorization.** Before r2 scores a branch, compare uninterrupted decoding with restoring the same prefix including cache, terminal state, token stream, filtered distribution and sampler. Reject a mismatch. At each of the 35 supported fixed prefixes compare reset seed 74112, a clone immediately after draw t with next draw t+1, and independent seeds 74115–74117. Authenticate the distribution and record truncation. Reuse an existing record only if its identities and required fields match. Eight-token branches remain diagnostic. The [contract checks](convergence_contract.py) accept externally authenticated counts and receipts. Today's missing receipts produce no counterfactual grades.

## 2 · Test one exit rule in shadow mode

The question is how often continuing rescues a wrong early answer. Freeze the following assumptions for the first development pilot. They were chosen after earlier studies on these prompts. This is exploratory.

For each t in 32, 64, 128 and 256 reached **before** drawing x[t], use only the last 32 states through h[t]. Let a and b be the two consecutive 16-state means. W is the centered A–D matrix, U an orthonormal basis for its row space and d = b − a. Take the first qualifying point and otherwise abstain.

```text
same unique leader in Wa and Wb
RMS(Wd) ≤ 0.25
‖d − UUᵀd‖ / mean(‖a‖, ‖b‖) ≥ 0.10
```

All six prefixes reach all four points. Two trigger at 32 and none at the later points. Removing the third condition leaves the same first choices on every prompt. The random equal-rank plane preserves the four-row Gram matrix and changes 4/6 decisions. Elapsed time, confidence and margin change 2/6, 4/6 and 4/6 decisions at matched coverage. Confidence is softmax mass and margin is the top-two gap on Wb. Retrospective controls match the number of first exits per step among still eligible prompts, with deterministic tie order. The random projection and tie order use seed 517350. A difference in choices says nothing about correctness. The archive has no forced branch at 32. No checkpoints are interpolated.

After approval, use six prompts × seeds 74112–74114. Collect 18 natural Originals and up to 72 disposable full branches. Every path has a total generated-token cap of 4,096 including the shared prefix, forced CLOSE and the answer. Preserve input order, model, runtime, seed and sampler alignment. Unreached checkpoints stay missing. A label, future draw, terminal length and final response are forbidden trigger inputs. Test the identified exit in shadow mode before any edit. Keep a retrospective best-checkpoint ceiling separate.

## 3 · Keep four questions separate

- **Agreement on correct Originals.** Map each explicit, uncontradicted choice to the underlying option. Use identical prompt and option identities. If labels are rotated, invert the permutation first. Send free-form or contradictory decisions for blinded review or leave them unknown. Count unknowns in the denominator. Identical wrong choices form a negative control.
- **Early correctness.** Compare against the key after selection on all reached cases. Report wrong, unknown and unreached counts, strict failures and rescues by continued reasoning. Also count the entire policy including abstentions. Never require exact generated text for this track.
- **Strict benchmark grades.** Keep wrong, invalid and unfinished separate even if an option can be inferred. No semantic reading changes a strict result. Report paired gains and losses.
- **Cost.** Report reasoning and all emitted tokens separately. Record the entire collection cost. Compare native policy time against serial under matched load, including amortized setup, scoring, state transfer, verification, failed probes and rollback. Shadow collection time cannot substitute for deployed latency.

The H2 tab uses sealed matched records with verified prompt and sequence digests. It maps only explicit strictly valid choices. H2 changes weights throughout generation. Even a matching prefix cannot turn an H2 arm into a forced branch of Original. Across 31 pairs, H2 scores 12 correct versus 10 for Original. It recovers two unfinished responses and one invalid response, losing one correct answer. All four explicitly wrong answers retain the same wrong choice. E47, E70 and E81 retain a correct choice with 698, 129 and 847 fewer emitted tokens. E49 saves 65 reasoning tokens but emits 54 extra tokens and becomes invalid. These inspected cases are excluded from confirmation.

## 4 · Lock before confirmation

Count one cluster per question including related prompts and seeds. Report paired uncertainty and leave out the strongest question. Keep all searched variants, horizons and controls on one family ledger. No confirmatory test has run. Before opening disjoint data, lock the full family across batches and apply Holm at 0.05 across all confirmatory claims, including searched variants carried forward. The current development screen has no inferential weight. The [existing batch review](README.md) remains a separate check. An independent repeat comes after locked validation.

Retire the extra mechanism if a simpler control ties on independent evidence. Isolate agreement-only predictors. Mark incomplete or unstable evidence insufficient. Review only with no lost correct answers, zero wrong early exits, no growth in any error class, at least 15% fewer emitted tokens and 10% less net time versus Original, and a gain over the matched simpler control. A review does not enroll a candidate. [The early stopping audit](https://arxiv.org/abs/2611.00166) motivates complete accounting.

## Reproduce

Public tests use synthetic records. Private reproduction requires Python 3.12, NumPy 2.5.5, tokenizers 0.23.3, the archived inputs and the installed UD shard. Compare stdout to the pinned report. Never replace a snapshot to accommodate additional pairs.

```sh
node --test research/screen/convergence.test.js
python3.12 -B -m unittest research.screen.test_convergence
python3.12 -B -m research.screen.convergence "$QWENTUM_CACHE" | cmp - research/screen/semantic-convergence-v1.json
```
