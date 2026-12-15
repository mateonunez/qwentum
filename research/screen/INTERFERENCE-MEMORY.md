# P117.v1 · Interference Memory

> This page records the original analysis. See the [subsequent native study](NATIVE-STUDY.md) for measured outcomes and current decisions.

[Italiano](../../docs/it/memoria-interferenza.md) · [Lab](http://127.0.0.1:5173/#lab/future/P117/en) · [Card](../../public/docs/cards/proposal/P117.md) · [Counts and digests](interference-memory-v1.json)

**Decision · hold for independent replication.** When several earlier occurrences of the same text disagree on what comes next, the signs of the hidden state help choose between them. The gain over text is 26 complete blocks across six development prompts. Five prompts improve and one regresses. We have no native speed measurement or evidence of better answers, fewer loops or a learned transition operator. P117 has no worker, benchmark entry or weight edit.

## What was available when choosing

Qwen4 Unsloth UD-IQ3_XXS, llama.cpp on Metal, temperature 1, top-k 20, top-p 0.95 and seed 74112. The [capture](../../benchmark/ud_probe.cpp) stores the 2,048-dimensional input to the output projection **before** drawing token x[t]. Commit x[t] before looking back. Read only h, seq and sample. The [forced branch audit](UD-DRAW-AUDIT.md) is a separate analysis. No forced grades enter P117.

1. In each prompt stop before the first sampled token replaced by the probe. Exclusive ends are 513, 513, 454, 513, 513 and 513. Use zero-based t from 8 through end − 5. The end limits evaluation and never enters a selection.
2. Keep earlier s with x[s] = x[t] and s ≤ t − 4. Every candidate has four known tokens after it, possibly ending at t. Keep all occurrences with the longest matching suffix. Abstain on an empty set.
3. **Text** chooses the latest occurrence. **Signs** packs b[t] = 1[h[t] ≥ 0] into 256 bytes, minimizes popcount(b[t] XOR b[s]) and breaks ties by recency. Copy x[s+1] through x[s+4]. Only then compare to the actual next four tokens. Stop credit at the first mismatch.
4. In D5, after token 149 (one-based), a 13-token suffix also ended at 44, 59 and 105. The agreements are 1,488, 1,848 and 1,520 bits out of 2,048. Only 59 matches all four. Agreement measures similarity and carries no probability calibration.

## What replicated

| Overlapping positions | Count | Text exact | Signs exact | Gains | Losses |
| --- | ---: | ---: | ---: | ---: | ---: |
| All, including abstentions | 2,947 | 219 | 245 | 40 | 14 |
| Tied suffix, different continuations | 889 | 41 | 67 | 40 | 14 |
| t + 128 < end | 2,203 | 153 | 172 | 25 | 6 |
| Remaining positions | 744 | 66 | 73 | 15 | 8 |

1,919 positions have a donor. The sum of consecutive matches rises from 1,669 to 1,810. Net exact changes per prompt are +5, +4, +2, +6, +10 and −1. All temporal splits reuse the same prompts. Windows overlap. The independent implementations check the arithmetic on the same recording. All alternatives below share a search family.

- On 889 ambiguous positions, a correct donor exists in 98. Voting on the first token or full block gets 41, bag overlap 38, aligned matches at up to 32 offsets before the common suffix 44 and state norm 40. Cosine and signs both get 67 with three unique hits each. The 256-bit subsets get 56–71 (mean 64.03 over 32 draws). Freeze any compression before new data.
- Require s ≥ 8 before maximizing the suffix. On 879 ambiguous positions, delaying both keys by 0, 1, 2, 4 and 8 steps yields 67, 53, 45, 41 and 40. Recency gets 40. Before the first repeated eight-token window, signs get 11 of 225, aligned text 8 and recency 6.
- Across 128 within-query permutations, the mean is 33.88 exact (maximum 44). Preserving donor age in bins of 32 raises the mean to 57.73 (maximum 66). Only 351 positions change choice in any age-preserving shuffle. Residual recency effects remain plausible. These are exploratory controls.

## Temporary weights and novel blocks

A causal write occurs only when all four value tokens are committed. Let k be the bipolar sign vector 2b − 1 and e(y) indicate the completed block. Start empty for each prompt.

```text
s = t − 4
M[t] = M[t−1] + e(x[s+1..t]) k[s]ᵀ
scores = M[t] k[t]
```

[The readout](interference_readout.py) computes the exact factored product with sparse value rows. A mean divides by write count. The suffix version masks donors at read time, so it still needs an index. The latest write wins tied scores.

| Readout across all anchors | Exact blocks |
| --- | ---: |
| Global sum / mean | 143 / 214 |
| Global nearest key | 229 |
| Suffix sum / mean | 240 / 240 |
| Single closest suffix key | 245 |
| Use the global mean only on abstention | 250 |

The fallback spends 982 additional checks to save 46 nominal rounds. At most 405 targets have already occurred anywhere in the prefix and 276 are available behind an eligible suffix. The longest repeat available anywhere is 22 tokens. Of 2,542 unseen blocks, 13 could be chained from two pairs with both transitions present (111 if only pair presence matters). Position-wise votes proposed 260 unseen blocks with zero exact hits. The positional oracle can build only four. Recovery and synthesis have different ceilings.

A distinct future experiment could learn a small shared operator U for the query M[t] U k[t] on disjoint development prompts. Freeze rank and loss, compare with identity and a permuted-key fit at matched storage and charge the readout cost. With whole-block values this still cannot output an unwritten block. No such operator has been fitted.

## Price the same amount of work

Starting at 8, count one round and advance by one plus the matching prefix length. At the final eligible anchor this can overrun the anchor range. The original proxy gives 2,294 text rounds and 2,249 binary rounds, a reduction of 45 (1.96%). Binary uses 1,028 singles and 1,221 checks, 886 matching nothing. The nominal break-even check price against serial is (2,947 − 1,028) / 1,221 ≈ 1.572 steps before overhead.

Charge residual tail positions at one step each. The horizon now covers the same 2,971 positions including the initial anchor of each trace. Text uses 2,315 rounds and signs 2,271, saving 44 (1.90%). This accounting exercise counts committed input positions. The native decoder must also account for the final draw and termination.

```text
cost = singles + checks × c + incomplete checks × r + positions × k
```

Here c is the price of checking a proposed block, r is the additional rollback price on any mismatch and k is incremental key work per position (zero for text). The [Lab](http://127.0.0.1:5173/#lab/future/P117/en) varies these hypothetical prices. For suffix ≥ 1 and zero overhead, signs cost 1,050 + 1,221c and break even with serial near c = 1.573. At c = 1 the margin over recency permits less than 44 / 2,971 ≈ 1.48% of one step per position. At c = 1.5, increasing the minimum suffix to two reduces the binary cost from 2,881.5 to 2,708 versus 2,723 for text. The cheapest text option across both rules and all four thresholds is a retrospective sensitivity check. Freeze rules before evaluation.

## What would justify a native trial

The [serial bridge](../../benchmark/metal_decode.cpp) samples one token at a time. The development probe reads the last projection input, potentially transferring 8,192 bytes to retain 256. At 4,096 positions, keys alone take 1 MiB. Capturing every committed row of a speculative batch, including accepted draft tokens, needs its own check. The [pinned llama.cpp API](https://github.com/ggml-org/llama.cpp/blob/b13267/include/llama.h) allows a failed partial sequence removal. Function availability alone cannot establish safe rollback for this model.

1. With separate authorization, first verify all batch logits and branch restoration on disposable states. Feed the committed input followed by the four proposed tokens. Read each target distribution in order. Preserve the serial sampler stream through the first different token or the bonus token after full acceptance. Discard tentative state beyond the accepted prefix, restoring and replaying if necessary. Commit only verified keys. Test end tokens, context boundaries, every rejection offset and sampler state. Reject a single token, hash or stop mismatch.
2. On new prompt groups and seeds, compare serial, locked text and signs with matched budgets, warmups and alternating order. Price prefill, capture, packing, indexing, sampling, verification, rollback, peak memory and setup. Require at least 10% lower end-to-end active time than serial and a gain over the best frozen text comparator. Repeat on independent groups. Preserve all failures.
3. Keep answer quality, repetition, sequence identity and timing separate. No enrollment follows from a replay.

## Related work

[Oilbird](https://arxiv.org/abs/2608.03839) combines text and state retrieval with a cross-request pool. P117 uses one prompt, sign bits at the output head and one chain. [DICE](https://arxiv.org/abs/2611.27891) shares sampling randomness. Our selector receives no future draw. [The Budget Decides the Drafter](https://arxiv.org/abs/2612.04869) motivates matching proposal and verification budgets. [Linear Transformers Are Secretly Fast Weight Programmers](https://arxiv.org/abs/2102.11174) motivates the outer-product control. These comparisons supply design context. The evidence here comes from the local replay.

## Reproduce

Public checks need no model. Rebuilding the aggregate additionally requires the authenticated private capture directory in UD_DEVELOPMENT, Python 3.12 and NumPy 2.5.5. The CLI writes aggregates to stdout only.

```sh
node --test research/screen/interferenceMemory.test.js
python3.12 -B -m unittest research.screen.test_interference_memory research.screen.test_interference_controls research.screen.test_interference_readout research.screen.test_interference_study
python3.12 -B -m research.screen.interference_study "$UD_DEVELOPMENT" | cmp - research/screen/interference-memory-v1.json
```
