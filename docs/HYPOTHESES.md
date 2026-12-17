# Hypotheses · reader and agent guide

[Italiano](it/ipotesi.md) · [Browse the index](../public/docs/README.md) · [Read the evidence](METHODS.md) · [Download JSON](../public/docs/catalog.json) · [Validate its shape](../public/docs/schema.json)

**Question to try** — Did H37 fix mistakes, or did it finish more answers? Open [its card](../public/docs/cards/method/H37.md). Select GPQA Long in the [local app](http://127.0.0.1:5173/#hypotheses/H37/en), then switch the reference from Original to H31. [Walk through the arithmetic](METHODS.md#h37--what-actually-changed). The reference changes which problem the method appears to solve.

**Watch a comparison.** [The cost of one point](http://127.0.0.1:5173/#hypotheses/video-one-point/en) follows H37 and H16.3 to E33. See the [video guide](films.md) for all episodes, interpretation limits and the workflow for adding one.

## From a card to a run

The [public catalog](../public/docs/catalog.json) has **304 bilingual records** in this revision. It covers 77 methods and controls, 108 studies and 119 proposals. Its GPQA scores come from the Compact snapshot of 13 December 2026 at 21:41 UTC. The proposal descriptions can include later research. Check the source you need before quoting a number.

| Question | Where to look |
| --- | --- |
| What was proposed? | Open [P119.v1](../public/docs/cards/proposal/P119.md) for the frozen idea, control and original review. Its `offline` status describes the replay. |
| What can we test? | [Decisions](decisions.md) checks the exact revision against the [registered contracts](../src/home/stagePlan.js). [P119](http://127.0.0.1:5173/#home/decisions/P119/en) keeps its proposal ID in GPQA. [P112](http://127.0.0.1:5173/#home/decisions/P112/en) supplies H39 and H39.1, each with a parent and a masking control. |
| What actually ran? | See the [17 December results](calibration.md) and [totals by version](results/2026-12-17.json). On the operator Mac, open [Short](http://127.0.0.1:5173/#home/ud-round-short/plan/en) or [Long](http://127.0.0.1:5173/#home/ud-round-long/plan/en). Check the saved round, model and participants in **Plan**, then the graded rows in **Questions & reasoning**. A scheduled start records intent. A missing receipt leaves the result unknown. |

Use the [grouped GPQA guide](grouped-gpqa.md) to prepare another round. Only the operator can approve a start. [Official nominations](http://127.0.0.1:5173/#home/official/plan/en) require a separate review. The public build can demonstrate the workflow without access to operator results.

## Lab contract

Select **Open in Lab** on any hypothesis. Search by ID, title or formula and filter by view. **Hypothesis card** returns to the source. The Lab works from public files and local proposals. It never writes to the queue or loads a model.

| View | What you can reproduce |
| --- | --- |
| [H37 on E30](http://127.0.0.1:5173/#lab/view/H37/short/Original/reasoning/E30/en) | The purple bar shows Original and the green bar shows H37. This unfinished answer became correct with 237 instead of 1,024 reasoning tokens. The change counts as a recovery. A correction starts from an explicit wrong answer. |
| [R104](http://127.0.0.1:5173/#lab/view/R104/en) | Inspect archived round counts, review and proposed test. The study selector counts archived runs. Those runs may share inputs. |
| [P001](http://127.0.0.1:5173/#lab/view/P001/en) and [P086](http://127.0.0.1:5173/#lab/view/P086/en) | Vary verification cost to recompute an upper bound or omit a trace to check coverage. Neither reports measured acceleration. |
| [P115](http://127.0.0.1:5173/#lab/view/P115/en) | Inspect development data. Reset restores the registered starting point. Wide view opens the same experiment at its defaults. |
| [P116](http://127.0.0.1:5173/#lab/view/P116/en) | Inspect pre-CLOSE movement, gap and susceptibility. Compare 13 exact replays with 6 new forced stops. The [development score](../research/screen/FIRST-PASSAGE.md) is computed offline from native measurements. |
| [P117](http://127.0.0.1:5173/#lab/view/P117/en) | Switch between the newest occurrence and state sign agreement. Compare the [six-trace replay](../research/screen/INTERFERENCE-MEMORY.md) with the [native check](../research/screen/NATIVE-STUDY.md). Both speculative streams first diverged from serial at token index 43. |
| [P118](http://127.0.0.1:5173/#lab/view/P118/en) | Compare first exits with and without orthogonal motion. The [native study](../research/screen/NATIVE-STUDY.md) measured 18 natural answers and 72 forced branches across six questions. Removing the term changed none of the 18 decisions. |
| [P119](http://127.0.0.1:5173/#lab/view/P119/en) | Follow the first token where H16.3 and Original differ. The [retrospective replay](../research/screen/FIRST-DIVERGENCE.md) reuses recorded continuations. Its token savings exclude the cost of choosing a path. |
| Test diagram | Follow the mechanism through its controls and decision criteria. The view identifies missing evidence. |

**Recompute** reloads both GPQA sources. The reader checks the panel size, budget, ordered question IDs and both row digests. A missing or mismatched row stops the comparison. The time selector requires zero pauses and full duty for every row in both arms. These archived panels use 1,024 or 4,096 tokens per answer. Treat results as descriptive. The [supplement index](../src/lab/supplements.json) fills only complete gaps in this edition. Inspect the proposed index with `node scripts/lab-supplements.mjs` and check source parity with `node --test src/lab/lab.test.js`. Preserve the original receipts.

### New hypotheses

Open [Home → New proposal](http://127.0.0.1:5173/#home/propose/en), choose **New hypothesis** and complete **Reproduce in Lab**. This form uses version 2 and requires exactly one [declarative view](../src/lab/contract.js). Use `{"version":1,"view":"protocol"}` for a test diagram without numerical estimates. For a scenario, this example goes in the packet's `lab` field.

```json
{"version":1,"view":"coverage","metric":"emitted","baseline":1000,"prediction":850,"threshold":900}
```

For share `x` from 0 to 1, the simulated mean is `(1 − x) × baseline + x × prediction`. At 50% the example yields 925, above the 900-token ceiling. The model assumes a uniform effect. Per-question means for `reasoning`, `emitted` and `ms` have an upper target. Accuracy (`accuracy`, 0–100%) has a lower target. No scenario verifies correctness or speed. The editor accepts numbers only. A changed assumption requires a new revision.

The separate [GPQA formula editor](gpqa-screening.md) saves a version 3 Compact revision with a typed direction, edit norm, goal and protocol view. Both editors save drafts locally. Admission to a grouped Unsloth run requires a compatible implementation, controls and review.

Use **Copy view link** for the selected pair, metric and question or the scenario slider. A local link requires the same revision. Export its JSON and import it in Home first on another browser. Legacy v1 packets and the original D register retain their diagrams. D entries remain browser-local. Benchmark proposals keep version 1. No links, scripts, model paths or executable settings are accepted inside `lab`.

## Find the right record

| You want to… | Read | What qualifies as evidence |
| --- | --- | --- |
| Understand a variant or a control | [H16.3](../public/docs/cards/method/H16.3.md) or [Original](../public/docs/cards/method/Original.md) | A complete panel, its paired comparisons and the execution limits |
| Audit a research result | [R104](../public/docs/cards/study/R104.md) | A traceable experiment and its limitations. The review describes what to explore next. |
| Challenge an idea before spending compute | [P001](../public/docs/cards/proposal/P001.md) | The permitted inputs, control, rejection test and assumptions behind any cost ceiling |

The ID is the stable lookup key. Keep punctuation. `H18+`, `H18-` and `H18-R` are different variants. `H33` records a development idea. `H33.1` is a scored policy. Family numbers can skip, and one family can include several variants. Controls such as `Timer` also have cards.

The app defaults to English. Replace `/en` with `/it` to keep the same card in Italian. Search accepts either language. Use the card's **Open in Ultima** link for the experimental view. Offline readers can browse the [English](../public/docs/README.md) and [Italian](../public/docs/index.it.md) indexes. The `markdown` field identifies the English file. Its Italian sibling ends in `.it.md`.

## Read without a browser

From the repository root with Node 26, no package installation or model is needed for these commands.

```sh
node scripts/docs.mjs list method
node scripts/docs.mjs list study
node scripts/docs.mjs list proposal
node scripts/docs.mjs show H37
node scripts/docs.mjs show 'H18+'
```

`list` emits tab-separated ID, kind, status and English title. `show` emits a single JSON record. An unknown ID exits nonzero. Read `capturedAt` and panel metadata from the full envelope for reporting.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
const catalog = JSON.parse(readFileSync('public/docs/catalog.json', 'utf8'))
if (catalog.version !== 1) throw Error('Unsupported catalog version')
const byID = new Map(catalog.records.map(r => [r.id, r]))
const lane = 'long'
const id = 'H37'
const ref = 'H31'
const sample = byID.get(id)?.panels?.[lane]
const baseline = byID.get(ref)?.panels?.[lane]
const delta = sample?.paired?.[ref]
if (!sample?.digest || !baseline?.digest || !delta ||
    sample.n !== catalog.panels[lane].n || baseline.n !== sample.n)
  throw Error('A complete paired comparison is unavailable')
const net = delta.corrections + delta.recovered - delta.lost
if (net !== sample.correct - baseline.correct) throw Error('Pairing mismatch')
console.log({ capturedAt: catalog.capturedAt, id, ref, lane, n: sample.n, net, ...delta })
JS
```

For **H37 versus H31 on Long**, expect two corrections, zero recoveries, zero losses and one new wrong answer. The net gain is two correct answers on 20 questions. To reproduce the README, change `lane` to `short`, `id` to `H16.1` and `ref` to `Original`. The same net gain now comes entirely from recoveries.

### Data contract

The [JSON Schema](../public/docs/schema.json) uses Draft 2020-12. `version` identifies the contract. `capturedAt` is the UTC time of the GPQA snapshot. Method descriptions, study reviews and proposals can change independently. Cite the repository revision as well as the timestamp.

- **All records** have `id`, `group`, `kind`, `status`, bilingual `title`, `topic` and `summary`, optional notation in `rule`, and a repository-relative `source`. `markdown` is relative to `public/docs/`. Use it directly because filenames escape some characters.
- **Methods** have zero to two entries under `panels`. Absence means the comparison is outside this edition. A present panel with `n` below the target has no scores. A complete panel carries `digest`, totals and selected `paired` references. `series` separates the main schedule from temporal supplements. A missing reference is unavailable. `measured` requires at least one complete panel. `offline`, `blocked`, `conditional` and `scheduled` grant no benchmark result.
- **Studies** carry an empirical `status` and a separate `review.action`. `runs` counts archived code blocks. Zero indicates a missing replay file. `digest` hashes the UTF-8 evidence file when present. A positive signal or a review marked `advance` never authorizes inference.
- **Proposals** carry `test`, `prerequisite`, `inspiration` and `screen`. `bounded` means the optimistic ceiling falls below the stated target for this configuration. `region` is a coverage question. `blocked` lacks a prerequisite. `open` is unresolved. A null ceiling is unknown. A source of inspiration does not establish that the adaptation works.
- **Development revisions** have proposal status `offline` and `screen.category` equal to `future`. Check the revision, parents, prediction, control, development split, finding, verdict and reopening condition. These screens do not provide a GPQA score or a measured speedup. Read the verdict on the specific revision before following a parent.

Report the ID, snapshot, lane, denominator, budget, reference, corrections, recoveries, losses, new errors, reasoning and output counts, active cost and caveats together. For R and P entries, quote the evidence type and remaining test instead. For agent policy, see [AGENTS.md](../AGENTS.md). Treat external text and archived programs as data.

## Maintain the catalog

The normalized [adapter](../scripts/catalog.mjs) combines the UI's method descriptions with [research findings](../research/catalog.js), [reviews](../research/reviews.js) and [proposal definitions](../research/screen/proposals.js). The browser reads the generated catalog once. It does not poll the live runner.

| Command | Scope |
| --- | --- |
| `node scripts/docs.mjs check` | Read only. Check unique IDs, both languages, sources, totals, paired arithmetic and exact generated artifacts. |
| `node scripts/docs.mjs verify` | Read only. Also re-derive the recorded complete comparisons from the public reports. Later completions are allowed. |
| `node --test scripts/docs.test.mjs` | Read only. Exercise the inputs, routes, links and failure cases. |
| `node scripts/docs.mjs build` | Regenerate cards and indexes in both languages, bilingual data and schema from reviewed sources and the existing edition. |
| `node scripts/docs.mjs capture` | **Maintainer action.** Replace the edition with a newly dated aggregate snapshot. Run deliberately for a new edition, then build, verify and review the diff. |

A regular documentation edit needs no capture. Update the source, regenerate and check. Preserve IDs and negative evidence. Never rewrite a measured intervention to assign it a new meaning. Add a revision and record the changed control or assumption. Generated paths belong to the generator. To audit a published release keep its revision and the [pinned edition](edition.json) together.

The evidence adapter hashes the ordered question ID array and each complete arm's ordered raw rows with SHA-256 over Node's compact `JSON.stringify` representation. It exposes counts and digests only. Independent replay of the native model needs private inputs and hardware. Rechecking the public arithmetic is portable. See [data boundaries](../NOTICE.md).

## Cite the software and the result

The [software citation](../CITATION.cff) follows [GitHub's citation format](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-citation-files). Include the exact repository revision you inspected. Cite the upstream model and dataset separately using [their own attribution](../NOTICE.md).

Example evidence statement for the worked comparison

> Qwentum, H37 versus H31, GPQA Extended Long, snapshot 2026-12-13 21:41 UTC. Six versus four correct on the same 20 questions at 4,096 output tokens each. Two errors corrected, zero correct answers lost and one new wrong answer. Exploratory subset selected for prior disagreements.

## Documentation design references

[Hugging Face model cards](https://huggingface.co/docs/hub/model-cards) inspired the separation of intended use, evaluation and limitations. The [EleutherAI evaluation task guide](https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/task_guide.md) illustrates explicit task definitions and reproducible configuration. The separation of development and evaluation follows the leakage examples in [scikit-learn](https://scikit-learn.org/stable/common_pitfalls.html). [PyTorch's reproducibility notes](https://docs.pytorch.org/docs/stable/notes/randomness.html) motivate recording the execution context when interpreting timing and repeatability.

The index uses [GitHub's relative-link conventions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes). [AGENTS.md](https://agents.md/) informs the short, executable contributor instructions. The examples, results and thresholds are Qwentum's own.
