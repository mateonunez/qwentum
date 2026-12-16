# Qwentum

**A local lab for testing changes to language models.** Compare two versions on the same questions. See which mistakes they fixed, which answers they lost and what the difference cost in tokens and time.

[Get started](#quick-start) · [Watch the tour](docs/assets/portal-en.mp4) · [Browse hypotheses](public/docs/README.md) · [English guide](docs/index.md) · [Guida italiana](docs/it.md)

[![Home shows a simulated Long schedule, its five versions, trial count and time zone. Short is complete and the official pilot awaits review.](docs/assets/schedule-overview.png)](docs/walkthrough.md)

*Operator view with a simulated schedule.* [Follow the walkthrough](docs/walkthrough.md) or [watch in Italian](docs/assets/portal-it.mp4). A fresh checkout opens the public preview.

## Quick start

Use Node.js 26 and npm. The browser lab ships with a Qwen4 weight sample, recorded comparisons and a bilingual catalog. You can explore them without a model installation, API key or GPU.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [Home](http://127.0.0.1:5173/#home/live/en). Keep the development server on loopback. For a read-only deployment, use the [static build](docs/local-development.md#explore-the-public-build).

| If you want to… | Start here |
| --- | --- |
| Understand a result | Compare [H16.1 and Original on E30](http://127.0.0.1:5173/#home/short/E30/H16.1/en) in the Compact archive. |
| Check a claim | Open [H37](http://127.0.0.1:5173/#hypotheses/H37/en), inspect the cited work and change the reference from Original to H31. |
| Explore a weight edit | In [Lab](http://127.0.0.1:5173/#lab/weights/en), move the relative phase from 90° to 347° and inspect the rounded weights. |
| Propose a test | Write a [prediction and control](http://127.0.0.1:5173/#home/propose/en), then review the [admission rules](docs/decisions.md). |
| Plan the next round | Review [GPQA Short](http://127.0.0.1:5173/#home/ud-round-short/plan/en), [GPQA Long](http://127.0.0.1:5173/#home/ud-round-long/plan/en) and the [official pilot](http://127.0.0.1:5173/#home/official/plan/en). |

## Read a result in one minute

[Question E30](http://127.0.0.1:5173/#home/short/E30/H16.1/en) illustrates why the previous outcome matters. Original reached its 1,024-token limit. H16.1 finished correctly using 237 reasoning tokens. Select **Ranking → All metrics** for the panel totals.

[![Archived GPQA Short grid with H16.1 on E30 selected. The inspector shows 237 reasoning tokens, 240 total and 7.90 seconds of active time.](docs/assets/paired-results.png)](docs/METHODS.md)

| Compact · GPQA Short | Correct | Wrong | Invalid | Unfinished | Reasoning tokens | Active time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](public/docs/cards/method/Original.md) | 5 | 3 | 0 | 3 | 6,141 | 147.04 s |
| [H16.1 · Early protection](public/docs/cards/method/H16.1.md) | 7 | 4 | 0 | 0 | 3,837 | 105.04 s |

**Both extra correct answers came from unfinished trials.** The third unfinished trial became wrong. H16.1 kept all five correct answers and corrected zero explicit mistakes. [Ultima](benchmark/ULTIMA.md) documents how this small exploratory panel was chosen and when timing conditions changed. The [catalog edition](docs/edition.json) pins the historical evidence. New local measurements stay separate.

## Plan a comparison

[Overview](http://127.0.0.1:5173/#home/live/en) connects three stages. The current GPQA workflow uses Qwen4 Unsloth UD-IQ3_XXS with llama.cpp on Apple Silicon. A prepared [operator environment](docs/benchmarks.md) supplies the model, private inputs and verified local receipts.

**[Day Zero](docs/grouped-gpqa.md#day-zero)** compares the same 15 versions at 37 of 42 layers on Metal. Short has 165 planned trials and Long has 300. Both start empty. The [archive](benchmark/gpqa-archive-v1.json) keeps the 31-layer measurements and the separate 37-layer pilot. The panels reuse exposed questions, so a gain still needs independent validation.

| Stage | What to decide | Size |
| --- | --- | --- |
| **GPQA Short** | Which registered candidates merit further testing against Original and their controls? | 11 questions × 1,024 generated tokens per answer |
| **GPQA Long** | Do the gains survive a different set of questions? Review manual picks separately. | 20 questions × 4,096 generated tokens per answer |
| **Official benchmarks** | Can Original complete a selected Terminal-Bench, DeepSWE and NL2Repo task under the proposed limits? | 128K context, up to 8,192 generated per turn and 128K generated across the task |

1. In [Decisions](http://127.0.0.1:5173/#home/decisions/P119/en), read the prediction, control and current evidence. **Add to Short** is available for supported contracts. In **Plan**, search by proposal, code or name. For example, P112 links H39 and H39.1 to their controls.
2. On the operator Mac, save a round and choose **Schedule** to authorize one GPQA start. Review the revision, time zone and pause time. **Overview → Manage** lets you change the times or cancel. Editing the roster creates another draft. [Scheduling guide](docs/grouped-gpqa.md#schedule-a-round).
3. Inspect **Questions & reasoning**, **Ranking** and **Analysis**. Local traces require the matching run. A pending trial has no grade. Compare paired changes before choosing the next group.

Repeated screening on these questions cannot establish independent replication. [Confirmation and transfer](docs/decisions.md#independent-confirmation) require fresh evidence. An official **reservation** saves a time window only. The Original pilot and any candidates need separate checks and approval. A pilot on selected tasks cannot establish a full suite score.

## Try a new hypothesis

Can a model stop reasoning sooner and keep every correct answer? A [new proposal](http://127.0.0.1:5173/#home/propose/en) records what would disprove the idea. For an executable **Compact Q8** example, use the separate formula editor.

1. Open [Tools → New hypothesis](http://127.0.0.1:5173/#home/gpqa/create/en). Name it **Orthogonal close**.
2. Choose **Projection** to enter `perp(O - E, C)`. Keep the edit norm at `0.120` and the goal **Save time and tokens**.
3. Review the preview. **Save and prepare** stores a local revision with Original, the edit and a shuffled control. The plan contains 93 generations. Starting requires the [Compact runtime and a separate confirmation](docs/gpqa-screening.md).

Here C closes reasoning, O opens it and E ends a message. The projection removes the component of O − E along C. A shuffled control with the same norm before Q8 rounding tests whether direction matters. The current Unsloth group accepts reviewed implementations with matching controls and runtime checks.

[![Formula editor with the Orthogonal close draft and a preview of the prediction, matched control and two panels.](docs/assets/new-hypothesis.png)](docs/gpqa-screening.md)

## Explore the experiments

[Lab](http://127.0.0.1:5173/#lab/weights/en) uses classical computations on a [small BF16 extract](NOTICE.md#model-extract). In one [347° comparison](benchmark/README.md), 4,086 weights changed and all 48 generated sequences stayed identical. The [research films](docs/films.md) explore three more cases with chapters, captions and transcripts.

[![Two columns of the Qwen4 projection at a mixing angle of 45° and a relative phase of 90°, with their combined weight and BF16 rounding readout.](docs/assets/weight-interference.png)](WEIGHT-SPACE-PROGRAMMING.md)

## Work from the terminal

Inspect a record, list studies and check the catalog against the pinned edition. The [local checks](CONTRIBUTING.md#local-checks) include a separate model-free Python suite.

```sh
node scripts/docs.mjs show H16.1
node scripts/docs.mjs list study
npm run verify
```

Agents can read the [JSON catalog](public/docs/catalog.json) and [schema](public/docs/schema.json). Follow the [research handoff](research/SCOUT.md) for a new finding and [AGENTS.md](AGENTS.md) for repository rules. Keep private prompts, answer keys, traces and operator state local.

## Contribute

A useful [hypothesis](.github/ISSUE_TEMPLATE/hypothesis.md) gives a prediction, a cheaper control and a way to prove it wrong. Start with the [contribution guide](CONTRIBUTING.md) and [changelog](CHANGELOG.md). Report sensitive findings [privately](SECURITY.md).

When [citing Qwentum](CITATION.cff), include the Git revision. For experiment results give the [edition, panel and reference method](docs/HYPOTHESES.md#cite-the-software-and-the-result) so readers can recover the same comparison.

Qwentum’s original code and documentation are [MIT licensed](LICENSE). See [data and attribution](NOTICE.md) for model and dataset sources.
