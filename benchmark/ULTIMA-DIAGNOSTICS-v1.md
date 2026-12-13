# Ultima diagnostics v1

Open `#ultima/diagnostics/en` or `#ultima/diagnostics/it`. This page keeps
exploratory development forecasts separate from the 31 measured configurations.
Only the H10 table reads graded answers, using the existing dashboard poll and
requiring both plan and weight identifiers to match the report.

## Reproduce the report

Use the benchmark Python environment with NumPy and the frozen local development
cache. From the repository root, run these checks outside timed measurement.

```sh
python -B benchmark/test_ultima_diagnostics.py
node --test benchmark/diagnostics.test.js
python -B benchmark/ultima_diagnostics.py | diff -u benchmark/ultima-diagnostics-v1.json -
```

The last command needs the original GGUF closing row, the frozen plan, budget,
weights manifest and its corresponding `labels.json` and `dense.npz` (h and gaps).
The script checks the label digest and the original and H7.2 Q8 row hashes.
It prints JSON to stdout. All candidate edits stay in memory. It never starts
inference or modifies a live snapshot.

## Interpretation

- **H7.2** uses the forced-stop labels. H7.2-D66 is a separate configuration.
  Correct signs at the 37 labeled points can coexist with an earlier stop on
  every prefix. Evaluate the first strictly positive margin from token 0 to 512
  after encoding and decoding the edited row. Earlier untested answers are unknown.
- **H7.3** targets the earliest correct forced answer at 80, 128, 192, 256, 384
  or 512. Require a signed margin of at least 1.05 before Q8, negative before
  the target and positive at it. Ignore later states. Protect the whole prefix
  if there is no target. Add up to 15 worst violations per pass. The decoded
  minimum is 1.028289. Exact matches include the no-stop case. The six-question
  fit matches all six targets. Refitting on five matches none of the six held-out
  targets. This measures timing on the original prefixes. Answer quality requires
  an independent generation experiment.
- **H11** has one eligible lag at token 80. **H11.1** uses the preceding 192
  margins at 192, 256, 384 and 512, excluding the current position. All 113 lags
  from 16 to 128 are eligible. Compare correctness at both extremes alongside
  time and closing-margin controls.
- **H12 and H17** scan integer periods 16–128 on the first 512 centered states.
  The coherent mean combines complex vectors before taking squared norms.
  Mean power averages squared norms per question. The peaks at 44 and 95 tokens
  depend on the estimator and on which question is omitted. Phase and time
  shuffles remain future controls.
- **H10** counts every available routing decision. Sequence matches and gains
  or losses require a graded H1 answer on the same question in the same panel.

A possible H16 extension would optimize over any correct fixed checkpoint per
question. Keep candidate selection within development folds. This report does
not score that search or add candidates to the running comparison.
