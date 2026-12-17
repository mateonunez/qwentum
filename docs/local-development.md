# Local development

**English** · [Italiano](it/ambiente.md) · [Documentation](index.md)

Work in a fresh checkout, away from a timed benchmark. The repository includes public reports and a small BF16 extract. All commands below leave the benchmark queue alone.

| What you need | Where to start |
| --- | --- |
| Read a result without installing anything | [Catalog and evidence](#read-the-evidence) or the [visual guide](walkthrough.md) |
| Explore the published app | [Static preview](#explore-the-public-build) on port 4173 |
| Edit the app or follow links in the guides | [Development server](#edit-the-app) on port 5173 |
| Manage an authorized GPQA run | [Operator workflow](grouped-gpqa.md#schedule-a-round) on a prepared Mac with private inputs and receipts |

## Read the evidence

Open the [Markdown index](../public/docs/README.md) directly or run the following from the project root with Node.js 26. The catalog CLI uses built-in modules.

```sh
node scripts/docs.mjs list method
node scripts/docs.mjs show H16.1
node scripts/docs.mjs verify
```

In the output for H16.1, find `panels.short.paired.Original`. Expect `corrections: 0`, `recovered: 2` and `lost: 0`. These counts explain the [two-point gain](../README.md#did-the-model-fix-a-mistake-or-finally-finish) on the same 11 questions.

`verify` checks the generated catalog and matches the dated edition against the public reports. If verification fails, inspect the reported source, revision and panel. Creating a fresh capture changes the evidence under review. See the [catalog maintenance guide](HYPOTHESES.md#maintain-the-catalog).

## Explore the public build

Use the Node version in [`.nvmrc`](../.nvmrc). With nvm installed, run `nvm install` in the project directory. Then run the same JavaScript checks as CI.

```sh
npm ci
npm run verify
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open the [Lab](http://127.0.0.1:4173/#lab/en), then the [H16.1 inspector](http://127.0.0.1:4173/#home/short/E30/H16.1/en). The inspector should show 237 reasoning tokens for E30. Replace the final `/en` with `/it` to change language. Press Ctrl+C to stop the server.

This preview serves `dist/`. An in-progress report describes its state at capture. The private history, live token stream and local keys are unavailable. Selecting a panel or saving a proposal draft does not launch a job. Browser storage belongs to the origin, including the port. Export drafts you want to keep before clearing it.

Use the theme button next to the language switch to choose Light, Dark (default) or System. The browser remembers the choice locally. The 3D canvas keeps a dark background for contrast.

## Edit the app

From a fresh checkout, run these commands to follow the interactive guides with hot reload.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Start at [Overview](http://127.0.0.1:5173/#home/live/en). A fresh checkout previews the [path from proposal through screening and confirmation to task benchmarks](grouped-gpqa.md). Open [Decisions](http://127.0.0.1:5173/#home/decisions/en) for proposals or [Archive](http://127.0.0.1:5173/#archivio/en) for previous runs. The [route parser](../src/routes.js) preserves older bookmarks.

### On the operator Mac

The [development server](../vite.config.js) accepts local same-origin requests. [Home](../server/benchDashboard.js) reads verified group plans and results. The [scheduler](../server/runSchedules.js) stores the timing and authorization for each GPQA revision on that Mac. A confirmed timer belongs to the macOS session and survives closing the tab. Use **Manage** in Home to change or cancel it. The official 128K plan accepts reservations only.

The [Compact receiver](../server/reasoning.js) on port 5173 uses the old Strata tokenizer for its own stream. Current Unsloth rounds use a separate runtime. [Private history](../server/history.js) includes reversible token IDs. Never expose the development server through a tunnel, attach `.bench-cache/` to an issue or start a second receiver in an active checkout.

## Check the research tools

Use a fresh Python 3.12 environment. The portable suite reads recorded data, verifies the replay archive and runs model-free tests. It does not execute the archived snippets.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python3 -m pip install numpy==2.5.5
sh scripts/check-python.sh
```

The macOS kernel counter check skips other platforms. Full discovery can require a private tokenizer at import time. For example, `research.test_future_compile` and `research.screen.test_replay` require local assets. A successful portable run covers neither private inference nor timing on the original Mac.

## Troubleshooting

| Symptom | Next check |
| --- | --- |
| Port in use | Leave any existing server alone. Pick a free port for static preview and update the browser URL. |
| No scheduling controls | Check the port, the verified private setup and the saved revision. A fresh checkout can preview the plan. |
| A scheduled start was missed | Check the session, power and available resources. [Review the round](grouped-gpqa.md#schedule-a-round) before authorizing another time. |
| A question has metrics but no text | Check whether this is the public build. The original prompts and response history stay private. |
| A report looks newer than a card | Compare the report time with `capturedAt` in the [catalog](../public/docs/catalog.json). |
| Catalog mismatch | Inspect `git diff` and the edition before rebuilding anything. See [Methods](METHODS.md). |
| A worker is already running | Use a separate clean checkout for tests. See [contribution rules](../CONTRIBUTING.md) and [security](../SECURITY.md). |
