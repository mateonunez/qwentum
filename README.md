# Qwentum

**A local lab for testing changes to language models.** Explore a weight edit, follow it into a benchmark and see exactly which answers changed, how many tokens they took and what they cost.

<p align="center">
  <a href="docs/assets/weight-interference.png"><img src="docs/assets/weight-interference.png" width="900" alt="Qwentum Lab showing how two Qwen4 weight columns mix at a 90 degree phase and how BF16 rounding changes the result."></a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
  <a href=".nvmrc"><img src="https://img.shields.io/badge/Node.js-26-green.svg" alt="Node.js 26"></a>
</p>

[Quick start](#quick-start) · [Hypotheses](public/docs/README.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

Documentation in [English](docs/index.md) and [Italian](docs/it.md)

## Quick start

Use Node.js 26 and npm in a fresh checkout. The browser lab includes a small Qwen4 weight extract and recorded results. You can explore both without a model installation, API key or GPU.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open the [Lab](http://127.0.0.1:5173/#lab/en). Keep columns **233** and **466**, set the mixing angle to **45°** and move the relative phase from **90°** to **347°**. Watch the projection change. **Save to archive** keeps the experiment in this browser.

What happened when the model actually answered questions? In the [original English experiment](benchmark/README.md), the 347° edit changed 4,086 weight values. All 48 generated token sequences stayed identical. The lab runs classical calculations. The wave display illustrates the math.

## Read a result in one minute

Open [GPQA Short → E30 → H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/en). Original reached the 1,024-token limit. H16.1 used 237 reasoning tokens and answered correctly. Select **Ranking → All metrics** to see how that example fits the panel.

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
| [Home](http://127.0.0.1:5173/#home/live/en) | Inspect a question, switch the reference and compare completed panels. |
| [Screening](http://127.0.0.1:5173/#home/screen/en) | Refine a proposal, name its control and describe a result that would rule it out. |
| [Hypotheses](http://127.0.0.1:5173/#hypotheses/en) | Search bilingual cards by ID or name. Open the source, evidence and limits. |
| [Ultima](http://127.0.0.1:5173/#ultima/tests/en) | Inspect benchmark membership, token limits, scoring and the order of the tests. |
| [Archive](http://127.0.0.1:5173/#archivio/en) | Revisit early experiments and saved lab settings. |

**Status.** This is an experimental, local-first project. The included snapshots reflect their capture time. Opening the dashboard starts no inference. Live responses, private prompts and answer keys require a separately prepared local environment. Keep the development server on loopback. See [local setup](docs/local-development.md).

## Work from the terminal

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
