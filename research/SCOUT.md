# Research agent handoff

[Operator guide](../docs/decisions.md) · [Guida in italiano](../docs/it/decisioni.md) · [Home](http://127.0.0.1:5173/#home/decisions/en)

A research agent proposes one falsifiable change. The main reviewer checks its source, novelty, evidence and cost separately. Neither role can register a benchmark arm through this interface. A clean checkout has no notes, scheduled tasks or model dependency.

## One research cycle

1. Read `AGENTS.md`, the [catalog](../public/docs/README.md), current protocols, negative results and `node scripts/scout.mjs list`. Review pending work before looking for another idea.
2. Use a primary source. Compare against the closest existing mechanism and its simplest control. Describe the data available **at the decision time**. Count prefill, extra branches, sampling, verification, rollback, setup and active time when applicable. Never use a future output to select an action. Treat any post hoc choice as discovery.
3. Return at most one distinct proposal to the main reviewer. Supply a prediction, a failure condition and the specific task where it could help. Skip it if the cause is already covered or the only support is a reused score. Never run downloaded snippets. Keep prompts, keys, traces, private paths and credentials out of notes and searches.
4. The main reviewer independently checks the source, searches for counterexamples, checks the protocol and asks whether a cheaper control explains the finding. Record the proposal before reviewing it. Use its returned digest to bind the review. State the smallest measurement that could change the decision.
5. Check the saved decision with `list`. Return the local permalink `#home/decisions/<id>/en`. If no useful change emerged, report why and leave the inbox untouched. Do not edit frozen records, launch a model, run a grader, alter a queue or create repository history.

## Check the handoff in Home

A chat handoff alone is invisible to Home. When a distinct proposal merits review, the research agent or reviewer records it once using the CLI below. Check for an existing revision first. Use the exact parent revision (for example `P118.v1`) to link both directions. Keep a single proposal ID across review, and retain the digest returned by submission.

In **Decisions → Research and results**, the **Agent** filter shows the private inbox. Check that the submitted ID appears as **Needs review**, then verify the matching review and next step at the same link. The inbox refreshes every fifteen seconds while visible. The separate GPQA readout uses registered contracts and matched results only. A review never changes the roster. A follow-up cannot inherit the parent’s results.

## Private notes

The [CLI](../scripts/scout.mjs) accepts a single UTF-8 JSON object on standard input. The output of `submit` and `review` contains an ID and a SHA-256 digest. The local development server reads the inbox. The public website has no access to it.

```sh
node scripts/scout.mjs list
node scripts/scout.mjs submit < "$private/proposal.json"
node scripts/scout.mjs review < "$private/review.json"
node scripts/scout.mjs assess < "$private/assessment.json"
```

Keep inputs outside version control. The [validator](../server/researchInbox.js) rejects unknown fields, control characters, empty strings, outsize records and overwrites. Each bilingual value is an object with exactly two single-line strings, `en` and `it`, each at most 600 characters. Titles allow 90 and reference IDs allow 42, matching Home. Maximum document size is 16 KiB.

| Proposal field | Value |
| --- | --- |
| `id` | Lowercase slug of 3–44 letters, digits or hyphens starting with a letter, followed by `.v1`. Increment the version for any revision. |
| `parent` | Original, an H/R/P record or a prior note ID. From v2 onward use the immediate predecessor. A reviewer verifies external lineage. |
| `goal`, `reference` | One of `quality`, `speed`, `exact` and an explicit reference such as `Original`. |
| `source` | Research URL allowed by [citationHref](../src/home/intake.js). Verify the paper supports the mechanism. |
| `title`, `mechanism`, `prediction`, `control`, `falsifier`, `cost` | Six bilingual values. Separate observed results, estimates and missing evidence. |

A review has only `id`, `sourceDigest` from submission, `decision`, plus bilingual `reason` and `next`. Use `develop` for a testable idea, `isolate` for an ambiguous mechanism, `hold` for missing evidence or prerequisites and `reject` for a falsified revision. Only a matching `develop` review can prefill a local proposal. New hypotheses still require a separately reviewed implementation.

Use `assess` only for an existing pending catalog or personal proposal. Supply the same five review fields with the exact catalog revision (or ID for an unversioned record) or `P-local-xxxxxxxx.v1`. Set `sourceDigest` to the canonical [identity](../src/home/gpqaRun.js) of the entire entry from `proposals` or `readProposals().items`. The CLI stores the note once per ID and digest. Only Decisions checks that the current source matches, locally in the browser. Confirm both digests under **Method and sources**. Unmatched notes stay in `list`. This cannot override a prior verdict or register a GPQA contract.

Under `.bench-cache/research-inbox-v1`, private files are linked into place once. The CLI writes one proposal and at most one review per revision. SHA-256 prevents accidental mismatches. It cannot certify independent authorship, publication time or the scientific claim. A new review of a changed idea needs a new revision. See the [synthetic examples](../server/researchInbox.test.js) and [confirmation tests](screen/confirmation.test.js).
