# Qwentum

**A local lab for testing language model edits.** Design a weight change, compare answers question by question and see what it costs in reasoning tokens and time.

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
  <a href=".nvmrc"><img src="https://img.shields.io/badge/Node.js-26-green.svg" alt="Node.js 26"></a>
</p>

[Quick start](#quick-start) · [Try a hypothesis](#try-a-new-hypothesis) · [Plan a comparison](#plan-a-comparison) · [Hypotheses](public/docs/README.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

Documentation in [English](docs/index.md) and [Italian](docs/it.md)

## Quick start

Use Node.js 26 and npm in a fresh checkout. The browser lab includes a small Qwen4 weight extract and recorded results. You can explore both without a model installation, API key or GPU.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

The links below open the local app on port 5173. Keep the development server on loopback. For a read-only deployment, use the [static build](docs/local-development.md#explore-the-public-build).

## Try a new hypothesis

Can a model stop reasoning sooner and still keep every answer it got right? Give the idea a name and a prediction, then check it against a control.

1. Open [Home → Tools → New hypothesis](http://127.0.0.1:5173/#home/gpqa/create/en). Name it **Orthogonal close**.
2. Select **Projection** to enter `perp(O - E, C)`. Keep the edit norm at `0.120` and the goal **Save time and tokens**.
3. Choose **Save and prepare**. Inspect the three versions and 93 planned generations. This saves a local revision and leaves the model idle.

Here C closes reasoning, O opens it and E ends a message. The formula removes the part of O − E that points along C. Qwentum adds the resulting direction to C at the chosen size. It also prepares a shuffled direction of equal size before Q8 rounding. Comparing both edits with Original helps separate the effect of direction from the effect of changing the weights at all.

<p align="center">
  <a href="docs/assets/new-hypothesis.png"><img src="docs/assets/new-hypothesis.png" width="900" alt="A new GPQA hypothesis with its formula, expected savings, shuffled control and Short and Long plans. The preview has no measured results."></a>
</p>

On a [prepared operator Mac](docs/gpqa-screening.md), **Check plan** rebuilds the edits, checks the local model and reports how many weights actually changed. **Confirm and start** is a separate action. [Live](http://127.0.0.1:5173/#home/gpqa/runs/en) shows the results, traces and pause or resume controls. The formula above is an example to test. No accuracy or speed gain is implied.

## Plan a comparison

[Home](http://127.0.0.1:5173/#home/live/en) shows the next decision. [Short](http://127.0.0.1:5173/#home/ud-round-short/plan/en), [Long](http://127.0.0.1:5173/#home/ud-round-long/plan/en) and [official benchmarks](http://127.0.0.1:5173/#home/official/plan/en) share one layout. Choose versions in **Plan**, inspect **Questions & reasoning**, then check **Ranking** and **Analysis**.

On a prepared Mac, open [Decisions](http://127.0.0.1:5173/#home/decisions/P119/en) and choose **Add to Short** for a reviewed contract. Change the picks or carry them forward. The **Manual** label identifies exceptions to the selection rule. Saving preserves prior measurements. GPQA requires a separate launch confirmation. Official picks are nominations for review. See the [operator guide](docs/grouped-gpqa.md) and [decision criteria](docs/decisions.md).

| Goal | Start here | Available with a fresh checkout |
| --- | --- | --- |
| Understand an edit | [Lab](http://127.0.0.1:5173/#lab/weights/en) | Inspect a BF16 weight slice, change the angle and phase, save a browser experiment. |
| Design a Compact GPQA experiment | [New hypothesis](http://127.0.0.1:5173/#home/gpqa/create/en) or [New variant](http://127.0.0.1:5173/#home/gpqa/new/en) | Create a direction from the original output rows or scale a registered edit. Preview the panel sizes and token budgets. |
| Screen a candidate | [GPQA screening](http://127.0.0.1:5173/#home/ud-round-short/en) | Preview the Short group and the rules for adding previous winners and exceptions to Long. |
| Check the budget | [Official benchmarks](http://127.0.0.1:5173/#home/official/en) | Inspect the 128K window, the separate task budget and the checks required before transfer. |
| Audit a result | [Compact Q8 results](http://127.0.0.1:5173/#home/gpqa/en) and [catalog](public/docs/README.md) | Compare paired answers, corrections, recoveries, losses and cost. |
| Review earlier transfer plans | [Local plans](http://127.0.0.1:5173/#home/plans/en) | Choose compatible methods, check budgets and save revisions. |

The [Unsloth UD-IQ3_XXS protocol](docs/benchmarks.md#check-original-first) on Apple Silicon supports a [12-question local check](http://127.0.0.1:5173/#home/baseline/en) and a separate [GPQA Original run](http://127.0.0.1:5173/#home/ud-gpqa/en). Open the [paired comparison](http://127.0.0.1:5173/#home/ud-study/en) for H1, H2 and H3 and the [guide](docs/benchmarks.md#gpqa-on-unsloth) for loop checks and transfer criteria. The older GPQA and Compact experiments require their original runtime and private inputs. The [small BF16 extract](NOTICE.md#model-extract) supports browser experiments. The lab runs classical computations. In one [347° experiment](benchmark/README.md), 4,086 weights changed while all 48 generated sequences stayed identical.

**GPQA Short and Long use different questions.** The panels contain 11 and 20 selected questions. Their results are exploratory. Testing another idea on the same questions cannot establish independent replication.

The [Compact transfer pilot](docs/benchmarks.md) starts with Original on one Coq proof, one DeepSWE issue and one NL2Repo project. Adding [H29](public/docs/cards/method/H29.md) and [H31.4](public/docs/cards/method/H31.4.md) yields nine planned trials. The pilot measures local feasibility. The [registry](benchmark/bench-registry-v1.json) records compatibility, and each target task needs separate evidence.

## Read a result in one minute

Open the archived [GPQA Short → E30 → H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/en). Original reached the 1,024-token limit. H16.1 used 237 reasoning tokens and answered correctly. Select **Ranking → All metrics** to see how that example fits the panel.

<p align="center">
  <a href="docs/assets/paired-results.png"><img src="docs/assets/paired-results.png" width="900" alt="Question E30 selected for H16.1. The grid pairs answers by question and the inspector shows 237 reasoning tokens, 240 total tokens and 7.90 seconds of active time."></a>
</p>

| GPQA Short · 11 questions | Correct | Wrong | Unfinished | Reasoning tokens | Active time |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Original](public/docs/cards/method/Original.md) | 5 | 3 | 3 | 6,141 | 147.04 s |
| [H16.1 · Early protection](public/docs/cards/method/H16.1.md) | 7 | 4 | 0 | 3,837 | 105.04 s |

**Where did the two extra correct answers come from?** Both were unfinished on Original. The third unfinished answer became wrong. H16.1 preserved all five correct answers and fixed zero explicit mistakes. This is a small exploratory comparison on Qwen4 Compact. [Ultima](benchmark/ULTIMA.md) documents how the questions were chosen and when timing conditions changed.

## Explore the experiments

| Open locally | What you can do |
| --- | --- |
| [Home](http://127.0.0.1:5173/#home/live/en) | Check screening and official task progress separately. Follow a local run or manage plans. |
| [Proposals](http://127.0.0.1:5173/#home/propose/en) | Define the control and a result that would rule out your idea. |
| [Hypotheses](http://127.0.0.1:5173/#hypotheses/en) | Search bilingual cards by ID or name. Open the source, evidence and limits. |
| [Ultima](http://127.0.0.1:5173/#ultima/tests/en) | Inspect benchmark membership, token limits, scoring and the order of the tests. |
| [Archive](http://127.0.0.1:5173/#archivio/en) | Inspect previous GPQA panels, supplements and the stopped budget pilot. |

In the [weight explorer](http://127.0.0.1:5173/#lab/weights/en), keep columns **233** and **466**, set the mixing angle to **45°** and move the relative phase from **90°** to **347°**. Watch how BF16 rounding changes the result.

<p align="center">
  <a href="docs/assets/weight-interference.png"><img src="docs/assets/weight-interference.png" width="900" alt="Qwentum Lab showing how two Qwen4 weight columns mix at a 90 degree phase and how BF16 rounding changes the result."></a>
</p>

## Work from the terminal

Inspect a record, list studies and check the catalog against the pinned edition. The full [contribution checks](CONTRIBUTING.md#local-checks) include a separate model-free Python suite.

```sh
node scripts/docs.mjs show H16.1
node scripts/docs.mjs list study
npm run verify
```

An agent can read the [JSON catalog](public/docs/catalog.json) and [schema](public/docs/schema.json) without the web app. Try asking it to compare H16.1 with Original, separating corrected mistakes from recovered timeouts and listing the controls still missing. [AGENTS.md](AGENTS.md) describes the working agreements.

## Contribute

A useful [hypothesis](.github/ISSUE_TEMPLATE/hypothesis.md) gives a prediction, a cheaper control and a way to prove it wrong. Start with the [contribution guide](CONTRIBUTING.md). Please report sensitive findings [privately](SECURITY.md).

When [citing Qwentum](CITATION.cff), include the Git revision. For experiment results, give the [edition, panel and reference method](docs/HYPOTHESES.md#cite-the-software-and-the-result) so readers can recover the same comparison.

Qwentum’s original code and documentation are [MIT licensed](LICENSE). See [data and attribution](NOTICE.md) for model and dataset sources.
