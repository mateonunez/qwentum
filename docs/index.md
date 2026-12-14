# Qwentum documentation

**English** · [Italiano](it.md) · [Project overview](../README.md)

| I want to… | Start here |
| --- | --- |
| Explore without a model | [Local setup](local-development.md) or [Guida in italiano](it.md) |
| See how a weight can move a future decision | [Future-Weight Programming](../research/screen/FUTURE-WEIGHTS.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P102/en) |
| Inspect historical rival recovery and switch margins | [Historical Rival Distillation](../research/screen/HISTORICAL-RIVAL.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P106/en) |
| Compare confidence, motion and residual states | [Answer stability](../research/screen/ANSWER-STABILITY.md) · [Interactive Lab](http://127.0.0.1:5173/#lab/future/P111/en) |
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
