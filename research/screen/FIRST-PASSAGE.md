# P116.v1 · First Passage Susceptibility

[Italiano](../../docs/it/primo-passaggio.md) · [Hypothesis](../../public/docs/cards/proposal/P116.md) · [Lab](http://127.0.0.1:5173/#lab/view/P116/en) · [Plan](../../benchmark/first-passage-v1.json) · [Native measurements](first-passage-susceptibility-v1.json)

## Question

Can the current prefix warn that one more reasoning token will change correctness? H37 and H16.3 edit only the output row for CLOSE. With greedy decoding and identical history, the best non-CLOSE token is the same. Their first-passage rule would stop when either row wins, then keep the winning row. P116 studies a different question about that stopping boundary. It intervenes on the time of closure while keeping the answer decoder fixed. It does not install a combined weight or measure the speed of a new policy.

The [early-stopping audit](https://arxiv.org/abs/2611.00166) motivates checking correctness reversals and including work after closure. It provides no validation of this score.

## Locked development design

Use the six exposed English GPQA questions with valid, matched archived stops one to three tokens apart in the selected row comparison. At each position t, read the four bare A–D logits immediately before forcing CLOSE. Compute the Euclidean length of the change since t−1 after subtracting the mean change across the four entries. Divide that motion by the current top-two gap plus 0.000001. No class label, future logit or post-CLOSE score enters χ(t).

The native runner uses Qwen4 Compact, Original, greedy High and the archived panel caps. For each point, recompute the prefix token by token with CLOSE suppressed and check it against the longest archived endpoint. Force exactly one CLOSE at t, mask repeats, and decode until EOS or the cap. Grade with the existing strict single-letter parser. Match the first non-CLOSE distribution and all 13 known sequence hashes and grades before the six interiors. The public data contains scalar diagnostics only.

For each adjacent pair of valid answers, mark whether correctness flips. Invalid or unfinished answers exclude their incident pairs. Never bridge a missing point. Within one question, compare every flip against every stable transition by the signal at the **left** endpoint. A larger score on the flip earns one, a tie earns half. Average within question, then across informative questions in the same lane. Compare χ with motion alone, reciprocal gap and a constant. Three informative questions are required in one lane. Require a strict lead over every control both overall and after removing each question. Otherwise drop this revision if sufficiently tested or hold when sparse. A positive result would justify a fresh test only.

## Reading the result

**Hold P116.v1.** Thirteen of thirteen anchors matched exactly. Only E49 and E94 had both a flip and a stable pair, below the minimum of three informative questions. On those two, χ ranked flips above stable steps 75% of the time on average, inverse gap 75%, motion 100% and a constant 50%. These are within-question concordances. Neither answer accuracy nor an estimate on fresh questions follows from them.

| Question | Reasoning positions | Outcomes in order | Valid flips / pairs |
|---|---|---|---:|
| Short E30 | 237–238 | correct, correct | 0/1 |
| Long E44 | 789–792 | wrong, invalid, wrong, correct | 1/1 |
| Long E49 | 241–244 | correct, correct, wrong, wrong | 1/3 |
| Long E70 | 590–593 | wrong, wrong, wrong, wrong | 0/3 |
| Long E91 | 113–114 | correct, correct | 0/1 |
| Long E94 | 408–410 | correct, wrong, wrong | 1/2 |

Long had 3 flips in 10 valid pairs. E44 at 790 ended naturally but failed the format check, excluding two pairs. On E49 the 242 → 243 flip started with motion 1.833 and gap 0.514. The following stable step had motion 0.765 but a smaller gap of 0.187. Division reversed their ordering, raising χ from 3.569 to 4.093. Motion alone is the simpler control to challenge on fresh data.

The 19 branches replayed 8,427 reasoning tokens and used 8,578 single-step engine requests including forced decisions and endings. The measured session took 571.115 s from preparation of the working copy through engine shutdown, including 55.817 s until ready and 271.117 s of scheduled pauses. Branch active time summed to 241.602 s. Initial asset checks and subsequent offline analysis are outside this clock. No serving speedup was measured.

Questions and windows were selected after inspecting historical outcomes. The six new positions share the same prompts and trajectories. Neither the 19 stops nor the 13 adjacent pairs constitute independent trials. No aggregate GPQA score, policy promotion or transfer claim follows. A new evaluation must lock window selection independently of the grades and charge all probes, state access, prefill, decoding and overhead.

## Reproduction

The Lab recomputes summaries from the public point records using [the scoring code](firstPassage.js). Run `node --test research/screen/firstPassage.test.js` for integrity and control checks. The [operator runner](../../benchmark/first_passage.py) requires the existing prepared Mac, model, pinned runtime, private historical sequences, GPQA inputs and the same Python environment as Home. In that environment, `python -B benchmark/first_passage.py` checks prerequisites. Only a separately authorized `--run` performs inference. It takes the existing nonblocking lock and uses one worker at 50% target duty. Each attempt writes a new private session. Never substitute partial output for the completed report. Keep the historical edition, queue and held-out comparisons unchanged.
