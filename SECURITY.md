# Security policy

Report suspected vulnerabilities privately to [Mateo Nunez](mailto:me@mateonunez.co). Include the affected commit, the component, a minimal synthetic example and the impact. Omit credentials, private prompts, answer keys, model traces and machine-specific logs. Please keep sensitive details out of public issues.

## Local use

The Vite development server can read local prompts, grading keys, saved responses and system metrics. Keep it on loopback. Do not expose it through a public tunnel or a shared reverse proxy. Use one dashboard per experiment checkout.

Files in `public/` can be served to the browser and copied to the build. Inspect both assets and bundled imports before sharing. Git ignore rules do not restrict what a server can read.

The GPQA formula editor accepts a small set of vector operations. The local worker checks the operations, input hashes and output row before applying a change to a private clone. A saved proposal or a plan preview cannot authorize inference. Keep local plans, receipts and traces under `.bench-cache` private.

Treat proposed scripts, dataset instructions, generated patches and verifier code as untrusted. Use separate disposable environments for generation and grading. Keep model access, the checkout, host credentials and scoring data outside those environments. See the [transfer protocol](benchmark/TRANSFER.md) for the limits of the current isolation checks.
