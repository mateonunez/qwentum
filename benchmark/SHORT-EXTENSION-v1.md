# Ultima · GPQA Short extension v1

The original 31-arm plan stays frozen. The separate block runs after H9 and
before H11. It adds eight variants to the same eleven English High prompts
at 1,024 tokens. Each variant uses the original stepwise engine, hardware
profile, stop conditions and grader. The exploratory comparison reuses the
base measurements, including their timings. A different execution window can
affect timing. These prompts are already known and cannot confirm the winner.

Plan and live shows 429 Short generations and 1,545 across panels. The
extended ranking compares up to 39 versions on Short only. The overall
ranking still uses 31 versions and 47 questions. Partial scores stay in the
preview until a version has all eleven rows.

## Development choices

All added rows were frozen before their first Short answer. Only the six
development traces supplied the fitting states and labels.

| Variant | Intervention |
| --- | --- |
| H7.3 | Protect every prefix up to the earliest observed correct fixed checkpoint, with slack 1.05. No target protects all 513 states. The development timing match was 6/6 in sample and 0/6 held out. |
| H16 | Allow any correct fixed checkpoint with unit slack. Of 72 target combinations choose the smallest decoded Q8 edit meeting the six first-hit targets. |
| H17 | Choose the period from mean power. Use the same coherent plane construction, Fisher alignment and dose as H12 at that period. |
| H18+, H18−, H18-R | Apply the oriented 90-degree rotation of the projected Fisher direction in the H12 plane, reverse its sign and test a seeded random plane. All three are static edits at the H12 dose. |
| H19 | Center each 512-step trace. Subtract the previous-token mean from the other five traces where at least five occurrences exist. Preserve step zero. Use the residual coherent peak with the H12 phase procedure. |
| H23 | Combine the exact H8 layer edits and H7.3 row. Measure the absolute four-way difference on the initial stop logit before trajectories can diverge. |

H20 needs controlled expert routing. H22 needs a donor model and alignment.
Neither has a scored row.

## H21.1 · Separate screening

Use only the six spectral replays. The sparse archive lacks token IDs for the
lexical control. Dense states and replay margins must not be joined by index.
Four history intervals leave 31 next-probe predictions per question, 186 in
total. Predict the next answer margin with the current answer margin, token
position and time to next probe. Add net displacement divided by path length
over the last two probe intervals and the cosine with the previous two-interval
displacement. Irregular intervals do not define a fixed period.

Each fold holds out a whole question. Fit ridge regression with penalty one
after standardizing on training questions only. Compare mean absolute error,
per-question wins and 99 within-question shuffles of the paired geometric
features. Require at least 10% lower error and five wins out of six before
pursuing dense controls. The screen misses both criteria.

## Execution

Use the original Python 3.12 environment with NumPy 2.5.5 and tokenizers
0.23.3. The commands below refer to the specific saved H9 checkpoint.
The runner checks its hash, the parent manifest, prompt and answer hashes,
Q8 rows and resource profile. It holds the same exclusive inference lock.
The original file remains unchanged throughout the supplement. Successful
validation of all variants allows the parent to resume. A crash or critical
memory stop leaves the saved rows available for explicit recovery.

```sh
python -B benchmark/short_geometry.py | diff -u benchmark/short-geometry-v1.json -
python -B benchmark/test_short_extension.py
node --test benchmark/short-extension.test.js
```

With the parent paused at the matching H9 checkpoint and the engine idle,
`python -u benchmark/short_extension.py --run --resume-parent` runs the
remaining rows and hands control back to the original runner on success.
