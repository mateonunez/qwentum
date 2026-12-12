# Does an earlier stop preserve correct answers?

[Italian dashboard](http://127.0.0.1:5173/#benchmark/confirmation) · [English dashboard](http://127.0.0.1:5173/#benchmark/confirmation/en) · [Preregistered local plan](confirmation-plan.json) · [Measurements](../public/confirmation.json) · [Audit](../public/confirmation-audit.json)

## Read the comparison

Each column in the matrix represents one question. Select a column to compare the letter, output tokens and request duration. The reasoning filter includes any matched question with a change in tokens before the first reasoning close, even if the answer is unchanged. For unfinished responses it counts the observed reasoning prefix. Each delta subtracts the original count, with percentages relative to that count. The table still uses all emitted tokens for the frozen decision. The score table uses only questions completed by all three versions. All statuses enter the denominator. A correct answer after a timeout or format failure is a new delivery. A wrong letter that becomes correct is a fix. A loss is any previously correct answer that no longer scores. A change between two wrong letters also enters the longer follow-up.

We test two single-row edits against the local Qwen4-35B-A3B Compact control described in [Efficiency](EFFICIENCY.md). In the output projection let C close reasoning and O open it. H1 uses 1.5C − 0.5O. H2 scales C by 1.645629616 before rounding the block scales, matching H1's norm within 0.1%. Each variant changes the same 2,176-byte row. Both operations are classical. The layer 39 matrix is identical throughout. The installed model stays untouched.

## Frozen comparison

- **Primary** · GPQA Extended E13–E96, 84 English questions disjoint from E1–E12, Main and Diamond under normalized text matching. Each answer position occurs 21 times. Source and attribution are in [Efficiency](EFFICIENCY.md). All versions use greedy High reasoning with 1,024 new tokens. A scored delivery requires one reasoning close followed by an unambiguous A–D answer and a natural end. There is no forced answer.
- **Order** · Six blocks of 14 questions cover all six orders of the three versions. One isolated local process at a time, no prompt cache. Time covers prefill and generation at the private pipe, excluding model startup and warm-up. The runner checks hashes of all 248,319 unedited first-position logits for every matched question.
- **Decision** · An edit must preserve every originally correct answer, match or exceed the original score, save at least 15% of emitted tokens and 10% of request time, and have a positive lower bound on token savings. Savings are one minus the ratio of sums. A paired percentile bootstrap resamples whole questions 20,000 times with seed 20261212. The 95% intervals are per edit. They do not measure machine drift or provide a simultaneous guarantee across edits.
- **Longer reasoning** · [All disagreements](../public/confirmation-long.json) are run again on every version with a cap of 4,096. This selected subset diagnoses dependence on the token cap. Its accuracy cannot be projected onto all 84 questions.
- **Transfer** · [Sixteen local exercises](confirmation_tasks.py) include eight math and eight Python questions with balanced letters and computed keys. The [separate comparison](../public/confirmation-transfer.json) uses the original cap. It is exploratory. The two secondary tests each use one fixed order, so their latency measurements are descriptive.

## Reproduce locally

Use an isolated copy with the private GPQA cache, existing pilot, identical model and toolchain described in [Efficiency](EFFICIENCY.md). Use a fresh output directory layout without completed confirmation snapshots to measure again. With existing snapshots the runner verifies the frozen plans and skips completed generations. Never pool follow-up results into the primary estimates.

```sh
python benchmark/confirmation.py
python benchmark/confirmation_followup.py
npm test
npm run build
```

The Vite development page polls the live JSON every five seconds until completion. The static build contains the snapshots at build time. The public files omit GPQA prompts, answer keys and reasoning text.

## Exploratory midpoint

After 42 matched triples, H1 was below the token target and H2 showed format failures. We fixed a [midpoint plan](confirmation-blend-plan.json) before any version started E69–E96. H3 decodes the two edited Q8 rows, averages the vectors with equal weights, then quantizes once. Run `python benchmark/confirmation_blend.py` after the other measurements. It runs a new unedited control and H3 on those 28 items, reversing their order halfway. It also checks the repeatability of the earlier control. H3 must meet the primary thresholds and produce no invalid responses. This exploratory comparison overlaps the last 28 items of the primary run. It is not independent external validation.

## Selective stopping hypothesis

[Open the projection](http://127.0.0.1:5173/#benchmark/selective/en) · [Data](selective.json) · [Development replay](../public/selective-replay.json)

An analogy with constructive and destructive interference suggests a testable question. Can one fixed vector suppress stopping early and promote it later? C and O are the 2,048-dimensional closing and opening output rows. Only the closing row is replaced. H1 adds a contrast. H2 checks how much scaling alone explains. For a state h at token t, the change in its closing score is (C′ − C) · h. The state changes with the prefix, so the sign can change even with fixed weights.

Solve two linear equations for C′ = aC + bO. On Diamond 66 require a shift of −1 at token 0 and +2 at token 686. The result is a = 1.100160893 and b = −0.461647876. On Main 138 the four predicted changes are −0.28, −0.19, +0.65 and +2.25. Only these two traces have positive middle-probe changes. Both finished correctly, but one supplied the calibration targets and the other four hit the cap. This does not distinguish a mature correct answer from a confident wrong one.

The [projection script](selective.py) checks 24 recorded states before quantization. No stop decision flips there. Q8 reconstruction changes 2,044 of 2,048 decoded values, with 0.61% relative vector error. The [replay](selective_replay.py) tests intervening positions on all six original development questions. The results are exploratory and excluded from every confirmation score.

## Primary result · December 12, 2026

| Version | Correct | Wrong | Limit | Format | Reasoning tokens | Total tokens | Request time |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original | 22 | 7 | 55 | 0 | 67,217 | 67,326 | 1,561.68 s |
| H1 | 24 | 19 | 41 | 0 | 58,359 | 58,522 | 1,368.00 s |
| H2 | 24 | 19 | 31 | 10 | 54,464 | 54,957 | 1,310.57 s |

H2 met the frozen criteria. Its total token reduction was 18.4% (paired interval 12.9% to 24.4%) and elapsed request time fell 16.1%. H1 saved 13.1% (8.3% to 18.5%) and 12.4% in time. Neither version lost an original correct answer. The only two additional correct answers, E23 and E39, both came from timeouts. Neither edit repaired an explicit wrong letter. Each yielded twelve new wrong letters. If one wrong answer costs more than one sixth of the benefit of a correct answer relative to no valid delivery, both lose utility on this sample even before any extra cost for format failures. This comparison assumes equal costs for timeout and invalid format.

The observed efficiency improvement therefore supports earlier delivery under a cap. It does not establish a general accuracy improvement. Compare the follow-ups separately and see the [spectral hypothesis](SPECTRAL.md).

## Review boundary

Stop after the 4,096-token replay. The 16-task transfer panel, H3, the selective replay, H4 and H5 have no measured generation results. The local reports mark them paused pending review. Viewers can follow the running phase or pin an individual phase. The choice, filter and selected question survive a reload within the same tab.

## Possible second baseline

The [ISTA-DASLab model card](https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF) describes another quantization of Qwen4-35B-A3B. IQ3_XXS is 15.54 GB. Its recommended BF16 n-gram table adds 40.96 GB. The 21.76 GB Q8_0 alternative has no reported evaluation in that card. ISTA reports 87.54 on GPQA Diamond with xhigh and the BF16 table. That score does not describe this High, capped GPQA Extended comparison.

The local Strata 0.1.77 catalog excludes these GSQ builds on Metal. [Upstream llama.cpp added Qwen4 support](https://github.com/ggml-org/llama.cpp/pull/33626). Local compatibility with the exact bundle remains untested. The [ISTA tensor allocation](https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF/blob/main/tensor-allocation/Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS.rco-allocation.txt) uses Q6_K for output.weight. The current Compact Q8_0 offsets, reader and encoder cannot be reused. For a future comparison, establish unmodified scores first. Then validate an independent row codec and run an identity round trip before any edits. If the engine and n-gram precision change, report the comparison as a whole-system change.

## 4,096-token replay · December 12, 2026

All 24 disagreements came from cases where the original reached 1,024 tokens without closing. The [matched replay](../public/confirmation-long.json) used 72 fresh generations. These scores apply only to that selected subset.

| Version | Correct | Wrong | Limit | Format | Reasoning tokens | Total tokens |
|---|---:|---:|---:|---:|---:|---:|
| Original | 0 | 3 | 21 | 0 | 89,755 | 89,770 |
| H1 | 3 | 16 | 1 | 4 | 24,480 | 24,655 |
| H2 | 2 | 12 | 0 | 10 | 15,284 | 15,668 |

Both edits retained E23 and E39. H1 additionally delivered E29 correctly after 1,830 total tokens. H2 produced two stop markers and an invalid delivery after 550. The original still ran out at 4,096. Repeated stops occurred in 3 of 4 invalid H1 outputs and 9 of 10 invalid H2 outputs. The longer budget did not repair H2's format failures. Inspect [the paired audit](confirmation-long-audit.json).

### Review priorities

- H3 remains a low-cost diagnostic. On E69–E96 both existing edits scored 6 correct like the control, with 8 wrong versus 2. Passing the speed threshold alone would offer weak evidence of a better tradeoff. Check format and new wrong answers separately.
- H4 has no measured advantage for Riemann frequencies. Retain the three ordinates as a control. Compare the adaptive frequencies and a direct state edit against a zero edit on withheld questions before any larger generation study.
- H5 produces genuinely distinct bytes along one free direction in the three-row construction. A matched reflection isolates which side of that line matters. Require changes in delivered answers or cost to justify a wider sweep. The six-question, 315-token observation is exploratory.

### Colibrì as an observation tool

[Colibrì's Qwen4 notes](https://github.com/justvugg/colibri/blob/3f367b9bd0b426db1856948c0df94219e1b1a0b7/docs/qwen38.md#qwen4-35b-a3b) document the ISTA IQ3_XXS and Q8_0 n-gram bundle. The [backend list](https://github.com/justvugg/colibri/blob/3f367b9bd0b426db1856948c0df94219e1b1a0b7/README.md#apple-silicon) does not establish a Qwen4 Metal path on this Mac. The [sampling dump](https://github.com/justvugg/colibri/blob/3f367b9bd0b426db1856948c0df94219e1b1a0b7/c/qwen38.c#L1253-L1259) stores float32 vocabulary logits. The [CPU projection](https://github.com/justvugg/colibri/blob/3f367b9bd0b426db1856948c0df94219e1b1a0b7/c/qwen38_core.h#L6283-L6305) exposes the final mixed state before the output matrix. The existing activation dump is for routed expert inputs. Instrumenting the final state would take 8 MiB per 1,024 sampled positions compared with 970 MiB for all logits. That is a storage estimate. First verify identical greedy output with instrumentation on and off, disable speculative decoding, and check reconstructed scores against the engine. No installation or model switch was performed.
