# Ultima

[Live results](http://127.0.0.1:5173/#ultima/live/en) · [Tests](http://127.0.0.1:5173/#ultima/tests/en) · [Hypotheses](http://127.0.0.1:5173/#ultima/hypotheses/en) · [Archive](http://127.0.0.1:5173/#archivio/en) · [Common plan](unified-plan.json) · [Resource profile](unified-budget.json)

The experiment asks whether a different decision to end reasoning can preserve correct answers while reducing inference cost. It uses Qwen4 Compact, English prompts, High reasoning and greedy decoding. The installed model stays unchanged. All operations run on classical hardware.

## Reading Ultima

Ultima opens in English. Use the language switch or append `/it` for Italian. The live ranking starts with all 31 versions at zero graded answers. A dash means no measurement or no comparable rank. Graded includes all completed responses. Ranks use the questions shared by the versions with results, once the original has matching answers. Use the panel selector to inspect a single budget. The [H10 pilot](http://127.0.0.1:5173/#archivio/pilot/en) stays in the archive.

The Tests page lists the actual English inputs, subject, input token count (including chat framing), output cap, execution order and grading rules. Its Protocol section links the H4 calibration. Run `python -B benchmark/unified_catalog.py` in the same private environment to rebuild the catalog without inference. The exporter checks token-for-token equality. Only metadata and the local math and Python exercises go into the build. The Vite dev server reads a selected GPQA prompt from the private cache for same-origin loopback requests. It sends no answer key, explanation or generated reasoning.

## Common panels

All 31 configurations run on each panel. The design supersedes the [earlier schedule](ultima-run.json). The 80 pilot outputs stay in History. Every scored answer starts from a fresh request, including the controls. Within a panel each version sees the same English token IDs and answer order. Panel orders rotate and reverse to limit position effects.

| Panel | Questions | Budget | Generations |
|---|---:|---:|---:|
| GPQA Extended short | 11 | 1,024 | 341 |
| GPQA Extended long | 20 | 4,096 | 620 |
| Mathematics | 8 | 1,024 | 248 |
| Python | 8 | 1,024 | 248 |
| Total | 47 | | 1,457 |

GPQA excludes E1–E12 from the earlier pilot, the entire H7 3D fitting block E13–E26 and the H10 development case E29. The long panel uses previous disagreements. The short panel samples other eligible questions with seed 74112. This removes direct calibration overlap. Earlier outcome selection and exposure make both panels exploratory.

## Calibration and controls

- H1, H2 and H3 compare contrast, amplification and an equal blend. The controls include Original, Min, the original 347° rotation, a two-row selective edit and a timer.
- H4 fits four spectral bases on six separate development trajectories at 36 checkpoints each. H5 includes three-row and dense 315, its reflection and three protected variants. H5.1 provides calibration for the H5.2 rows.
- H6 uses 513 states per development question and strict forced-stop outcomes at six fixed times plus peak and trough correlation. Invalid and incomplete responses stay outside the class means. Compare centroid and Fisher directions with whole-question folds.
- H7 includes the two-direction fit, the 3D solution, the 135-constraint Diamond 66 check and a full-state constrained edit using H6 labels. Check constraint signs again after Q8 quantization.
- H8 measures both signs separately on layers 38 and 39 in isolated model copies. It selects a sign per layer to reduce early stop pressure. H9 is one bounded update from H6-B, checked against Original on E1–E4. A rejected update retains the original weights and is recorded as a fallback.
- H10 checks the preceding 512 original margins at most, with Pearson lags 16–128 and at least 64 points of overlap. At the first H2 proposal at or before H1, a correlation of at least 0.5 selects H2. Otherwise H1 applies, including insufficient history. The timer selects H2 before token 200. Sequence digests must match the chosen control.
- H11 is an exploratory state decoder for high vs low correlation. Check held-out discrimination, position, margin and strict answer outcomes separately. H12 searches periods 16–128 and 360 phases during calibration. Shuffled and random planes use matched edit norms before quantization.

## Resource envelope

One process holds the inference lock. The 6,144-token engine context, 64 expert cache entries and greedy stepwise scoring stay fixed. A single token request includes prefill when needed. After each request, the runner idles for its measured duration at the default 50% duty target. Model loading, CPU-side calibration and time inside individual GPU kernels are outside this control. Device utilization can briefly reach 100%. There is no hard RAM quota. Expect roughly twice the request time at this setting, with scheduling overhead additional.

Active time includes request handling, score readback and decision work. The runner records deliberate rest, monitoring overhead and elapsed time separately for each question. Active time is the ranking clock. GPU, swap and pressure samples cover the entire Mac. The runner checks them between requests about every five seconds and releases the engine on critical pressure. The interpretation of the Darwin pressure flags follows [Apple's pressure-level conversion](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/kern/kern_memorystatus_notify.c) and [event definitions](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/event_private.h). Profile changes require a separate measurement series.

The resource strip shows whole-machine readings, including battery state. RAM is an estimate based on anonymous pages, wired pages and physical compressor pages. An idle, visible local dashboard uses a read-only macOS probe. During generation the dashboard reads the runner's telemetry instead. Readings older than three sampling intervals are hidden. Session throughput divides emitted engine tokens by request time plus deliberate rests and includes calibration. Model loading is excluded. It is separate from the per-question ranking clock.

## Reading the results

The live table refreshes every five seconds. All versions use the same stepwise clock. The static-only filter excludes H10 and Timer. The overall table uses the intersection of graded questions across participating versions, including Original. With no common baseline it shows available counts without ranks. The detail table shows all available grades and paired changes. The reference selector changes paired deltas, gains and losses. Ranks always use Original.

1. Prefer versions preserving all original correct answers with no net increase in explicit wrong answers. Order by more correct answers, then fewer losses, explicit errors and format failures.
2. Break ties with efficiency. Within each panel, compute percentage savings from matching totals relative to Original. Weight time by 50%, reasoning tokens by 25% and all emitted tokens by 25%. Renormalize if a denominator is zero. Average panels by the number of shared questions. Equal scores at one decimal share a rank.
3. This display rule was introduced during measurement. The frozen per-panel test still requires zero losses, no increase in wrong answers, at least 15% fewer emitted tokens and 10% less time. Review the 4,096 budget separately. Selected disagreements cannot estimate general GPQA accuracy. Confirm any candidate on new questions.

## Historical pilot on math and Python

| Version | Correct | Invalid | Reasoning tokens | Total tokens | Seconds |
|---|---:|---:|---:|---:|---:|
| H10 | 16/16 | 0 | 3,144 | 3,192 | 78.67 |
| H1 | 16/16 | 0 | 3,144 | 3,192 | 80.42 |
| Original | 15/16 | 0 | 3,705 | 3,753 | 90.82 |
| Timer | 14/16 | 2 | 3,132 | 3,195 | 86.43 |
| H2 | 11/16 | 5 | 3,124 | 3,201 | 81.49 |

Across [math](../public/dimension-ultima-cycle-math.json) and [Python](../public/dimension-ultima-cycle-python.json), H10 selected H1 on every question. Twelve proposals had enough history. Four defaulted to H1. All 16 sequences matched H1, including the recovery on P8. The wall-time difference comes from one run per version. This sample provides no evidence of an incremental benefit from periodicity.

## Other hypotheses

The [offline checks](ultima-cycles.json) include H7 in three dimensions and H12. H7 fails three of fourteen held-out question constraints. All 360 H12 phases predict the same first stop on Diamond 66. The [H7.2 calibration](ultima-h72.json) identifies the Q8 candidate for the separate D66 control.

Related techniques use different interventions. [Contrastive Activation Addition](https://arxiv.org/abs/2312.06681) steers activations with contrastive directions. [ROME](https://arxiv.org/abs/2202.05262) and [MEMIT](https://arxiv.org/abs/2210.07229) edit factual associations. Ultima measures what changes when one closing-token row changes.

## Local operation

Use the isolated [confirmation environment](CONFIRMATION.md) with the private state cache and completed H4 calibration. The dashboard reads snapshots and never starts inference. The new comparison is held for review. After approval, `python -B benchmark/unified.py --run` performs the remaining calibrations and runs or resumes the four panels. The runner checks the frozen inputs, weights and resource profile before scoring. Completed responses survive interruption. The current question restarts. A production build contains a point-in-time copy.

Run `npm test` and `python -B benchmark/test_unified.py` for offline checks. The latter uses synthetic states and local weight reconstruction without model generation.
