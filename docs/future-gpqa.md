# Future · GPQA on Unsloth

[Italiano](it/future-gpqa.md) · [Home](http://127.0.0.1:5173/#home/ud-future/en) · [Frozen plan](../benchmark/bench-ud-future-v1.json) · [Previous observations](../benchmark/ud-future-screen-v1.json)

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

Compare each restoration with its parent, the matching mask and Original, separately for each panel. Use only paired grades. The tables separate readable format, corrections of explicit errors, recoveries from invalid or unfinished answers, lost correct answers, new errors, reasoning tokens, total output and active time. A recovered format can still be wrong. Savings use paired totals and include the readout inside generation. Missing observations remain unknown.

Seek two format recoveries over the parent and zero lost correct answers before investigating further. An equivalent cheaper mask ends the case for restoration. The quality screen also requires two explicit wrong-to-correct changes, at most 10% extra active time and the existing [Home checks](gpqa-screening.md). Inspect both panels before considering Math or Coding. Fresh questions and independent replication are required for confirmation. No automatic transfer is configured.

[P106](../research/screen/HISTORICAL-RIVAL.md) observes Original only. For a directly emitted valid letter, compare pair coverage using the terminal rival, a historical rival or the remaining fourth option when those rivals differ. History uses scores at 0, 64, 128, 256 and 512 strictly before closure. Missing history, ties and ineligible letters stay outside the comparable count. This diagnostic never changes the answer or score.

## Offline check

On a prepared private installation, run `python -B benchmark/ud_future.py` with the study dependencies. Add `--headers <directory>` to compile the bridge against the pinned headers first. The default check verifies the historical receipts, initial rows and projection replay on 3,019 saved states. It never loads an inference context or opens the worker lock. Public Home can display the plan without private data.

Actual generation requires separate release approval, an explicit future deadline, an exclusive lock and the existing resource checks. A mismatch in the shared prefix, projection check or grade stops progress for review. Keep local traces private. The [native development study](../research/screen/NATIVE-STUDY.md) and its negative findings remain separate from this comparison.
