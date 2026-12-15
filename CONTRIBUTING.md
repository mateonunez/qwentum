# Contributing to Qwentum

**English** · [Italiano](docs/it/contribuire.md) · [Documentation](docs/index.md)

Start with one question someone else can check. A small change that rules out a bad idea is as useful as a new candidate.

## Local checks

Use Node 26 and npm in a **fresh checkout**. Run `npm ci`, then `npm run verify`. The JavaScript tests and the production build use the included reports and weight slice. No inference, GPU, benchmark download or credentials are required.

For the portable Python checks use Python 3.12 from the repository root. Start in a fresh virtual environment.

```sh
python3 -m pip install numpy==2.5.5
sh scripts/check-python.sh
```

This verifies archived program digests without executing them. The tests use small fixtures, recorded evidence or mocked power and streaming events. The Darwin counter check runs only on macOS. Other Python tests can require the private model, tokenizer, labeled development data or a local runtime. Inspect their prerequisites before running them.

Keep installs and builds away from a checkout serving a timed experiment. Use a disposable copy for tests that write files. Leave active report files, operator state, hardware limits and the inference lock alone.

## What to include

- **UI.** Test the English and Italian routes, keyboard navigation, narrow layouts and missing private data. Include a capture with public or synthetic inputs.
- **Walkthroughs.** Keep the [English](docs/walkthrough.md) and [Italian](docs/it/guida-visiva.md) steps aligned with the controls. Use the static build for archived results. For scheduling examples use an isolated fixture with dispatch disabled, label simulated data in the capture and review the whole recording before sharing it.
- **Method.** Describe one change, the signal available when deciding, the cheaper alternative and the observation that would disprove your claim. Include an offline check. The [proposal form](.github/ISSUE_TEMPLATE/hypothesis.md) gives an example structure.
- **Experiment.** Separate development from evaluation. Identify the plan, model, runtime, question groups, baseline, control and budget. Report losses alongside gains, separate timeouts from wrong answers and charge verification to the candidate. A simulation estimates an effect. Only a measured run can establish its actual cost.
- **Reports.** Preserve earlier IDs and frozen evidence. Use new revisions for changed settings. Check the [data boundaries](NOTICE.md) before adding a fixture or screenshot. Never attach a private cache, prompt, answer key or raw model output.

Use the [bug report](.github/ISSUE_TEMPLATE/bug_report.md) for a reproducible defect. Follow the [security policy](SECURITY.md) for sensitive reports and the [code of conduct](CODE_OF_CONDUCT.md) in project spaces.

## Git history

Keep each commit focused on a change and its checks. Use GPG signing and an English, subject-only Conventional Commit in the form `type(scope): imperative summary`. Omit bodies and attribution trailers. For example, use `fix(benchmark): keep unfinished answers in the denominator`.

| Scope | Responsibility |
| --- | --- |
| `repo` | Repository policy, metadata and contributor setup |
| `benchmark` | Evaluation methods, schedules, scoring and public reports |
| `server` | Local preview, telemetry and private data access |
| `research` | Proposals, screening, replay and experimental evidence |
| `web` | Browser lab, reports, navigation and interaction |
| `ci` | Reproducible checks and automation |
| `docs` | Guides, examples and reference material |

Review `git diff --cached --stat` and `git diff --cached --check` before signing. Verify with `git verify-commit HEAD`. A pull request should use the same title convention and [describe the evidence](.github/pull_request_template.md), including limits and any checks still needed.

Contributions to the original software and documentation are under the [MIT license](LICENSE).
