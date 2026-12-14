# Qwentum documentation

**English** · [Italiano](it.md) · [Project overview](../README.md)

| I want to… | Start here |
| --- | --- |
| Reproduce a hypothesis visually | [Lab](http://127.0.0.1:5173/#lab/en) · [Reading a graph and saving a revision](HYPOTHESES.md#lab-contract) |
| Draft a comparison without running a model | [Plan and live](http://127.0.0.1:5173/#home/live/en) · [Add a registered edit](benchmarks.md#add-a-registered-hypothesis) |
| Screen a new or measured hypothesis | [GPQA screening](gpqa-screening.md) · [New hypothesis](http://127.0.0.1:5173/#home/gpqa/create/en) · [New variant](http://127.0.0.1:5173/#home/gpqa/new/en) · [Live](http://127.0.0.1:5173/#home/gpqa/runs/en) · [Compare H37](http://127.0.0.1:5173/#home/gpqa/H37/en) |
| Trace a paper to a proposal | [Research and sources](http://127.0.0.1:5173/#hypotheses/research/en) · [Worked example](benchmarks.md#from-a-paper-to-a-proposal) |
| Set up a local trial and interpret the ranking | [Home and benchmark plans](benchmarks.md) · [Plan schema and registry](../benchmark/CONTRACTS.md) |
| Explore without a model | [Local setup](local-development.md) or [Guida in italiano](it.md) |
| See how a weight can move a future decision | [Future-Weight Programming](../research/screen/FUTURE-WEIGHTS.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P102/en) |
| Inspect historical rival recovery and switch margins | [Historical Rival Distillation](../research/screen/HISTORICAL-RIVAL.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P106/en) |
| Compare confidence, motion and residual states | [Answer stability](../research/screen/ANSWER-STABILITY.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P111/en) |
| Test phase changes and attention memory | [P112–P115](../research/screen/PHASE-MEMORY.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P115/en) |
| Understand a score | [Vocabulary](../CONTEXT.md) and [Ultima](../benchmark/ULTIMA.md) |
| Find a method by name or ID | [Catalog](../public/docs/README.md) · [JSON](../public/docs/catalog.json) · [Schema](../public/docs/schema.json) |
| Audit a result or query it from an agent | [Worked comparisons](METHODS.md) · [Catalog contract and CLI](HYPOTHESES.md) |
| Inspect the actual weights | [Weight-space programming](../WEIGHT-SPACE-PROGRAMMING.md) and [BF16 checks](../src/physics.test.js) |
| Understand the wave analogy | [Quantum computing and classical simulation](../QUANTUM-COMPUTING.md) |
| Compare the original 347° edit | [Local paired experiment](../benchmark/README.md) and [GPQA](../benchmark/GPQA.md) |
| Inspect a stopping decision | [First-hit diagnostics](../benchmark/ULTIMA-DIAGNOSTICS-v1.md) and [H33](../benchmark/H33.md) |
| Test a proposal cheaply | [Screening](../research/screen/README.md) and [replay archive](../research/README.md) |
| Review the next evaluation | [Screening and qualification](../benchmark/HYPOTHESIS-PIPELINE.md) and [transfer preparation](../benchmark/TRANSFER.md) |
| Make a change | [Contributing](../CONTRIBUTING.md), [agent guide](../AGENTS.md) and [data boundaries](../NOTICE.md) |

## Reproduce a comparison

**Before a run**, inspect [the three-task pilot](../benchmark/bench-tonight-v2.json). A new browser starts with Original. Try [adding H29 to the draft](http://127.0.0.1:5173/#home/compare/H29/en) and then H31.4 from the registry. With the default tasks and budgets the result is nine trials. Export the saved JSON and import it into another browser profile to check the plan digest and order. The [v3 registry](../benchmark/bench-registry-v1.json) lists Original and ten compatible edits. A catalog card alone cannot place a method in a run.

**After a run**, record the software revision, plan digest, runtime protocol, task ID, variant, budget and reference. Keep the stop reason separate from the grade. A file saved before a timeout can pass tests. If verification fails to produce a valid grade, the result stays missing. Compare only shared tasks under the same conditions. A single task per suite tests feasibility. Confirm any apparent improvement on fresh tasks.

**For public review**, share the plan and an appropriately reviewed summary. Leave prompts, keys, private traces, local machine paths and cache files out. The [static build](local-development.md#explore-the-public-build) can display recorded evidence and prepare a plan. Repeating inference requires the original setup, including local model and task assets. Qwentum's code and documentation use MIT. The [weight extract and third-party data](../NOTICE.md) retain their upstream terms.

For comparison, [Harbor](https://docs.harborframework.com/jobs/error-classification) treats retries, grading and valid rewards as distinct decisions. [Inspect](https://inspect.aisi.org.uk/eval-logs.html) retains the original evaluation metadata alongside later edits. [SWE-bench](https://www.swebench.com/SWE-bench/guides/evaluation/) documents how to grade a supplied patch in a container. These are independent reference implementations. Qwentum's [local protocol](../benchmark/CONTRACTS.md) defines its own behavior.

## Where the numbers come from

```mermaid
flowchart LR
  Plan["Benchmark plans"] --> Run["Local inference"]
  Private["Private model and prompts"] --> Run
  Run --> Reports["Public result snapshots"]
  Reports --> Home["Home and Ultima"]
  Reports --> Edition["Dated catalog edition"]
  Studies["Archived studies and proposals"] --> Edition
  Edition --> Cards["Hypotheses, Markdown and JSON"]
```

The dashboard can read newer results than the catalog. Check the edition timestamp and the panel before quoting numbers. Use `node scripts/docs.mjs verify` to compare the recorded edition with its source reports. Keep private model inputs and response history outside this graph's public artifacts.
