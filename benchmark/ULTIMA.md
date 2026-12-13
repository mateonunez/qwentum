# Ultima

[Live results](http://127.0.0.1:5173/#ultima/live/en) · [Tests](http://127.0.0.1:5173/#ultima/tests/en) · [Hypotheses](http://127.0.0.1:5173/#ultima/hypotheses/en) · [Archive](http://127.0.0.1:5173/#archivio/en) · [Common plan](unified-plan.json) · [Resource profile](unified-budget.json)

The experiment asks whether a different decision to end reasoning can preserve correct answers while reducing inference cost. It uses Qwen4 Compact, English prompts, High reasoning and greedy decoding. The installed model stays unchanged. All operations run on classical hardware.

[Active GPQA schedule](#focused-gpqa-long) · [H33 coverage screen](H33.md) · [Home · Screening and qualification](HYPOTHESIS-PIPELINE.md)

## Reading Ultima

[Home](http://127.0.0.1:5173/#home/live/en) follows the same validated reports every five seconds. Choose a benchmark to stay on that panel. Click a question cell to inspect it, use arrow keys to move and select **Follow** to resume tracking. A click or tap pins the tooltip. Escape, a second click or a click elsewhere dismisses it. **Saved** filters to questions with matching local sequences. Copy an answer link to reopen that cell, for example [H33.1 on E32](http://127.0.0.1:5173/#home/long/E32/H33.1/en). The link contains identifiers only. Throughput divides charged generated tokens by active seconds. Elapsed time also includes pauses and monitoring.

H33 first reproduces H16.3 on the full panel. A replay marker reports cursor progress. It contributes no H33 grade. The five strategies then share verification requests and publish five decisions together for each question. During this second pass Home displays the recorded base trace when available, the latest five outcomes and each strategy's additional charges. These probes do not stream a second reasoning transcript. Only final decision rows count toward the ranking.

Ultima opens in English. Use the language switch or append `/it` for Italian. Below live reasoning, inspect individual questions, then the ranking and comparison plan. The Short ranking covers all 59 versions. Long covers 35 versions. The combined comparison uses their intersection by name. A dash means no measurement or no comparable rank. Graded includes all completed responses. The estimate follows the current version while the table ranks completed runs. Use the panel selector to inspect a single budget. The [H10 pilot](http://127.0.0.1:5173/#archivio/pilot/en) retains its historical ordering in the archive.

The Tests page lists the actual English inputs, subject, input token count (including chat framing), output cap, execution order and grading rules. Its Protocol section links the H4 calibration. Run `python -B benchmark/unified_catalog.py` in the same private environment to rebuild the catalog without inference. The exporter checks token-for-token equality. Only metadata and the local math and Python exercises go into the build. The Vite dev server reads a selected GPQA prompt from the private cache for same-origin loopback requests. The prompt endpoint omits the answer key and reference explanation.

### Local live reasoning

The local dashboard pairs the model letter with the expected letter for the displayed panel, question and budget, including history. The independent `/__ultima/answer-key` read uses the same loopback and same-origin checks as the prompt viewer. The catalog exporter checks both prompt order and target hashes before writing the private key under `.bench-cache`. No keys are added to public assets, generated prompts or the preview stream. Missing keys and ambiguous model choices display a dash. Only the runner grades answers.

The development dashboard can display the generated text before the first `</think>`, then the model's answer. It counts reasoning tokens against the overall output budget. A close marks a generation event. The benchmark grades the answer separately. Select **Question** to see the local prompt alongside the text. Scrolling up or pausing freezes only the display. History recalls the previous completed generation observed by this tab. The focus view closes with Escape.

The runner sends selected output IDs after the first token, every six tokens and at the end. A nonblocking Unix socket in the private cache connects to the Vite server, which verifies the local tokenizer digest and decodes the text. The stream uses a separate same-origin loopback endpoint with caching disabled. The dashboard renders the text literally. The [local history store](../server/history.js) can save complete Short and Long token sequences in `.bench-cache/response-history/` with a lane, question and sequence digest. These IDs can reproduce the response, so treat them as private text. Public reports and static builds omit this history. Collapsing the panel or hiding the tab disconnects its feed. After a disconnect, the runner can send the current prefix again. Earlier generations cannot be reconstructed from their hashes.

Streaming began with H16.3 on Short. The existing active clock still includes in-question sends. **Send** shows cumulative runner-side serialization and transport time through the preceding update, excluding server decoding, rendering and indirect machine load. The final notification is outside the question timer. The five-second dashboard refresh and 128-token progress checkpoints remain independent. Timing comparisons with earlier arms are exploratory. Confirm speed claims with matched runs under identical viewing conditions.

## Original common panels

The frozen design specified 31 configurations per panel. Math and Python are deferred pending task selection. The design supersedes the [earlier schedule](ultima-run.json). The 80 pilot outputs stay in History. Every scored answer starts from a fresh request, including the controls. Within a panel each version sees the same English token IDs and answer order. Panel orders rotate and reverse to limit position effects.

| Panel | Questions | Budget | Generations |
|---|---:|---:|---:|
| GPQA Extended short | 11 | 1,024 | 341 |
| GPQA Extended long | 20 | 4,096 | 620 |
| Mathematics | 8 | 1,024 | 248 |
| Python | 8 | 1,024 | 248 |
| Total | 47 | | 1,457 |

GPQA excludes E1–E12 from the earlier pilot, the entire H7 3D fitting block E13–E26 and the H10 development case E29. The long panel uses previous disagreements. The short panel samples other eligible questions with seed 74112. This removes direct calibration overlap. Earlier outcome selection and exposure make both panels exploratory.

## Adding a hypothesis

Keep the 31 common configurations and graded answers frozen. [Short supplements](SHORT-QUEUE.md) added exploratory comparisons on the same 11 questions. The original Long schedule included all 19 additional versions. For confirmation, give a follow-up its own plan and run the new variant alongside fresh controls on unseen questions with matched prompts, token budgets, decoding settings and resource profile.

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

GPQA Long switched to `--no-pacing` after eight H12-R results through E57. The first unpaced measurement is E64. The snapshot records the boundary and prior question IDs in `pacingChange`. Resumes retain the new duty target. Report the two timing series separately when interpreting speed differences, including active time. The power supervisor still stops on loss of AC or at 10% battery and resumes on AC at 70% or above starting with the handoff from Original to H16.1. Critical memory pressure still stops the run for inspection.

After the first 60 Long measurements the operator moved Original immediately after H12 and before H11 to compare repetition on the same questions. The frozen plan retains its initial order. The live snapshot records the execution amendment in `longOrderChange`, including the hashes of the plan, weights and completed H12 group. A local request in `.bench-cache/ultima-long-original-after-h12.json` can only introduce this amendment at that boundary. Subsequent resumes validate the recorded order and skip each graded row. The timing comparison is subject to order effects.

The [second order amendment](long-promotion-v1.json) advances the top three from the complete Short ranking into the gap between Original and H11. The reference is Original, across all 59 versions on 11 shared questions. H16.1, H31 and H31.1 each scored seven correct and four wrong. The latter two produced identical token sequences on Short. The main worker writes the 60 Long measurements into the existing supplement slots, under the same inference lock. The schedule resumes at H11 and skips the promoted answers in the later pass. A digest ties the promoted rows to the four completed arms. The full primary and joint audits still run. This earlier scheduling change preserved the original target of 1,180 Long evaluations.

During promotion, the supplement stores a separate `repeatChecks` diagnostic keyed by arm, question and sequence hash. It scans the completed reasoning tokens for the longest contiguous periodic span of at least 128 tokens and three whole copies. Offsets start at zero. A partial last period contributes to length only. The scan starts after timing and grading. Original coverage depends on which local previews could be re-encoded and matched to the saved token hash. Missing observations stay missing. A loop-free stop can still be wrong. No diagnostic drives decoding or ranking.

The local preview flags a contiguous repeated suffix of at least three copies spanning at least 128 Unicode code points with letters or numbers. This is a display diagnostic only. The Long comparison separately checks the SHA-256 digests of complete generated token sequences for every graded Original/H12 pair, including unfinished answers. Equal answers or lengths alone are insufficient. Agreement on a repeating output establishes that the H12 change was unnecessary for that instance. Isolating quantization would require matched runs with a different precision.

Active time includes request handling, score readback and decision work. The runner records deliberate rest, monitoring overhead and elapsed time separately for each question. Active time is the ranking clock. GPU, swap and pressure samples cover the entire Mac. The runner checks them between requests about every five seconds and releases the engine on critical pressure. The interpretation of the Darwin pressure flags follows [Apple's pressure-level conversion](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/kern/kern_memorystatus_notify.c) and [event definitions](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/event_private.h). Profile changes require a separate measurement series.

The resource strip shows whole-machine readings, including battery state. RAM is an estimate based on anonymous pages, wired pages and physical compressor pages. An idle, visible local dashboard uses a read-only macOS probe. During generation the dashboard reads the runner's telemetry instead. Readings older than three sampling intervals are hidden. Session throughput divides emitted engine tokens by request time plus deliberate rests and includes calibration. Model loading is excluded. It is separate from the per-question ranking clock.

The macOS probe reads IOKit, Mach and sysctl in process. Only unavailable metrics fall back to command-line tools. RAM uses the kernel page size even when Python runs under Rosetta. The runner samples at the first request boundary after five seconds, so model loading and long requests can extend the interval. Report writing also counts toward monitoring time.

## Focused GPQA Long

On 13 December 2026, [gpqa-focus-v1](gpqa-focus-v1.json) superseded the unfinished Long schedule. Short retains all 649 scores. Long now compares 35 versions on the same 20 questions at 4,096 tokens. The manifest pins the four historical reports by SHA-256 and keeps 440 scores from 22 complete versions. The [continuation](../public/dimension-gpqa-focus-v1.json) adds 260 decisions in this order.

1. H16.3, H29, H37, H7.3, H16, H16.2, H25.3-E.
2. H33.1, H33.3, H33.4, H33-Top2 and H33-Review share a replay per question.
3. H36 uses the H33.1 verification results where its trigger fires.

The dashboard lists 24 deferred versions. Two H4-D answers on E32 and E33 remain archived outside the ranking. This leaves 478 fewer decisions to collect than the previous schedule. Shared replays mean that decision counts differ from physical model calls. This exploratory selection uses earlier results. Keep each panel's sample size visible and require independent confirmation for any claim of improvement.

The charge supervisor selects `gpqa_focus.py` and resumes at the first missing answer under the exclusive GPQA lock. The legacy runner refuses to write the archived panel. A successful handoff requires a completed 700-answer audit, a matching receipt after normal worker exit and a free lock. Each successor validates the completed controls before inference.

## Post-Long supplements

The three supplements have separate results and add 248 decisions across both budgets.

| Batch | Variants in order | Short | Long | Generated token ceiling |
| --- | --- | ---: | ---: | ---: |
| [gpqa-temporal-v1](gpqa-temporal-v1.json) | H16.4, H16.5 | 22 | 40 | 186,368 |
| [gpqa-temporal-v2](gpqa-temporal-v2.json) | H31.2, H31.3, H31.4 | 33 | 60 | 279,552 |
| [gpqa-temporal-v3](gpqa-temporal-v3.json) | H38-C, H38.1, H38.2 | 33 | 60 | 279,552 |

Each supplement uses all 11 Short IDs at 1,024 tokens before all 20 Long IDs at 4,096. Short performance cannot prune Long. The existing prompts, choices, greedy High settings, engine and static matrix are checked again. Only the Q8 closing row varies. The builder checks 21 discrete strengths on six development traces. Four of 30 transitions carry a nonzero correctness change. These exploratory results require independent replication.

The session-local `temporal_schedule.py` waits for successful supervisor exit, selection status, all Long components and free locks. The worker verifies hashes, all 59 Short and 35 Long versions, paired control rows and grading before model use. V2 additionally requires the V1 completed panel seals and a hash receipt written after a zero worker exit. Power and memory guards remain in effect. The scheduler stops on worker error and never launches transfer tasks. A logout or reboot ends the session jobs. An authorized resume uses the same supervisor and skips graded questions.

Only comparisons with Original determine the frozen gates. Use H16.1 and H31 to measure incremental changes, and compare the mixed direction against position alone within each family. Read paired 95% bootstrap intervals and the range of net correct answers after dropping one question at a time. E44 and E49 are descriptive checks. H31.4 flags wrong answers that use less reasoning than H31 on the same question.

The separate session job `local.qwentum.gpqa-temporal-v3` runs `temporal_schedule.py --after-v2`. It waits for the previous supervisor to release its lock, checks both clean-exit receipts, then follows the same charge and exclusive inference guards. Its worker verifies both predecessor panels against the original GPQA checkpoints before scoring. Math and Coding require separate review after all three batches.

[H38](../research/H38-interference.md) mixes the H7.2 and H7-3D directions into H31 with the same protection as H31.1. Compare H38.1 to the fixed H38-C mixture and the reversed H38.2 signal. For each matched prompt, subtract H38-C's initial stop logit from each signed variant. Count strictly opposite shifts only when all three non-CLOSE hashes match. Zero is a tie. The diagnostic measures how the initial signal changes. A quality gain requires paired answer evidence and independent replication. If the fixed mix matches or wins, give no credit to conditioning. Retrospective routing stays outside the queue.

## Reading the results

The live table refreshes every five seconds. All versions use the same stepwise clock. The static-only filter excludes H10 and Timer. The reference selector changes paired deltas, gains and losses. Ranks always use Original.

For a single panel, a version joins the ranking after answering every question. Ranking requires a completed Original and at least one completed variant. The estimate compares the current version with completed versions on just the questions it has answered. Partial results never change the sample behind existing ranks. The overall ranking starts with the first panel's standings. Each subsequent panel enters the overall totals once every selected version finishes that panel. Graded and the question grid continue updating throughout.

1. Sort by fewer correct answers lost relative to Original, then more correct answers, then fewer combined timeouts and format failures. Changing a wrong answer to a timeout cannot improve the rank.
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

For the active schedule, use the charge supervisor and the [focused GPQA Long](#focused-gpqa-long) handoff. The instructions below document the original schedule only.

When an operator requests a hold before GPQA Long, the local `.bench-cache/ultima-before-long.hold` file binds the hold to the current plan and weights. Ordinary `--run` leaves the experiment idle. After the operator gives the go-ahead, use `--run --resume-long` in the same environment. This checks that the primary Short panel finished and the remaining panels are untouched. The queue checks all prior batches before handing off to Long.

Use the isolated [confirmation environment](CONFIRMATION.md) with the private state cache and completed H4 calibration. The dashboard reads snapshots and never starts inference. After approval, `python -B benchmark/unified.py --run` verifies the cached fits and resumes the outstanding GPQA comparisons. The runner checks the frozen inputs, weights and resource profile before scoring. Completed scored responses survive interruption. The current question restarts. The H9 calibration saves its decision after all eight responses have been evaluated. An interrupted H9 check repeats those eight responses. A production build contains a point-in-time copy.

Run `npm test` and `python -B benchmark/test_unified.py` for offline checks. The latter uses synthetic states and local weight reconstruction without model generation. Run `python -B benchmark/test_system_sample.py` for telemetry checks with the Python standard library.

## Historical GPQA continuation · 12 December 2026

The original four-panel manifest remains a provenance record. The original continuation covered GPQA only. The first 50 versions contributed 550 Short answers. [Long v1](long-extension-v1.json) pairs those versions on 20 different questions, up to 4,096 generated tokens. The 31 primary and 19 supplemental versions retain their original storage indices. The two order amendments above move Original and the three Short leaders forward. The 620 primary answers and [380 additional answers](../public/dimension-long-extension-v1.json) share one runner, profile and grading method. Only the view joins them. Time comparisons can still reflect block order.

`benchmark/long_extension.py` checks the 550 Short rows, labels, Q8 and matrix identities, prompt digests, budget and resource profile without generation. The exclusive runner seals the audited Short batches and skips every completed answer on resume. It stops at `paused / selection` after the paired Long audit. No automatic transfer to Math or Coding is available. The [H33 and final GPQA supplements](H33.md) add nine decisions per question on both panels using separate manifests. Finish Short before starting Long. The focused continuation supersedes the earlier requirement to finish all 59 versions on Long.

After Long, review all 20 paired cases before selecting variants per task. Keep Original and relevant controls. Compare corrections and losses, new wrong, invalid and unfinished answers, reasoning, total tokens and active time. Keep distinct tradeoffs visible. Do not select variants on the target-task evaluation answers.

The local transfer exercises are historical placeholders. Use the [Qwen4-35B-A3B model card](https://huggingface.co/Qwen/Qwen4-35B-A3B#benchmark-results) and its [score chart](https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png) to identify official suites. DeepSWE v1.1 and NL2Repo are coding references. The chart does not list a standalone math evaluation. Confirm a primary source, dataset version, access, harness, tool permissions, sampling, resources and grader before scheduling either task. Distinguish quantized Compact measurements from a reproduction of the published setup.

The [transfer catalog and preparation notes](TRANSFER.md) identify the staged math and Python tasks and the remaining execution checks.
