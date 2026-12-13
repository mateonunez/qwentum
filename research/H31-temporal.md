# Ultima · H31.2–H31.4 · post-Long contract

Main owns registration and execution. Append a separate versioned supplement after all current Long work and gpqa-temporal-v1 finish normally. Check completed seals, normal worker exit and free lock. Leave existing rosters, caches, denominators, workers and guards intact.

## Frozen development only

Run `env OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1 python3 -B research/h31_temporal.py` from the root with benchmark dependencies. Pin SHA-256 138ac9640146084619fe749f45420cd1d691affb168f4edd07274618bd6984fb for this builder and ac97044fc24f78fda25be170ce8408fc7fa1bd3974183e1a734b642a94d95f20 for research/h16_temporal.py. Import research.h31_temporal for INFO, EXPECTED and build() returning ordered Q8 rows and audit. Keep weights private. Use H31's frozen matrix and change only CLOSE. Each row passes all signed constraints and first hits at 21 separately quantized strengths from 0.95 to 1.05 under H29's decoded norm cap 0.419861223.

| Row | SHA-256 | Norm | Min margin | Constraints |
| --- | --- | ---: | ---: | ---: |
| H31.2 | 76214862e4d5f1560b384178cdfa4792720702f3ae5b549cdc08b9a25c85b343 | 0.388796291 | 0.008572 | 1942 |
| H31.3 | 32b3ff0786723d5a76a816d9e7b32dc919940854c65924458f8bed3bcc3d0d6d | 0.388284451 | 0.033992 | 1942 |
| H31.4 | 863104248ffb89f3c66b9df09bef414b1ebf8bf62185b32f50d510aaca3a72f3 | 0.385725162 | 0.025019 | 1990 |

H31.2 and H31.3 reuse the position and position-plus-motion fits in H16-temporal.md, anchored at raw H31 with the same 10% relative displacement and unit-margin projection. Stop advantage is correctness now minus correctness at the next checkpoint. Only four of 30 transitions carry weight. Both keep [128,80,192,512,512,none]. Compare H31.3 with H31.2 to test the mixed direction. Neither reads future tokens or motion online.

H31.4 changes only schedule selection. For each trace with consecutive correct checkpoints require the second member of a correct pair. Otherwise retain isolated successes or protect the whole unsolved prefix. Minimize total stop steps then decoded norm among passing fits. The result [128,192,128,512,512,none] costs 1472 vs 1424 across five stops. Three traces support consecutive correctness, two have isolated hits. A pair does not establish correctness between samples.

Leaving each development trace out of fitting at fixed schedules gives [none,none,134,none,none,384] for H31, H31.2 and H31.3. H31.4 gives [none,none,134,422,308,57]. Watch premature stops especially on unsolved cases. These positions are unlabeled. The schedule selection used all six traces. No independent improvement is established.

## Evaluation

Run all three in order on all 11 frozen GPQA Short IDs at 1024 then all three on all 20 Long IDs at 4096 regardless of Short. This adds 93 generations and at most 279552 generated tokens excluding warmups. Match original prompts, tokenizer, greedy High, stop rules, profile and context. Pair by ID and budget against Original for existing gates, H31 for incremental benefit, H31.1 for margin protection, H16.1 and H16.4/5 for direction transfer where compatible. Reuse sealed controls. Report gains, losses, wrong, new wrong, invalid, unfinished, reasoning, emitted tokens, active time and sensitivity to dropping one question. Inspect early wrong answers. H31.1 preserved H31's four Long hits while adding 1058 reasoning tokens, including 468 on E88. A larger development margin alone does not justify promotion.

Show bilingual Hypotheses, Tests and live progress separately. Apply existing frozen gates across both panels before separate Math and Coding review. No automatic transfer. Existing panels informed design, so confirm any lead independently.
