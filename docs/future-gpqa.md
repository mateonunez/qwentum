# Archived Future protocol · GPQA on Unsloth

[Italiano](it/future-gpqa.md) · [Archived Future comparison](http://127.0.0.1:5173/#home/ud-future/en) · [Frozen plan](../benchmark/bench-ud-future-v1.json) · [Previous observations](../benchmark/ud-future-screen-v1.json)

**For a new test**, open [P112](http://127.0.0.1:5173/#home/decisions/P112/en) or [P119](http://127.0.0.1:5173/#home/decisions/P119/en) in Decisions and choose **Add to Short**. In the [grouped workflow](grouped-gpqa.md), P112 adds H39 and H39.1 with their parents and masking controls. P119 occupies one version slot alongside Original. Save and review each panel separately.

The **217** trials below belong to the historical P112 plan. Its P119 supplements have separate receipts. A new [Long group](http://127.0.0.1:5173/#home/ud-round-long/plan/en) can include P119 directly. For example, nine versions including P119 on 20 questions give **180** planned trials. The 20 P119 trials are already included. The selected plan determines the count.

## Why P112

After the first natural end of reasoning, does restoring the original score for the closing token improve the answer? The [earlier Compact study](../research/screen/PHASE-MEMORY.md) motivates a separate test on Qwen4 UD-IQ3_XXS. The new comparison uses the 11 Short and 20 Long questions already seen during selection. The two panels have no questions in common. Both are exploratory.

The 248 historical Unsloth trials contain nine answers with repeated closes on seven distinct questions, all on Long and all graded invalid. Only H37 and H29 produced them on at least two different questions each. They account for four of H37’s six invalid Long answers and two of H29’s three. Short checks for regressions in the absence of that observed failure.

| Condition | Until and including the first close | Later tokens |
| --- | --- | --- |
| Original, H37, H29 | Each uses its own weights | Same score rule |
| H39, H39.1 | H37, H29 respectively | Restore the original CLOSE score on each step |
| H37-M, H29-M | H37, H29 respectively | Forbid a second CLOSE |

All seven conditions run afresh in rotating order on every question. Short comes first with 77 trials capped at 1,024 generated tokens each. Long follows with 140 trials capped at 4,096. The context window is 6,144. The plan fixes llama.cpp b13267, 31 Metal layers, temperature 1, top-k 20, top-p 0.95 and seed 74112. The switch preserves the sampler and KV state. Every run must match the archived parent through its first close. Unchanged controls and sequences without a close require complete parity.

## Reading the comparison

In **Questions & reasoning**, select a cell to keep its trace and measurements on screen as the run advances. The arrow keys move across the grid. The reader arrows stay on the same version and budget. Expand the reader for long traces and press Escape to restore the grid. Scrolling back through live text holds that trial. **Return to live** follows the current trial again. The text stays local. A missing trace says nothing about the grade.

Compare each restoration with its parent, the matching mask and Original, separately for each panel. Use only paired grades. The tables separate readable format, corrections of explicit errors, recoveries from invalid or unfinished answers, lost correct answers, new errors, reasoning tokens, total output and active time. A recovered format can still be wrong. Savings use paired totals and include the readout inside generation. Missing observations remain unknown.

Seek two format recoveries over the parent and zero lost correct answers before investigating further. An equivalent cheaper mask ends the case for restoration. The quality screen also requires two explicit wrong-to-correct changes, at most 10% extra active time and the existing [Home checks](gpqa-screening.md). Inspect both panels before considering Math or Coding. Fresh questions and independent replication are required for confirmation. No automatic transfer is configured.

[P106](../research/screen/HISTORICAL-RIVAL.md) observes Original only. For a directly emitted valid letter, compare pair coverage using the terminal rival, a historical rival or the remaining fourth option when those rivals differ. History uses scores at 0, 64, 128, 256 and 512 strictly before closure. Missing history, ties and ineligible letters stay outside the comparable count. This diagnostic never changes the answer or score.

## P119 · First Divergence

The [Short ranking](http://127.0.0.1:5173/#home/ud-future-short/en) combines the 77 P112 trials with the 11 [P119 trials](../benchmark/bench-ud-divergence-v1.json). All eight versions share the same prompts, seed and 1,024-token cap. On [Long](http://127.0.0.1:5173/#home/ud-future-long/en), the 140 primary trials must finish before the [20-trial P119 supplement](../benchmark/bench-ud-divergence-long-v1.json) at 4,096 tokens can be authorized. Each supplement enters its ranking only after the entire panel checks out. The primary comparison keeps its 217 trials and each session retains its own receipt.

On each shared prefix the bridge clones the sampler before the draw, changing only the CLOSE logit for H16.3. At the first disagreement, choose H16.3 only if it closes while Original continues. Keep Original on an ordinary disagreement, a common close or an end token. Commit to one route through termination. The bridge never reads historical choices or answer keys. Before accepting a grade, check the decision position, both tokens, the chosen route and the entire emitted sequence against the sealed replay inputs. A mismatch stops the pilot for review.

Select a cell in **Questions & reasoning** to read the trace from the source session. **Analysis** shows the route and one-based decision position. A digest of the parent grades binds each supplement to its panel even if resuming changes the session ID. Active time includes dual sampling and routing. Trial elapsed time includes model setup. The sessions run sequentially, so timing differences are descriptive. Missing grades and unverified routes stay unknown.

### Decision after Short

P119 preserves Original’s four correct answers, corrects one wrong answer and recovers one unfinished answer. It solves 6 of 11 with 5,583 emitted tokens versus 6,423 for Original. The token and active-time savings of 13.1% and 4.5% fall below the 15% and 10% thresholds. In the previous selection H16.3 solved the same six with 3,019 tokens. Keep H29 as a cost control. None of the 77 primary trials had repeated closes, so Short tells us little about repairs by H39 and H39.1.

[Replay](../research/screen/FIRST-DIVERGENCE.md) estimates 9 of 20 correct for P119 on Long. Native execution on previously seen questions checks reproducibility and measures cost. Confirmation requires fresh groups, H16.2, H16.3 and a [matched-prefix control](../research/screen/prefixMatched.js). Original and H16.3 differ on strict correctness on two Short and eight Long questions. These are upper bounds. The control requires at least three such questions with a conditional routing probability strictly between zero and one, computed from both ordered distributions at the same prefix. Without those distributions the measurement remains unknown. [Decisions](http://127.0.0.1:5173/#home/decisions/gpqa/en) separates native comparisons from replay. No automatic transfer is configured.

## Offline check

The commands below belong to the archived protocol. Use [the current operator checks](grouped-gpqa.md#operator-checks) for saved group revisions.

On a prepared private installation, run `python -B benchmark/ud_future.py` with the study dependencies. Add `--headers <directory>` to compile the bridge against the pinned headers first. The default check verifies the historical receipts, initial rows and projection replay on 3,019 saved states. It never loads an inference context or opens the worker lock. Public Home can display the plan without private data.

Actual generation requires separate release approval, an explicit future deadline, an exclusive lock and the existing resource checks. A mismatch in the shared prefix, projection check or grade stops progress for review. Keep local traces private. The [native development study](../research/screen/NATIVE-STUDY.md) and its negative findings remain separate from this comparison.

For the supplement, `python -B benchmark/ud_divergence.py` checks both releases offline. Use `--headers <directory>` on first build. With explicit operator approval, `--short-first` takes the parent release digest and `--approve` takes the P119 release digest. Both share a Unix `--deadline`. Resuming Short requires the exact interrupted session ID in `--resume-session`. After a memory hold the resource checks must pass again. The runner preserves the incomplete attempt before retrying. The runner stops before Long and reacquires the lock for P119 only after a normal Short boundary. A manual pause, safety hold or incomplete panel blocks the handoff. For an already completed Short panel, `--after-session` identifies the approved boundary instead. The browser cannot launch this protocol.

For Long, `python -B benchmark/ud_divergence_long.py --headers <directory>` builds the bridge and checks 4,096 sampler clones. Running without options checks Short and the 20 reference pairs offline. Neither command starts the model. An authorized run requires the offline release digest in `--approve`, the completed 217-trial primary session in `--after-session`, a future Unix cutoff in `--deadline` and the free exclusive lock. To resume, also provide the interrupted P119 Long session in `--resume-session`.
