# Future-Weight Programming · Native development study

[Italiano](../../docs/it/studio-nativo.md) · [Aggregate evidence](native-study-v1.json) · [Locked policy](convergence-plan-v1.json) · [P118](http://127.0.0.1:5173/#lab/future/P118/en) · [P117](http://127.0.0.1:5173/#lab/future/P117/en)

**Development only.** This study uses Qwen4 Unsloth UD-IQ3_XXS, llama.cpp b13267, 31 layers on Metal, temperature 1, top-k 20 and top-p 0.95. All six question groups were already exposed. Replicates with different seeds share a question. No GPQA grade, frozen row or promotion threshold changes.

## 1 · Does the sampler change the calibration target?

The [original audit](UD-DRAW-AUDIT.md) predicted sensitivity to restarting the random stream. In r2, uninterrupted and restored runs matched on the natural prefix, state digest, sampled tokens, filtered distributions and termination through the control horizon. Each of the 35 eligible prefixes uses the same post-CLOSE distribution for all five branches. One of 36 fixed checkpoints stays missing after a token substitution. A branch ends at termination or eight tokens. Truncation is a separate flag and can overlap a grade.

| Stream after CLOSE | Correct | Wrong | Invalid | Unfinished | Truncated |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reset 74112 | 14 | 16 | 5 | 0 | 2 |
| Clone after draw t | 18 | 12 | 5 | 0 | 2 |
| Independent 74115 | 13 | 20 | 2 | 0 | 2 |
| Independent 74116 | 14 | 19 | 2 | 0 | 2 |
| Independent 74117 | 15 | 14 | 6 | 0 | 3 |

The clone uses draw t+1. Against reset, the first token changed in 32/35 and the grade changed in 22/35, including 11 correct answers gained and seven lost. Of the 28 direct letter starts, 26 changed first token. All 14 predicted changes occurred, with ten grade changes among them. Only 9/35 grades stayed constant across all streams. These are paired diagnostics on short branches.

**Post-selection sensitivity.** Hold the five chosen positive targets fixed. The sixth prompt had no target. The reset column is selected by construction. The last column requires correctness in all five conditions at the same target.

| Original schedule | Reset | Aligned | 74115 | 74116 | 74117 | All five |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| H16, H16.2, H16.3, H29 | 5 | 2 | 1 | 1 | 2 | 1 |
| H37 | 5 | 1 | 1 | 1 | 2 | 0 |
| H31 | 5 | 1 | 1 | 1 | 1 | 0 |

**Decision.** Preserve r1 as a common-random-number comparison. Before fitting another schedule, mask substituted history and challenge selected targets with the aligned stream and independent draws. Four of the 35 checkpoints were correct on all five draws. Selecting them retrospectively would require a new protocol and fresh groups. This audit cannot identify the cause of an individual GPQA error.

## 2 · P118.v1, Semantic Freeze

The [replay](SEMANTIC-CONVERGENCE.md) precedes this test. Six groups × seeds 74112–74114 produced 18 natural answers and 72/72 reached branches. Each path shares a 4,096-token cap with its prefix. A branch injects CLOSE, then resumes from the cloned sampler. The first qualifying read at 32, 64, 128 or 256 decides the exit. Abstentions retain Original. Keys only grade the result. Option matching requires one explicit, unambiguous choice in the same prompt. Ambiguous cases remain unknown. Unknown choices stay in the denominator.

| Rule | Exits | Correct | Wrong | Invalid | Unfinished | Gained | Lost | Emitted saved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 0 | 6 | 3 | 0 | 9 | — | — | 0 |
| Semantic Freeze | 4 | 7 | 3 | 0 | 8 | 2 | 1 | 7,820 |
| Without orthogonal motion | 4 | 7 | 3 | 0 | 8 | 2 | 1 | 7,820 |
| Equal-rank random plane | 5 | 5 | 5 | 2 | 6 | 1 | 2 | 14,719 |
| Time | 4 | 5 | 5 | 0 | 8 | 0 | 1 | 8,540 |
| Confidence | 4 | 6 | 4 | 0 | 8 | 1 | 1 | 5,712 |
| Margin | 4 | 6 | 4 | 0 | 8 | 1 | 1 | 5,712 |

The last three controls match the number of exits at each checkpoint retrospectively. Semantic Freeze triggered twice at 32, once at 64 and once at 128. Of four exits, one kept a correct answer, one corrected a wrong answer, one completed an unfinished response correctly and one replaced a correct answer with a wrong one. Continuing rescued that error. An oracle that could pick any correct branch after grading would cover 12/18. It cannot serve as an online policy.

**Decision.** Hold P118. The paired total fell from 44,401 to 36,581 emitted tokens (17.6%). Dropping the highest-saving group still leaves 3,759 tokens saved. The rule fails both the no-loss and no-wrong-exit requirements. Removing orthogonal motion changes zero of 18 decisions. Retain the simpler control for any new study. The 2,432.631 seconds collected across all branches and natural paths do not measure deployed savings. Reopen only for a new causal rule on fresh groups with full cost accounting and a separate repeat. The exact track has a different endpoint.

## 3 · P117.v1, Interference Memory

A single development question with seed 74112 compares serial decoding, text retrieval, binary sign retrieval and serial decoding again. This is a feasibility test. It includes prompt processing, state capture where enabled, lookup, verification, restoring rejected batches, replay and output sampling. Model loading is excluded. The [six-trace replay](INTERFERENCE-MEMORY.md) remains a separate experiment.

| Path | Emitted | Seconds | Checks | Zero accepted | First different index |
| --- | ---: | ---: | ---: | ---: | ---: |
| Serial | 2,904 | 158.121 | — | — | — |
| Text | 3,861 | 597.030 | 2,149 | 1,564 | 43 |
| Signs | 4,096 | 635.971 | 2,157 | 1,418 | 43 |
| Serial repeat | 2,904 | 99.088 | — | — | Identical |

The two serial streams and the corresponding P118 original agree. Both speculative streams first depart at zero-based index 43, on the first draw of the fifth speculative batch. Replaying only the shared prefix shows a unique longest-suffix donor for all five checks. A sign tie-break could not yet influence that choice. The precise numerical cause of the mismatch is unknown. Different emitted paths and the spread of serial times preclude a speed claim.

**Decision.** Reject this exact decoder. Retain the retrieval question separately. Before another native evaluation, compare single-step and batched filtered distributions on the same prefix before and after restoring the cache. Verify the entire sequence and stop against serial, beat the text control and save at least 10% net time on new groups and an independent repeat.

## Reproduction and limits

The [native bridge](../../benchmark/ud_research.cpp) and [collector](../../benchmark/ud_research.py) store private observations under a study digest. The [reader](../../benchmark/ud_research_summary.py) verifies the completed receipt and reproduces the aggregates from sealed packets. It separately audits the original schedules and the first mismatch. Public files contain aggregate measures and digests only. Serving the Lab does not load a model.

Public checks use the saved counts and synthetic fixtures.

```sh
node --test research/screen/nativeStudy.test.js
python3.12 -B -m unittest research.screen.test_native_receipts
```

Local reproduction requires the original private environment, inputs, sampling records and binary. Both commands are read-only and do not run inference.

```sh
python3.12 -B benchmark/ud_research.py --replay
python3.12 -B benchmark/ud_research_summary.py | cmp - research/screen/native-study-v1.json
```
