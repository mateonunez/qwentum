# Changelog

## Unreleased

[English documentation](docs/index.md) · [Documentazione italiana](docs/it.md)

### Lab and reports

- The reviewed MMLU-Redux panel replaces 54 questions while preserving the other 446 assignments and the separate pilot. [Release checks](docs/decisions.md#external-review-before-confirmation) bind the external review to this panel and recheck pilot receipts before grading starts.
- The [confirmation guide](docs/decisions.md) and [Italian edition](docs/it/decisioni.md) separate a 12-question rehearsal from the 500-question study. [Official benchmarks](docs/benchmarks.md) show which output limits to calibrate and which tasks still need exposure checks.
- The [Day Zero review](docs/calibration.md) and [Italian guide](docs/it/calibrazione.md) report both GPQA panels and distinguish the graded Coq attempt from the two ungraded tasks. The [offline calibration preview](benchmark/ud_calibration.py) separates output per turn from total output.

- The [visual tour](docs/walkthrough.md) and [Italian edition](docs/it/guida-visiva.md) include new screenshots and captioned recordings of the scheduling workflow.
- [Decisions](docs/decisions.md) connects research notes, GPQA outcomes and paired validation on two disjoint sets of questions. The [earlier evening plan](docs/evening.md) remains available as a historical cost estimate.
- [GPQA screening](docs/gpqa-screening.md) brings paired Short and Long evidence to Home. Select catalog methods and local revisions, import development measurements and prepare a separate validation on unseen questions.

- Explore a weight transformation, inspect its BF16 rounding and compare it with the [local paired test](benchmark/README.md).
- Inspect GPQA outcomes by question, reference and output budget in the Archive. Private history requires a matching local record. See the [experiment guide](docs/METHODS.md).
- Review proposals and track controls, repeated measurements and eligibility for later tasks. Qualification leaves the inference queue unchanged.

### Benchmark plans

- [Overview](docs/grouped-gpqa.md#schedule-a-round) shows one-time GPQA starts and official reservations. Operators can review, move or cancel a scheduled window. Only approved GPQA rounds can start automatically.
- Search rosters by proposal, variant or name. Review required controls and manual picks together. A revised roster leaves previously scheduled work intact.
- [Build a new weight direction](docs/gpqa-screening.md#what-changes-in-the-model) from the original output rows in Home. Save a versioned prediction and review the decoded Q8 edit alongside a shuffled control before authorizing a local run.

- Prepare, check, launch, pause and resume [local GPQA runs](docs/gpqa-screening.md) in Home. Compare registered Q8 edits or a reduced-strength variant against a baseline and control. Local results and traces stay separate from the public edition.

- [Home](docs/benchmarks.md) prepares budget pilots and comparisons across Terminal-Bench, DeepSWE and NL2Repo tasks. A separate local action releases a run.
- Choose up to ten static edits alongside Original in [v3](benchmark/CONTRACTS.md). Existing v2 plans retain their registry and digest. Compare prior GPQA results separately from new trials.
- Trace a paper to a catalog entry and draft a revision with a prediction, control and falsifier. Proposals require review before registration.
- Follow the next trial per plan and drill down to a single benchmark. Simulate a generation rate against the safety deadlines before approving work.
- Review individual turns, first-token latency and context reductions. Inspect gains and losses on shared tasks and check how much a single omission changes the score gap.
- Export graded measurements as JSON with public IDs, settings and digests. Private text, paths and credentials stay local.

### Evidence and tooling

- Browse methods, research studies and proposals in [English](public/docs/README.md) or [Italian](public/docs/index.it.md). Each card links its source and distinguishes recorded results from exploratory estimates.
- Audit programs with replay digests and check the catalog against a [dated edition](docs/edition.json). Follow the [local setup guide](docs/local-development.md) to run checks without installing a model.
- Bundle project and dependency notices alongside the Apache 2.0 license for the BF16 extract in the static build.
