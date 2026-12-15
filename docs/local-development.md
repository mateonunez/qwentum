# Local development

**English** · [Italiano](it/ambiente.md) · [Documentation](index.md)

Choose the smallest setup that answers your question. Work in a fresh checkout, away from a timed benchmark. The repository includes public reports and a small BF16 extract. All commands below leave the benchmark queue alone.

## Read the evidence

Open the [Markdown index](../public/docs/README.md) directly or run the following from the project root with Node.js 26. The catalog CLI uses built-in modules.

```sh
node scripts/docs.mjs list method
node scripts/docs.mjs show H16.1
node scripts/docs.mjs verify
```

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

Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` for hot reload. Start with the [local routes](../README.md#explore-the-experiments). The [route parser](../src/routes.js) preserves older bookmarks. The [Lab calculations](../src/physics.js), [Home comparisons](../src/home/model.js) and [catalog generator](../scripts/docs.mjs) can be checked independently.

On an operator’s Mac, the [development server](../vite.config.js) can serve same-origin requests for telemetry, prompts and past answers. The [receiver](../server/reasoning.js) on port 5173 tries to open `.bench-cache/stream/out` with the matching local Strata tokenizer. [Private history](../server/history.js) includes reversible token IDs. Keep this directory private. Never expose the development server through a tunnel, attach the cache to an issue or start a second receiver in an active checkout.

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
| A question has metrics but no text | Check whether this is the public build. The original prompts and response history stay private. |
| A report looks newer than a card | Compare the report time with `capturedAt` in the [catalog](../public/docs/catalog.json). |
| Catalog mismatch | Inspect `git diff` and the edition before rebuilding anything. See [Methods](METHODS.md). |
| A worker is already running | Use a separate clean checkout for tests. See [contribution rules](../CONTRIBUTING.md) and [security](../SECURITY.md). |
