# Ultima · H38 · initial-state interference

## Admission

Main owns admission. Append a separate versioned supplement after all existing Long work and both temporal batches, including gpqa-temporal-v2 normal exit and sealed completion. Require a free lock and unchanged resource guards. Preserve every active process, roster, cache, denominator and prior plan. If the running supervisor cannot pick up a new batch, use an independent waiting successor. No transfer launch.

From the benchmark environment run `env OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1 python3 -B research/h38_interference.py`. Pin builder SHA-256 fd3eef3a25304c37d3d3124e16e5395d09aa5b9b20ac0c2d9891765e11612668 and the previous H31 and H16 builders. Import research.h38_interference for INFO, EXPECTED, TARGETS and build() returning ordered private Q8 rows and audit. Verify H7.2, H7-3D, H31 and H31.1 donor hashes. Only the CLOSE row changes. Each candidate meets H31's 1942 constraints and first hits [128,80,192,512,512,none] at 21 separately quantized strengths from 0.95 to 1.05. Norm cap 0.419861223.

| Arm | SHA-256 | Norm | Worst signed margin |
| --- | --- | ---: | ---: |
| H38-C | 003a90259f7589f4de84da73e384e1c83b11533388077292663deb7100a4b620 | 0.403494764 | 0.529086 |
| H38.1 | c94f041f8c9bf4a69ef6ae31696f34df2ecf736b6be8d8d4dd31338b5c7d782c | 0.403393511 | 0.533999 |
| H38.2 | f21a48d767afadfa176af9d23fa21d1230a1b3ab33541bae5930fa9ab5cde335 | 0.403693107 | 0.525800 |

## Mechanism

Use only the six development trajectories to fit the interaction. H is the matrix of six initial hidden states. Let u and v be decoded H7.2 and H7-3D edits and b the raw H31 edit. The excess initial CLOSE push is r = H(u − b). Use z = tanh((r − mean(r))/std(r)), m = (unit(u)+unit(v))/2 and d = (unit(v)−unit(u))/2. Solve the minimum-norm fit Hq ≈ z ⊙ (Hd). Start at b + 0.10 ‖b‖ unit(m + kq), with k = 0, +1, −1 in order. Apply H31.1 protection at 0.55 to every arm, including the control. Without protection each proposal failed the Q8 grid. The signed term is classical and fitted offline. The single static row approximates prompt conditioning and does not remember the initial state at later tokens.

H7.2 first hits on development are [13,47,1,28,18,23]. All precede the earliest fixed 80 checkpoint. When omitting one prompt from the interaction fit only, the H38.1 minus control initial logit change agrees with its intended sign on 5/6 traces. Donors and constraints still use all traces. This is sensitivity evidence only.

## Retrospective routing diagnostic

Run `python3 -B research/h38_replay.py` separately. It checks matching non-CLOSE initial logits via their hashes. For this replay only use the decoded H31 row for calibration, then standardize the observed initial H7.2 minus H31 CLOSE logit. Below −1 choose H7.2, above +1 choose H7-3D, otherwise H31. The inverse swaps the extremes. This rule uses archived outputs and omits the cost of obtaining multiple logits. No measured latency gain or live routing claim. Do not schedule these lookups as candidates.

| Rule | Short hits / tokens | Long hits / tokens | Long invalid |
| --- | --- | --- | ---: |
| H31 | 7 / 4010 | 4 / 13992 | 3 |
| Direct | 4 / 3149 | 4 / 9071 | 4 |
| Inverse | 7 / 4678 | 3 / 14795 | 5 |

Direct saves 4921 Long reasoning tokens but trades E91 for E33 and loses three Short hits. Reject hard routing for promotion. The union of seven Long hits is an oracle bound for selecting recorded outputs only.

## Decision

Run H38-C, H38.1 and H38.2 on all 11 frozen GPQA Short prompts at 1024 then all 20 Long prompts at 4096. Keep greedy High, tokenizer, grading and stop semantics fixed. This adds 93 generations and at most 279552 generated tokens before warmups. No pruning. Display separately in bilingual Hypotheses, Tests and live progress. Reuse sealed compatible controls. Compare with Original under frozen gates, H31 for practical benefit, H31.1 for protection, H7.2 and H7-3D for donor tradeoffs. Test H38.1 against both H38-C and H38.2. If the fixed mix matches or wins, do not attribute any gain to initial conditioning. Report paired gains, losses, wrong, new wrong, invalid, unfinished, reasoning, emitted tokens and active time, including leave-one-question sensitivity. Check whether initial H38.1 vs H38-C shifts and H38.2 vs H38-C shifts oppose each other on unseen prompts. Separate Math and Coding review only after both panels. Existing outcomes informed design. Require fresh validation for generalization.
