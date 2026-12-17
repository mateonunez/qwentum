# Qwentum documentation

**English** · [Italiano](it.md) · [Project overview](../README.md)

Qwentum compares language models one question at a time. You can check a recorded result, explore how a change works, or design a test that could disprove it. The public examples use Qwen4 and run on your own computer.

## First visit

**Try this on GitHub.** Open [H16.1 · Early protection](../public/docs/cards/method/H16.1.md) and find GPQA Short. It gained two correct answers over Original. Which answers changed? Check the **Original** row in the paired comparison. Both were recoveries from unfinished attempts. [Follow one of them on screen](walkthrough.md#read-an-archived-result).

| I want to… | Start here | What I need |
| --- | --- | --- |
| Check the latest measured results | [Day Zero and the Original pilot](calibration.md) · [Count-only JSON](results/2026-12-17.json) | Just this repository |
| Review the next study | [500-question design](decisions.md#independent-confirmation) · [External review](decisions.md#external-review-before-confirmation) | The design is public. Reviewing the questions requires supervised local access. |
| Understand the scores | [Worked comparisons](METHODS.md) · [Glossary](../CONTEXT.md) | Just this repository |
| Look up a method, study or proposal | [Catalog](../public/docs/README.md) · [Research films](films.md) | Cards, transcripts and video files are included |
| Use the interactive app | [Quick start](../README.md#quick-start) · [Setup and troubleshooting](local-development.md) | Node.js 26 and npm |
| Check a result in code | [CLI and JSON example](HYPOTHESES.md#read-without-a-browser) · [Agent guide](../public/llms.txt) | Node.js 26, no package install |
| Suggest an experiment | [Decisions](decisions.md) · [Research handoff](../research/SCOUT.md) | A prediction, a control and a result that would change your mind |

Links to `127.0.0.1:5173` open the app after you [start the development server](local-development.md#edit-the-app). A clean checkout shows recorded results and plan previews. Private reasoning traces, live trials and scheduling require the operator’s local setup.

## Your next round in Home

In [Overview](http://127.0.0.1:5173/#home/live/en), open **GPQA screening history** to revisit finished rounds. The technical pilot and independent confirmation each count their own trials. Earlier GPQA results help estimate timing. They never add to either counter. A paused pilot needs a separate go-ahead.

1. **Check the idea.** In [Decisions](http://127.0.0.1:5173/#home/decisions/P118/en), compare a prediction with the evidence. A proposal can have several implementations. Only [registered versions with controls](gpqa-screening.md#choose-the-comparison) can enter a round.
2. **Screen on GPQA.** [Short](http://127.0.0.1:5173/#home/ud-round-short/plan/en) tests 11 questions. [Long](http://127.0.0.1:5173/#home/ud-round-long/plan/en) tests 20 different ones. Inspect the [Day Zero plan](grouped-gpqa.md#day-zero) and [schedule a round](grouped-gpqa.md#schedule-a-round) on the operator Mac.
3. **Review the result.** Compare gains, losses and time on [matched questions](benchmarks.md#interpret-the-results). A promising result still needs [independent confirmation](decisions.md#independent-confirmation).
4. **Check the task budget.** The [official pilot](benchmarks.md#budget-for-original) starts with Original on three selected tasks. A reservation records the intended start and end times. Starting work requires separate approval.

[Watch the scheduling demo](walkthrough.md#video-transcript-and-controls) · [Operator reference](benchmarks.md) · [Execution contracts](../benchmark/CONTRACTS.md)

## Lab and research

<details>
<summary>Browse experiments by question, from weight edits to stopping early</summary>

| I want to… | Start here |
| --- | --- |
| Find a method by name or ID | [Catalog](../public/docs/README.md) · [JSON](../public/docs/catalog.json) · [Schema](../public/docs/schema.json) |
| Audit a result or query it from an agent | [Worked comparisons](METHODS.md) · [Catalog contract and CLI](HYPOTHESES.md) |
| Understand a score | [Vocabulary](../CONTEXT.md) and [Ultima](../benchmark/ULTIMA.md) |
| Reproduce a hypothesis visually | [Lab](http://127.0.0.1:5173/#lab/en) · [Reading a graph and saving a revision](HYPOTHESES.md#lab-contract) |
| Trace a paper to a proposal | [Research and sources](http://127.0.0.1:5173/#hypotheses/research/en) · [Worked example](benchmarks.md#from-a-paper-to-a-proposal) |
| See how a weight can move a future decision | [Future-Weight Programming](../research/screen/FUTURE-WEIGHTS.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P102/en) |
| Inspect historical rival recovery and switch margins | [Historical Rival Distillation](../research/screen/HISTORICAL-RIVAL.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P106/en) |
| Compare confidence, motion and residual states | [Answer stability](../research/screen/ANSWER-STABILITY.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P111/en) |
| Test phase changes and attention memory | [P112–P115](../research/screen/PHASE-MEMORY.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P115/en) |
| Inspect how one token changes a forced answer | [P116 protocol and results](../research/screen/FIRST-PASSAGE.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/view/P116/en) |
| Choose a continuation when text repeats | [P117 · Interference Memory](../research/screen/INTERFERENCE-MEMORY.md) · [Lab](http://127.0.0.1:5173/#lab/future/P117/en) · [Separate audit of forced answers](../research/screen/UD-DRAW-AUDIT.md) |
| Decide whether to stop reasoning early | [P118 · Semantic Convergence](../research/screen/SEMANTIC-CONVERGENCE.md) · [First decisions, H2 and calibration](http://127.0.0.1:5173/#lab/future/P118/en) |
| Distinguish a correction from a change of answer | [Development replay and controls](../research/screen/REPAIR-DIRECTION.md) · [Research context](../research/screen/REPAIR-REFERENCES.md) |
| Decide whether more reasoning helps | [Prefix geometry, stopping and the P119 sampler](../research/screen/PREFIX-STUDIES.md) · [Block sensitivity](../research/screen/FUTURE-MATH.md) |
| Compare the first differing token | [P119 · First Divergence](../research/screen/FIRST-DIVERGENCE.md) · [Interactive replay](http://127.0.0.1:5173/#lab/view/P119/en) |
| Read the measured native results | [Sampler sensitivity, P118 exits and P117 sequence checks](../research/screen/NATIVE-STUDY.md) |
| Test a proposal cheaply | [Screening](../research/screen/README.md) and [replay archive](../research/README.md) |

</details>

## Earlier comparisons

<details>
<summary>Explore Ultima, Future, the Compact editor and earlier token budgets</summary>

[Archive](http://127.0.0.1:5173/#archivio/en) holds earlier comparisons including Ultima and Future. The [archived evening plan](evening.md) describes the earlier pilot. Its status reflects the time of capture. Short and Long use 11 and 20 different questions. Isolating the budget effect requires the same questions at both limits.

| I want to… | Start here |
| --- | --- |
| Review the Future GPQA comparison | [P112 on H37 and H29, controls and P106](future-gpqa.md) · [Archive](http://127.0.0.1:5173/#home/ud-future/en) |
| Draft a comparison without running a model | [Local plans](http://127.0.0.1:5173/#home/plans/en) · [Add a registered edit](benchmarks.md#add-a-registered-hypothesis) |
| Draft a Compact experiment | [Compact screening](gpqa-screening.md) · [New hypothesis](http://127.0.0.1:5173/#home/gpqa/create/en) · [New variant](http://127.0.0.1:5173/#home/gpqa/new/en) |
| Estimate the cost of a larger budget | [Original at 64K, 128K and 256K](benchmarks.md#budget-for-original) |
| Inspect the actual weights | [Weight-space programming](../WEIGHT-SPACE-PROGRAMMING.md) and [BF16 checks](../src/physics.test.js) |
| Understand the wave analogy | [Quantum computing and classical simulation](../QUANTUM-COMPUTING.md) |
| Compare the original 347° edit | [Local paired experiment](../benchmark/README.md) and [GPQA](../benchmark/GPQA.md) |
| Inspect a stopping decision | [First-hit diagnostics](../benchmark/ULTIMA-DIAGNOSTICS-v1.md) and [H33](../benchmark/H33.md) |

</details>

## Reproduce a comparison

For the public example, run `node scripts/docs.mjs verify` and check [the paired counts](HYPOTHESES.md#read-without-a-browser). This checks the recorded evidence. To collect new answers, start with the [Apple Silicon baseline](benchmarks.md#check-original-first) in a separate run.

Record the Git revision, plan digest, model, runtime, task ID, version, budget and reference. Keep the stop reason separate from the grade. A file saved before a timeout can still pass a task’s tests. Missing verification leaves the outcome unknown. Share only reviewed summaries and [permitted data](../NOTICE.md).

## Where the numbers come from

The public catalog records a [dated Compact comparison](edition.json). Home can show newer local results. Always cite the panel, reference and edition you actually used. [How to cite a result](HYPOTHESES.md#cite-the-software-and-the-result).

```mermaid
flowchart TD
  Plan["Approved plan and private inputs"] --> Run["Local inference"]
  Run --> Local["Private results in Home"]
  Local --> Review["Review for publication"]
  Review --> Reports["Public reports and archive"]
  Reports --> Edition["Dated catalog edition"]
  Studies["Studies and proposals"] --> Edition
  Edition --> Cards["Bilingual cards and JSON"]
```

## Tools and contributions

[Static build](local-development.md#explore-the-public-build) · [Contributing](../CONTRIBUTING.md) · [Agent rules](../AGENTS.md) · [Data and licenses](../NOTICE.md) · [Security](../SECURITY.md)
