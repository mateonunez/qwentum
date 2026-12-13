# Ultima · GPQA Short extension v2

H24 tests whether two signed edits have additive effects on the first stop
logit when the closing row is held fixed. This is a classical two-level
factorial design. A nonzero contrast does not establish a continuous phase
effect, entanglement or better answers.

## Frozen comparison

Use the eleven Short prompts in their existing order, English High, greedy
decoding, 1,024 generated tokens, and the same engine, tokenizer, grader,
single-worker profile, monitoring interval and critical-pressure stop.
The closing row is the exact H7.3 Q8 payload throughout. The two factors
are the signs of the H8 edits in layer 38 (Q8) and layer 39 (BF16).

| Version | Layer 38 | Layer 39 | New generations |
| --- | --- | --- | ---: |
| H24-A | + | + | 11 |
| H24-B | + | − | 11 |
| H24-C | − | + | 11 |
| H23 | − | − | 0, reused from v1 |

Run all three cells regardless of their early outcomes. Never choose signs
on Short. The eleven supplemental versions bring Short to 42 × 11 = 462.
The full plan has 1,457 + 88 + 33 = 1,578 generations. Only the original
31 versions contribute to the four-panel ranking.

## Interpretation

For each question use only the four signed stop logits at the identical
prompt, before decoding the first token. Report the individual contrasts
and their signed mean. A missing cell leaves that question unmeasured.

    I = (z_A + z_H23 − z_B − z_C) / 4

The observed maximum absolute initial-logit difference between Original and
the H9 identity fallback was zero on eleven matched replays. Both the other
logit digests and generated sequences matched. This is a repeatability check
for those controls, not a bound for all edited states. The older H23 contrast
uses a different factorial, with H8 and H7.3 as the two factors.

Compare strict outcomes to H7.3 first and Original second. Report paired gains,
losses, new explicit wrong answers, changes in reasoning tokens, total tokens
and active time. The primary view keeps all eleven IDs. Omitting E30 is a
sensitivity check only. Reused timings come from a different execution window.
Independent questions and matched timing controls are needed for confirmation.

## Execution and recovery

The v2 plan and empty report were registered during v1. A local queue ticket
binds the plan digest. The existing v1 handback invokes the normal unified
runner. Under its exclusive lock, the runner accepts the ticket only at the
frozen H9 checkpoint after every v1 row has been graded. It checks prompt and
target digests, the prior report, the H7.3 row and the H23 layer hashes. It
freezes both signs in short-extension-v2-weights.json before measurement.
Private model copies and the original measurement loop are used throughout.

Only dimension-short-extension-v2.json receives live v2 rows. On success
the ticket becomes a completion receipt and the same process re-enters the
primary runner, whose next ungraded version is H11. If interrupted during v2,
resolve the cause first. With the same pinned environment, the unchanged
ticket, no active worker and safe memory pressure, the normal unified.py
--run entry verifies the manifest and skips finished rows. Never start a
second worker or modify the prior reports to bypass a mismatch.
