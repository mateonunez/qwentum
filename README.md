# Qwentum

**Can a language model answer sooner without losing answers it already gets right?** Qwentum is an open-source lab for testing that question. Change a model weight or the rule that selects the next token, then compare both versions on the same questions. See which mistakes were fixed, which answers got worse and how much time the change saved.

The examples use Qwen4. You can inspect the evidence on GitHub or run the viewer locally without a GPU, a model download or an API key.

[Quick start](#quick-start) · [Visual guide](docs/walkthrough.md) · [Experiment catalog](public/docs/README.md) · [Latest results](docs/calibration.md) · [Italiano](docs/it.md)

[![GPQA Short on Qwen4 Compact. Each row is a version, each column is a question. The selected H16.1 result on E30 shows a correct answer in 240 tokens.](docs/assets/paired-results.png)](docs/walkthrough.md#read-an-archived-result)

## Did the model fix a mistake or finally finish?

[H16.1](public/docs/cards/method/H16.1.md) changes how strongly the model favors ending its reasoning. We gave it and [Original](public/docs/cards/method/Original.md), the unmodified model, the same 11 graduate-level science questions from GPQA. Each answer had a 1,024-token limit.

| GPQA Short · Qwen4 Compact | Original | H16.1 |
| --- | ---: | ---: |
| Correct | 5 | 7 |
| Wrong | 3 | 4 |
| Invalid format | 0 | 0 |
| Unfinished | 3 | 0 |
| Tokens generated | 6,173 | 3,880 |
| Active time | 147.04 s | 105.04 s |

**Two more correct answers, zero wrong answers fixed.** H16.1 kept all five correct answers and finished the three that ran out of tokens. Two were right and one was wrong. On E30, the highlighted question, it used 237 tokens for reasoning and 240 in total.

These are [recorded results from 13 December 2026](docs/edition.json). The [17 December study](docs/calibration.md) used a different quantization and runtime. It illustrates why we repeat the comparison before moving to coding tasks. Both studies used small, previously seen question sets.

**Would simply asking for an answer sooner work as well?** None of the 14 changes tested on 17 December met the transfer criteria on both GPQA panels. The [next study](docs/decisions.md#independent-confirmation) compares four candidates with Original and two controls. Deadline saves the last 32 tokens for the answer. Fixed Clock ends reasoning at a preset token count. The study reserves 250 MMLU-Redux questions for validation and 250 others for replication. The 12-question rehearsal and earlier GPQA answers stay out of both scores.

## Quick start

**On GitHub** open the [H16.1 card](public/docs/cards/method/H16.1.md#gpqa-short--1024-tokens) and find the row comparing it with Original. The [worked examples](docs/METHODS.md) explain the counts.

**On your computer** install Node.js 26 and npm, then run these commands.

```sh
git clone https://github.com/mateonunez/qwentum.git
cd qwentum
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [E30 in the archive](http://127.0.0.1:5173/#home/short/E30/H16.1/en). Select **Original** in the same column, then **Ranking** for the totals. Links to `127.0.0.1` work while the local server is running. Keep it on loopback. For a read-only viewer use the [static build](docs/local-development.md#explore-the-public-build).

## How an idea becomes an experiment

| Step | What you can check |
| --- | --- |
| 1. Describe a change | Start with a [prediction, a simpler control and a reason to reject the idea](docs/decisions.md). Explore a small sample of real weights in the [Lab](WEIGHT-SPACE-PROGRAMMING.md). |
| 2. Compare answers | [GPQA Short and Long](docs/grouped-gpqa.md) use different questions and budgets. Check each panel separately. A gain on one question can hide a loss on another. |
| 3. Confirm the result | Freeze the rule and [test on fresh question groups](docs/decisions.md#independent-confirmation). A replay on existing answers is exploratory. |
| 4. Try a real task | [Calibrate Original](docs/calibration.md) on selected tasks from Terminal-Bench, DeepSWE and NL2Repo. A pilot on one task cannot establish a suite score. |

The checkout includes recorded comparisons, the catalog and a small weight extract. Home previews local plans. Collecting new answers requires separately obtained inputs, an inference runtime, isolated task environments and operator approval. Prompts, answer keys and traces from private benchmarks stay local.

[Watch the 32-second scheduling demo](docs/assets/portal-en.mp4) · [Transcript and controls](docs/walkthrough.md#video-transcript-and-controls) · [Research films](docs/films.md) · [Documentation](docs/index.md)

## Check the evidence

Read a single record and verify the dated catalog from the repository root with Node.js 26. These commands need no package install.

```sh
node scripts/docs.mjs show H16.1
node scripts/docs.mjs verify
```

For programmatic use, start with the [agent guide](public/llms.txt), [catalog JSON](public/docs/catalog.json), [schema](public/docs/schema.json) and [paired comparison example](docs/HYPOTHESES.md#read-without-a-browser). Cite the [software revision](CITATION.cff), [edition, panel and reference](docs/HYPOTHESES.md#cite-the-software-and-the-result).

## Contribute

[Propose an experiment](.github/ISSUE_TEMPLATE/hypothesis.md), [report a bug](.github/ISSUE_TEMPLATE/bug_report.md) or follow the [contribution guide](CONTRIBUTING.md) and [repository rules](AGENTS.md). Negative results with reproducible checks are welcome. [Report security issues privately](SECURITY.md).

[MIT license](LICENSE) for Qwentum code and documentation · [Data, model and media credits](NOTICE.md) · [Changelog](CHANGELOG.md)
