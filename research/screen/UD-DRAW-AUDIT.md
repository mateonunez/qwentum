# UD development · Forced answer draw audit

> This page records the original analysis. See the [subsequent native study](NATIVE-STUDY.md) for measured outcomes and current decisions.

[Italiano](../../docs/it/estrazioni-ud.md) · [Aggregate and digests](ud-draw-audit-v1.json) · [Calculator](ud_draw_audit.py) · [Separate sign retrieval study](INTERFERENCE-MEMORY.md)

**Keep the original calibration as r1.** Each forced stop restarts the same random stream. This common random number comparison holds one quantile constant across prefixes. It provides limited evidence about a naturally sampled answer and cannot establish average accuracy. This audit leaves all graded results and weights intact.

## What changes with the draw

The [development probe](../../benchmark/ud_probe.cpp#L152-L180) samples x[t] and then injects CLOSE at that position on a disposable copy. It creates a new sampler for the branch. Each prompt has 42 checkpoints sharing a prefix history and the same initial branch draw. The [serial worker](../../benchmark/metal_decode.cpp) instead keeps the stream advancing through a naturally sampled CLOSE.

The local probe, source and linked library match the recorded build identities. The [b13267 sampler](https://github.com/ggml-org/llama.cpp/blob/b13267/src/llama-sampler.cpp#L1157-L1218) consumes one uniform draw per sample, including singleton support. On this Mac the standard library reproduction agreed for all 513 checked draws. With MT19937 seed 74112 and two successive 32-bit words, u = (lo + 2³² hi) / 2⁶⁴. The reconstructed u₀ is **0.970733688597**. There is no historical RNG telemetry. We assume the recorded build, scalar sampler, descending top-k 20, inclusive [top-p 0.95](https://github.com/ggml-org/llama.cpp/blob/b13267/src/llama-sampler.cpp#L1556-L1608), temperature 1 and unchanged logits.

Count a direct letter only when it is the very first branch token. Exclude positions after the first substituted token. A forced branch at t uses x[:t], so the position of substitution itself still has its original prefix. If CLOSE consumes draw t, the next token uses u[t+1]. If CLOSE is inserted without consuming a draw, the next token would instead use u[t]. The table tests only the first convention against the r1 reset.

| Checkpoints | On original prefix | Direct letter | Ranks 1 / 2 / 3 / 4 among letters | First token must differ under assumptions | Of those, originally correct |
| --- | ---: | ---: | --- | ---: | ---: |
| All | 250 / 252 | 191 | 53 / 70 / 34 / 34 | ≥114 | 35 |
| Fixed subset | 35 / 36 | 28 | 11 / 9 / 4 / 4 | ≥14 | 7 |

The fixed subset uses 80, 128, 192, 256, 384 and 512. The 14 flagged direct responses comprise seven correct, six wrong and one invalid. **The number of grade changes is unknown.** Saved letter logits do not recover the filtered vocabulary or subsequent answer tokens. A new first token need not change the final answer. These are paired sensitivity bounds on the observed prefixes.

Let m be the exponentiated logit of the emitted letter, S the mass of strictly higher letters, A all retained mass ahead of the emitted letter and Z total retained mass. Since the letter was selected, all strictly higher letters survived and A ≥ S. With u₀ ≤ (A + m)/Z,

```text
A/Z ≥ u₀ A/(A + m) ≥ u₀ S/(S + m)
```

A draw below the right-hand side minus 0.0001 must fall earlier. This slack handles small rounding differences. The bound cannot identify which token would replace it.

## Which hypotheses depend on it

[Label selection](../../benchmark/ud_screen.py#L114-L115) supplies the six fixed checkpoints to [schedule fitting](../../benchmark/ud_schedules.py#L73-L169). H16.2 and H16.3 depend on H16’s target mask. H29 depends on H16.3. H37 depends on H16.3, the H29 norm bound and six correct checkpoints on a stable prompt. H31 also uses the candidate times and norm ceiling.

D3 substitutes the token at 454. Its pre-draw state at 454 remains usable. The next 58 states enter the r1 late mean in H16.3. Its fixed checkpoint at 512 is the only unsupported fixed point. The sole six-for-six trajectory therefore has just five supported observations. If stability requires six supported correct answers, zero prompts qualify and the r1 H37 construction has no earlier target. Treat the sixth as missing. This sensitivity check does not refit a row or change the score of any frozen candidate. Original and algebraic H1–H3 do not require these calibration grades. P117 excludes the substitution and all later tokens and reads no branch labels.

## Proposed r2, subject to separate authorization

1. Freeze the 35 supported fixed prefixes, exact model, runtime, sampler, keys, prompt groups, cost accounting and stopping rule. Keep r1 for paired comparison. Mask unsupported states in feature summaries as well as targets. Leave missing observations unknown.
2. On disposable copies compare r1 reset, a clone of the sampler immediately after the draw at t and multiple predeclared independent seeds paired across methods. Validate clone and KV restoration against uninterrupted decoding before intervention. Preserve the eight-token branch limit, count truncation and end events separately.
3. Record distribution identity, filtered probabilities, order, sampler state or draw position, letter ranking before sampling, sampled answer and latency locally. Grade after freezing predictions. Report wrong, invalid and unfinished separately. Refit and check decoded row hashes, first hits and portability on disjoint prompt groups before any promotion.

Public tests are synthetic. Rebuilding the bound requires the authenticated private capture, Python 3.12 and NumPy 2.5.5.

```sh
python3.12 -B -m unittest research.screen.test_ud_draw_audit
python3.12 -B -m research.screen.ud_draw_audit "$UD_DEVELOPMENT" | cmp - research/screen/ud-draw-audit-v1.json
```
