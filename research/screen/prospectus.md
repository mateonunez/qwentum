# Next-token geometry · P001–P100

**Follow-up after the initial screen.** [The completed head scan and causal replays](future-evidence.md) supersede the initial disposition below. At β = 0.70782 the current count is 97 bounded, one incompatible and two coverage-only. P086 lost its coverage test. The status buttons describe the structural test, while each card reports subsequent evidence.

Browse the [Italian](http://127.0.0.1:5173/#ultima/hypotheses/screen/it) and [English](http://127.0.0.1:5173/#ultima/hypotheses/screen/en) cards. The ten source files in [proposals.js](proposals.js) each contain ten ideas with formulas, operational controls, rejection conditions and links to the original inspiration. They span DNA sequence matching, quantum measurement, astrophysics, physical chemistry, geometry, coding, optics, neuroscience, control and hardware. These are classical proposals. There are no quantum hardware results. Analogies do not supply Qwen4 evidence.

## What counts as a prediction

After verifying xₜ, use at most the verified prefix and the normalized state hₜ that selected xₜ. Predict xₜ₊₁. Only the evaluator sees the continuation. In these sketches E is the input embedding, W the output matrix, D the shared down projection and G the shared gate. All historical contexts must fit inside the verified prefix of this trace. Use complete windows, skip empty candidate sets, and resolve unspecified ties by recency then lowest ID. A fixed unconditional table always offers one candidate where the next position exists. Freeze all details and charge preprocessing before a native trial.

[Future Lens](https://aclanthology.org/2023.conll-1.37/) motivates looking for anticipatory signals in a hidden state. [EAGLE-3](https://arxiv.org/abs/2503.01840) motivates testing direct token prediction against state prediction. [SuffixDecoding](https://arxiv.org/abs/2411.04975) motivates a suffix control. [Speculative decoding](https://arxiv.org/abs/2211.17192) motivates keeping a verifier. Our greedy exact path additionally requires identical token hashes including termination. Correct answers and correctly predicted tokens are separate outcomes.

## Screening before inference

The six reused development prefixes contain N = 3,072 tokens and 3,066 within-question transitions. The model from [the local replay](README.md) prices an offer at β = 0.70782 of a serial step. This value is an illustrative scenario from prior runs. A round consumes one verified position plus at most one successful extra position. If A proposals succeed among O offers, the most optimistic fractional savings are (A − βO)/N. Setup, transfer, draft and rollback costs are zero in this bound. This is measured against serial decoding. Native suffix decoding may already be faster. The numbers are conditional on this archive, decoding rule and price.

**Copying.** A verified pair can be skipped only if the second token is available to the predictor. Mark every possible pair, including ones no real predictor would identify in time. Keep a maximum disjoint subset by either advancing one position or, for an eligible pair, advancing two positions and adding one hit. An oracle abstains on every miss, so O = A. With within-trace same-token followers, the six ceilings are 121, 131, 114, 136, 131 and 93. Even perfect selection saves at most 726 × (1 − β)/3072 = 6.905%. Reaching 10% would require β ≤ 0.57686 before any other cost. At β = 0.52326 this particular exclusion disappears. Designs that change verification cost deserve a new price measurement.

**Static tables.** A single always-used successor per token across the entire batch can hit at most the sum, over input tokens, of their largest follower count. This gives A ≤ 1,437 even allowing overlaps. There are N − A rounds, with at most six final rounds lacking a proposal, hence O ≥ N − A − 6. The optimistic savings are at most 9.244%. Contextual abstention or a different table per position requires a new analysis.

**Raw weights.** The scoring-only set contains all observed token IDs plus IDs 0–3. Each observed target must rank high enough against these 598 rows to rank that high among 248,320. Score only this necessary condition in float64 with ties and a 1e−8 allowance, granting the predictor every possible branch. The current Compact GGUF header has BF16 token embeddings and Q8_0 output rows, checked against the [GGML type definitions](https://github.com/ggml-org/llama.cpp/blob/master/ggml/include/ggml.h). P096 needs zero-scale codes absent from these embeddings. No weights are written or exported.

| Candidate | Most favorable assumption | Eligible transitions | Disjoint hits at most |
|---|---|---:|---:|
| P087 | Any of the four best embedding readouts | 19 | 19 |
| P092 | Either sign of the strongest input block | 8 | 8 |
| P093 | Either sign of the selected shared channel | 13 | 13 |
| P094 | Any of the sixteen 128-coordinate blocks | 113 | 111 |
| P095 | Any of sixteen sign patterns | 79 | 79 |

These are ceilings, never prediction scores. Even at β = 0 each of the five falls short of 10%. P094's failure concerns its particular map from a block to a token. Its block signal might still be useful as an input to another predictor.

**Disposition at β = 0.70782.** The 96 bounded configurations comprise 77 same-token copies, two restricted-history proposals, twelve fixed tables and five raw-weight exclusions. P096 is incompatible. P085 and P086 are two-choice region probes. Evaluate these by coverage at a fixed set size before costing joint verification. P028 alone remains unbounded by this screen. No configuration has earned a promotion. Lower β, cross-question donors, multiple accepted proposals per round and different output rules change the bounds.

## A falsifiable synthesis from Ultima

The completed [GPQA Focus](../../public/dimension-gpqa-focus-v1.json) rows on 13 December 2026 use [H37](../../benchmark/final_methods.py) to advance stops for consistently successful development cases and protect other prefixes. Relative to H31 it retains all four correct Long answers, repairs E82 (224 to 334 reasoning tokens) and E94 (458 to 435), and turns an invalid E49 into a wrong answer. Its Long reasoning drops from 13,992 to 13,049, emitted tokens from 14,482 to 13,379, and active time by 3.33%. Short stays at 7/11. H16.3 gets E49 right but loses E91, and E33 accounts for 3,202 of the 3,417 reasoning tokens saved relative to H31. Original hit the limit on 19/20 selected Long questions. These comparisons cannot establish general GPQA accuracy or prove that the correct next token was predictable.

**P028 × P086 with a stability rule inspired by H37.** P028 partitions the sphere of three leading right singular directions of W using [HEALPix](https://arxiv.org/abs/astro-ph/0409513) at Nside = 4. Each of 192 cells stores the four rows with longest projections. Start with a coverage ceiling over the four mapped candidates per step, then score the unmodified P028 rule. Full W, a fixed basis orientation and preprocessing cost are required. No such decomposition ran alongside the active benchmark.

For a separate hybrid, take z = hₜ + unit(E[xₜ]) and v = (hₜ − hₜ₋₁)/2. Require the same cell at z and z ± v, then the same winning row among its four candidates at both ends. Pairwise score differences are affine on this segment, so an endpoint winner stays ahead of those three rivals throughout. That says nothing about whether the true future lies there or about other vocabulary rows. Abstain otherwise. Always verify. Compare against P028 alone, random orthogonal axes and a margin gate at matched coverage. Freeze the basis, tie rules and gate on development only. Reject the timing claim if the oracle fails, the gain vanishes at matched coverage, any verified output changes, or total time misses the target. Register the hybrid as a distinct future trial before exposing fresh data.

## Reproduce the upper bounds

Run from the root with NumPy and the pinned local development archive. The second check additionally needs the Compact GGUF at the local research path. The aggregate JSON files contain hashes and counts only.

```sh
python3 -B -m research.screen.ceilings | cmp - research/screen/ceilings.json
OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1 python3 -B -m research.screen.challengers | cmp - research/screen/challengers.json
python3 -B -m unittest research.screen.test_ceilings
node --test research/screen/proposals.test.js research/monitor.test.js
node research/watch.mjs
```
