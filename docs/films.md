# Video guides for hypotheses

[Italiano](it/video.md) · [Hypotheses](HYPOTHESES.md) · [Open the catalog](http://127.0.0.1:5173/#hypotheses/en)

Choose a film from the catalog, a matching card or the Lab. The player has chapter links, selectable captions and a transcript with clickable times. Its Lab link opens the related method or comparison. The page labels the scope of each result.

| Episode | What to watch for | Evidence boundary |
| --- | --- | --- |
| [Residual Horizon](http://127.0.0.1:5173/#hypotheses/video-residual-horizon/en) | Can a second token match when the first prediction misses? | Follow-up to [P117.v1](../public/docs/cards/proposal/P117.md). The film scores two positions after a forced token. P117 proposes four-token drafts. |
| [Three answers. One mistake?](http://127.0.0.1:5173/#hypotheses/video-first-agreement/en) | When could a model confidently stop on a wrong answer? | Follow-up to [P118.v1](../public/docs/cards/proposal/P118.md). The three-way agreement rule differs from the original score and motion trigger. See the [native study](../research/screen/NATIVE-STUDY.md). |
| [The cost of one point](http://127.0.0.1:5173/#hypotheses/video-one-point/en) | A fix, a recovery and a loss yield one extra correct answer. | [H37 and H16.3 on E33](http://127.0.0.1:5173/#lab/view/H37/long/H16.3/reasoning/E33/en). The paired result includes all 20 Long questions. |

## Read the numbers

The two proposal films report exploratory analyses on six development questions. The published cards and Lab explain the parent methods. The underlying private states and branches stay local. The public player cannot reproduce those two follow-up analyses.

- In Residual Horizon, the full state matches 16 pairs against 9 for text on 657 positions. Two other seeds on the same questions give 7 against 0 on 554 positions. In a separate one-step comparison on 861 positions, removing the current token direction leaves 120 matches versus 121 for the full state. The hindsight bound of 102 / 3,020 (3.38%) excludes verification cost. Runtime remains unmeasured.
- For first agreement, three independent draws follow forced closure at each of 35 checkpoints. Each branch has an eight-token cap. Of 20 unanimous checkpoints, 10 are wrong. Stopping at first agreement would take 3/6 correct to 2/6. The D5 ranges bound the probability under the finite tree. These are different from confidence intervals or natural completion scores.
- The [paired replay](../src/lab/replay.js) checks ordering and row digests. H37 uses 13,049 reasoning tokens against 10,575 for H16.3. E33 adds 3,202. The other 19 save 728 combined. Keep the full +2,474 in the headline. The separate calculation tests sensitivity to one question.

## When to make another film

Choose a case when motion or a concrete counterexample changes what a reader would conclude from the card. A failed prediction can be an excellent subject. If a sentence and a chart answer the question, use those. A film carries no weight in screening decisions.

1. Start with one question and a named reference. Identify the record, revision, data, denominator and the observation that could overturn the idea.
2. Show the mechanism, a worked example and the control. Label any schematic. Separate predictions, replays, native measurements and independent repeats. Show losses and incomplete outcomes alongside gains. End with the next falsifiable question.
3. Build editable Remotion scenes. Keep narration, score, timing, scripts and masters in the production project. Use local, reviewed aggregates. Leave private prompts, outputs, keys, traces, models and absolute paths out of the web assets.
4. Add an episode in [films.js](../src/films/films.js). Give it a stable slug, exact references, Italian and English text, 30 fps chapter starts and an optional Lab comparison. Use a fresh slug for a materially different analysis. Keep the original record and frozen reports intact.
5. Under `src/films/media/<slug>/`, add a fast-start H.264/AAC MP4 named `film.mp4`, `poster.jpg`, `it.vtt` and `en.vtt`. Match cue times. The shelf, search and related links read the same manifest. A new film needs no runner or plan change.
6. In an isolated checkout run `npm run verify`. Check the actual static player in both languages and on a narrow screen. Try keyboard controls, transcript seeking, an unavailable MP4 and the Lab link. Verify narrated numbers against the source and preserve the original question set.
