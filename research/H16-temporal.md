# Ultima · H16.4 and H16.5 · post-Long contract v1

The main chat owns admission and scheduling. These are exploratory static close-row edits. No generation, registration or promotion is performed by this document or its builder.

## Reproduce

From the repository root in the existing benchmark Python environment, run `env OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1 python3 -B research/h16_temporal.py`. Import `research.h16_temporal` from the root. The module exposes bilingual INFO and EXPECTED. Calling build() returns ordered Q8 bytes by name and calibration evidence. Use the existing H16.1 matrix, model, tokenizer, greedy High settings, prompt bytes and stop semantics. Only CLOSE changes. Verify the H16.1 row and both expected row digests before admission. Do not copy private weights into public artifacts.

| Variant | SHA-256 of encoded row | Decoded edit norm | Worst sampled signed margin |
| --- | --- | ---: | ---: |
| H16.4 | a6ed38b3b5c474153825bfb0d530e07dc5f973c359d8d344ec3c8cd0a2c35175 | 0.395284178 | 0.039694 |
| H16.5 | 57aa26f035448d78a94302ba93960d16d08f1774af6efc2b80376a174b236783 | 0.394297836 | 0.014530 |

Builder SHA-256 is ac97044fc24f78fda25be170ce8408fc7fa1bd3974183e1a734b642a94d95f20. Reject drift. Both edits preserve H16's 2,054 signed constraints and first stops [128, 256, 128, 512, 512, none] after separate Q8 encodings at 21 strengths from 0.95 to 1.05. This check covers sampled strengths only.

## Mechanism and limits

Six development trajectories supply outcomes at 80, 128, 192, 256, 384 and 512. Score correct as one, all else zero. The stop advantage is current score minus next score. Of 30 adjacent pairs, one favors stopping, three favor waiting and 26 tie. This is a sparse proxy for future value. It is not a calibrated committor probability.

H16.4 uses the normalized mean state over the preceding 16 positions. H16.5 also uses the normalized difference between that mean and the previous 16-position mean. Center each feature across questions at the same time and sum weighted by stop advantage. Normalize each direction. For H16.5 remove the position component of the motion direction, normalize and combine equally with position. Add 10% of the H16.1 raw edit norm along each proposed direction to H16.1, then solve the minimum correction for the original signed unit margins. These parameters are design choices. The two interventions use development motion only during fitting. Neither requires online velocity or future tokens. The H29 norm ceiling is 0.419861223.

Excluding each development question from direction and prefix fitting with the original schedule fixed gives H16.1 and H16.5 first stops [none, none, 134, none, 467, 384]. H16.4 changes only the final 384 to 116. That point is unlabeled. No correctness gain is established. The schedule itself was selected on development and this diagnostic is not independent validation.

## Admission boundary and evaluation

1. Preserve all active runs, locks, caches, rosters and historical denominators. Wait until the entire existing GPQA Long workload has completed and the normal scheduler boundary is free. Use a separate versioned supplement with frozen inputs and resumable results.
2. Run H16.4 then H16.5 on all 11 GPQA Short IDs at 1,024 tokens, then both on all 20 GPQA Long IDs at 4,096 tokens. This adds 62 generations, capped at 186,368 generated tokens excluding warm-ups. Do not prune Long based on Short. Use the existing resource guards.
3. Pair by question ID within each budget. Use Original for the common Ultima gate, H16.1 for the incremental edit and H16.4 versus H16.5 for motion. Include H16, H16.2, H16.3, H31 and H31.1 as descriptive comparators where complete. Reuse only compatible frozen controls. Show separate correct, wrong, invalid, unfinished, gains, losses, new wrong and invalid, reasoning, total tokens and active time. Include paired uncertainty and leave-one-question sensitivity. Avoid translating more completions into an accuracy claim. Treat E44 and E49 as descriptive checks only.
4. Apply the existing frozen decision criteria and report both panels before considering Math and Coding. Keep the two transfer selections separate. No automatic transfer admission or launch. Existing results informed the hypothesis, so any improvement requires independent confirmation.
5. Update Ultima's bilingual Hypotheses, Tests and live results through the main integration. Return the supplement ID, scheduling boundary, integrity checks and eventual results.

For future immediately testable candidates, repeat the offline evidence, frozen bilingual contract, main-chat handoff, safe boundary, paired Short and Long evaluation, then separate transfer review. Never edit an in-flight roster to add a candidate.
