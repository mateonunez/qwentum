# From a proposal to a benchmark

[Italiano](it/decisioni.md) · [Home → Decisions](http://127.0.0.1:5173/#home/decisions/en) · [Current workflow](grouped-gpqa.md) · [Agent contract](../research/SCOUT.md)

**You can review a proposal without running a model.** Open [P118](http://127.0.0.1:5173/#home/decisions/P118/en) in the [local app](../README.md#quick-start). Read **Next step**, then expand **Method and sources**. The pilot asked whether a stable answer lets the model stop early. A wrong answer can also stay stable.

| To understand… | Look for… |
| --- | --- |
| What the proposal predicts | The exact revision, comparator and result that would disprove it |
| What was measured | Linked trials, model and questions completed by both versions |
| What could change the decision | The next step and conditions for reopening it. [Confirmation](http://127.0.0.1:5173/#home/decisions/confirmation/en) covers a separate study on fresh questions. |

## Reading Decisions

**Research and results** brings unreviewed agent notes, registered GPQA contracts and their follow-ups into one list. **Needs review** includes open catalog items and local drafts. **Agent** shows submissions from the private inbox. **Results** shows proposals with a linked measurement, including separate development diagnostics. Check the source and revision before interpreting the status.

On the development Mac, a [private assessment](../research/SCOUT.md) can resolve a pending catalog or personal proposal. Decisions matches both the revision and the full proposal digest inside your browser. The source stays in place. A changed proposal needs a fresh review. The public site cannot read private decisions.

- On the operator Mac, GPQA refreshes every five seconds and the inbox every fifteen seconds while visible. The timestamp shows when both sources were last checked. The refresh button rechecks both sources. A conversation alone creates no record. Follow the [research handoff](../research/SCOUT.md) to submit and review a note.
- Open [P119](http://127.0.0.1:5173/#home/decisions/P119/en) or [P112](http://127.0.0.1:5173/#home/decisions/P112/en) for the latest complete paired result per version. A selected Long candidate can still have no Long score. A manual selection leaves the screening decision intact. **Method and sources** retains the original assessment. Related reviews point to the exact parent revision.
- P106.v2 measures extra reads only. P117 and P118 show [native development evidence](../research/screen/NATIVE-STUDY.md). These observations cannot qualify an arm. The public build uses checked-in evidence and browser drafts, with no private inbox or operator results.

## Research and screening

1. **Research.** Search by code, name, mechanism or source. Filter by origin and status. A research agent supplies a bilingual note with a prediction, cost, control and falsifier. The reviewer binds a decision to that exact revision. Only a development decision opens a prefilled draft. Keep a proposal, a replay and a registered hypothesis distinct. [Local instructions](../research/SCOUT.md).
2. **Screening.** Choose **Add to Short** on a GPQA contract. P119.v1 adds one policy. P112.v1 maps to H39 and H39.1 with their controls. On the operator Mac, review the roster and save the draft. Use [Overview](http://127.0.0.1:5173/#home/live/en) to [manage its start](grouped-gpqa.md#schedule-a-round). Editing a scheduled roster creates a separate draft.
3. **Selection.** Compare complete pairs on Short, then review the proposed Long roster and any manual exceptions. Keep earlier scores tied to their own round. Official nominations and reservations stay in review. Each launch requires separate approval.

## Earlier comparisons in the Archive

1. **GPQA results.** Inspect the [paired decision](http://127.0.0.1:5173/#home/decisions/gpqa/en) for both panels. The [previous selection](../benchmark/ud-selection-v2.json) covers Original and seven variants. None cleared all [transfer criteria](../benchmark/bench-ud-transfer-v1.json) on both panels. H16.2 preserved correct answers but introduced three new wrong answers on Short and five on Long. A higher total can hide regressions.
2. **P112 design.** [P112](future-gpqa.md) compares H39 and H39.1 with their respective parents H37 and H29, masking controls and Original. Seven configurations across 11 Short and 20 Long questions give 217 trials. The original P112 analysis needs all 217. Its pending trials do not block a separately reviewed group. Compare restored formatting on the **same invalid parent answers** with masking. Require at least two recoveries, a strict advantage over masking and no lost parent correct answers. A readable wrong answer still counts as wrong.
3. **Review for replication.** Look for at least two explicit wrong-to-correct changes against the parent and at most 10% extra active time on each panel. Home also checks for loops, lost correct answers and new wrong, invalid or unfinished answers against all three comparisons. A format-only result stays isolated. This [interpretation](../src/home/screenReview.js) leaves the sealed run and grading unchanged.

## Independent confirmation

The 31 questions above are already exposed. The archived 12-question pilot and 84-question study used all 96 eligible GPQA Extended questions outside Main. Repeating a question with new seeds or reordered choices still measures the same group.

**Start the score at zero and keep the evidence.** The 465 Day Zero grades stay in the archive. The [launcher](../benchmark/ud_clocks.py) checks their receipts and uses recorded lengths to reproduce the fixed clocks. The [exposure check](../research/screen/clock_pool.py) needs the earlier questions to exclude related items. Keep these records in place. Deleting them prevents verification and cannot make a question unseen again.

### Choose a confirmation roster · 500 questions

Open [Decisions → Confirmation](http://127.0.0.1:5173/#home/decisions/confirmation/en). Search by code, name or proposal as in GPQA. Filter by goal, change the checkboxes and review the included controls, trial count and time. **Save new round** on the provisioned Mac creates a revision without starting the model. The public page only previews changes. GPQA scores describe the [earlier screen](results/2026-12-17.json). None of these candidates has passed independent confirmation.

The [registry](../benchmark/redux-clock-v2.json) pairs every candidate with Original and one prespecified control. The suggested roster asks four questions.

| Candidate | Goal | Additional control | What would distinguish it? |
| --- | --- | --- | --- |
| H16.3 | Speed | Fixed Clock at 336 / 896 reasoning tokens | Does choosing when to finish beat a fixed schedule at comparable output cost? |
| H16.5 | Quality | Deadline | Does its Long lead include explicit corrections beyond reserving answer space? |
| H29 | Quality | H16.3 | Does the modified margin help at nominal strength? This cannot establish robustness across strengths. |
| H3 | Quality | Deadline | Does the blend also fix mistakes? Retaining correct answers alone is insufficient. |

Original closes naturally. Deadline reserves 32 tokens for the close and answer, at 992 / 4,064. The controls are counted once. Removing H16.3 while keeping H29 retains H16.3 only as a control. H1, H2, H16.1, H16.2 and H37 each add a matched clock for speed. P119, H39 and H39.1 require separate decoder support. The [four-version plan](../benchmark/redux-clock-v1.json) remains a separate record.

Only the latest revision can run. A save against a stale selection fails. After first use the panel is locked. Later ideas need fresh groups and a new freeze. Each version uses Qwen4 UD-IQ3_XXS, llama.cpp b13267, 37 Metal layers, a 6,144-token context and high reasoning effort.

If still reasoning at the indicated position, the [decoder](../benchmark/ud_clock.cpp) draws as usual. It keeps a natural close or stop. Otherwise it commits CLOSE once, then continues with the next random draw. Closing, answering and termination all count against the same cap. The prefix through the replaced draw must match Original. A natural stop before intervention requires identical output. Each question uses the same seed across versions and budgets, with rotating version order.

**Selection.** The [selector](../research/screen/clock_pool.py) draws from ten other subjects in [MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0), Edinburgh DAWG, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It keeps clean text questions with four distinct choices and excludes previous GPQA, English, math and transfer prompts and both earlier Redux subjects. It checks normalized stems independently of choice order and excludes similar word sets or character five-grams (Jaccard ≥0.60 or ≥0.50 respectively). The fit exclusion list conservatively includes all previous and reserved groups. Hash order assigns 25 questions per subject to validation and another 25 to replication. Preparation reads no new answer column. Keep the two phases separate. The same 250 questions within each phase run at both budgets. The suggested roster gives **500 × 2 budgets × 7 versions = 7,000 generations**. The estimate of **114 hours** uses wall times on 31 earlier GPQA questions. Deadline is priced like Original and each fixed clock like its matched candidate. Holds and changes in difficulty can extend that estimate.

**Clock calibration.** Use only historical lengths. If Original was reasoning past a proposed clock, estimate output as that clock plus the candidate’s median nonempty answer tail, capped at the budget. Otherwise use actual output. Search from 32 in steps of 16 before Deadline, minimizing the absolute difference from the candidate’s total output and breaking ties earlier. Keep the clock fixed. An actual output difference over 10% in any panel leaves matched cost unresolved.

**Decision.** Each selected claim enters one Holm family across both phases and budgets. Speed requires at least 10% less time and 15% fewer emitted and reasoning tokens against Original and a time advantage over the fixed clock. Include cold loading and grading, check active time separately and require savings on preserved correct answers. Quality requires at least two explicit corrections against Original with at most 10% additional time. Count recoveries from invalid or unfinished responses separately. Compare against both baselines, reject losses or new errors, and apply the full criteria below. Home withholds grades until both phases finish. Multiple-choice evidence alone cannot promote a candidate to open-ended benchmarks.

### Read the evidence

The [secondary analysis](../research/screen/confirmationEndpoints.js) explains the result after all four panels are complete. Keep the primary decision unchanged. With four claims, even in the best case the first Holm threshold requires seven favorable signs without a loss. That is a lower bound, not a power estimate. The two budgets reuse questions.

| Candidate | What to check on the same questions |
| --- | --- |
| H16.3 | Time saved on retained correct answers and the output gap against Fixed Clock at each budget. |
| H16.5 | Among Original’s invalid and unfinished answers, compare recoveries with Deadline. Check the advantage without the best gain. Even a consistent recovery signal cannot replace explicit corrections. |
| H29 | On explicit Original errors, compare repairs with H16.3 at nominal strength. |
| H3 | Count retained correct answers and losses. With zero losses among `n > 0` baseline successes, the simultaneous one-sided 95% loss bound is `1 − (0.05 / (8 × claims))^(1/n)`. This assumes independent questions with a common conditional risk. |

### Rehearse on 12 separate questions

The [Redux technical pilot](../benchmark/ud_clock_pilot.py) uses the next question by hash in each subject and two more from the next rank. It shares no questions or seeds with the 500. It is separate from the archived GPQA pilot. The suggested roster gives **12 × 2 × 7 = 168 trials**, about 2 h 44 min at historical rates. Check memory, control prefix parity, loops, time and output gaps before considering confirmation. Home shows these checks only after completion. Pilot scores cannot select candidates or enter confirmation.

Open the [local pilot dashboard](http://127.0.0.1:5173/#home/decisions/pilot/en) to follow generation or inspect a completed trial. The worker saves a trace every 128 tokens and at the end of the answer. **Ranking** compares questions graded for every version at the selected budget. **Performance** covers all graded trials, so counts can differ during a rotation. The dashboard keeps answer keys private and never reads the 500 confirmation answers.

### Check the revised clock on 32 new questions

[Follow pilot v2 locally](http://127.0.0.1:5173/#home/decisions/pilot/en) or [inspect pilot v1](http://127.0.0.1:5173/#home/decisions/pilot-v1/en). The first pilot exposed a timing mismatch. The 896-token control never intervened at 4K. The revised 352-token clock uses those 12 questions for length calibration only. The operator saw the earlier outcomes before requesting this separate revision. The short clock stays at 336.

The [revision](../benchmark/redux-pilot-v2.json) pairs Original, Deadline, Fixed Clock, H16.3, H16.5 and H29 at 1K and 4K. H3 remains in the previous record. The [pilot-only runner](../benchmark/ud_clock_recheck.py) reserves three groups per subject and two more by hash. It excludes both confirmation panels, prior uses, retired and reviewed reserves, and pilot v1. It also checks for masked numeric templates and seed collisions. Automated filters cannot rule out every paraphrase.

In **Performance**, read the gap separately at each budget. It is the difference in total generated tokens (Fixed Clock minus H16.3) divided by H16.3 tokens, on questions finished by every version. A final gap outside ±10% leaves cost matching unresolved. No automatic adjustment, promotion or transfer follows. The proposed six-version confirmation has 6,000 trials and stays disabled. Its schedule digest does not authorize it. A new review and explicit release would be needed. The earlier seven-version seal does not cover this change.

**Calibration outcome · 18 December 2026.** All 384 trials finished. The control prefixes matched and no loop triggered a hold. Fixed Clock intervened on only 3 of 32 questions at each budget. The other 29 outputs matched Original token for token.

| Budget | Pilot v1 gap (12 questions) | Pilot v2 emitted tokens, Fixed Clock / H16.3 | Pilot v2 gap (32 questions) |
| --- | ---: | ---: | ---: |
| 1K | −2.47% | 4,204 / 2,891 | +45.42% |
| 4K | +34.16% | 4,071 / 4,306 | −5.46% |

The two pilots used different questions. At 4K, removing one question with 355 versus 2,439 tokens changes the gap to +99.04%. All questions remain in the reported totals. This sensitivity check and the 1K mismatch leave cost matching unresolved. Keep the 500 questions reserved.

### Review of numeric similarities · 17 December 2026

The [reservation audit](../benchmark/ud_clock_audit.py) reproduced 826 eligible questions out of 1,000 against 2,117 excluded groups. Masking numbers flagged 5 validation questions, 3 repeat questions and 0 pilot questions. Two questions each matched multiple others. **Across nine distinct pairs we found no duplicate.** We compared the inputs, the operation required and the requested result, allowing for paraphrases and reordered choices. We did not consult answer keys or model outputs.

| Where the two questions came from | Pairs | Finding |
| --- | ---: | --- |
| Validation and repeat | 1 | Similar Python wording, different types and operations. |
| Both in validation | 1 | Same linear system template. Changing the coefficients changes the solution and the requested result. |
| Selected and historical | 2 | One shared divisor calculation with different inputs and results. The other pair asks for function evaluation versus optimization. |
| Selected and outside the 512 reserved questions | 5 | Two programming comparisons, a divisor problem with a different input structure, different physical quantities, and two different matrix properties. The matrix pair shares all four options. |

This first check kept all 500 questions. It covered numeric similarity only. The linear systems and the historical divisor comparison are the closest templates. Report sensitivity to removing those three validation questions separately from the primary score.

For private replication, `reviewPairsOneBased` lists each pair once. Positions refer to a sealed phase, a source subject in file order or the combined history in [archive order](../research/screen/clock_pool.py). The review applies to `reviewPairsDigest` = `a4b4b882035fbd5d8cb322c9d40ff6a763b9d4cd05f943da8d916b72098648b3`, the SHA-256 of the sorted pairs of sorted stem fingerprints. Review again if it changes.

#### Question set r2 · full internal review

The full review of r1 flagged 26 substantial problems, 24 ambiguous cases and one member of four related pairs. The [replacement check](../benchmark/ud_clock_panel.py) pins those 54 exclusions. It keeps the other 446 questions in their original positions with their original seeds. Each subject still has 25 validation and 25 repeat questions.

Two agents separately read each alternative without answer keys or model outputs. A cross-check looked for duplication and clues across items. We filled the open slots in source hash order within each subject, validation first. The pilot keeps its 12 separate questions and the original roster seal. The reviewed panel is staged beside it in `r1/reviewed/`. The roster revision and the question revision identify different things.

**Operator path.** On the provisioned Mac use the pinned native Apple Silicon Python 3.12.13 environment with NumPy 2.5.5, tokenizers 0.23.3 and pyarrow 25.0.1. The [preparer](../benchmark/ud_clocks.py) requires historical local receipts, the GPQA archive and its private password, approved model assets and matching headers. It fetches missing pinned source files and runs a synthetic sampler check. For a sealed round skip the first preparation command. These commands leave inference idle.

```sh
clock_python() {
  uv run --offline --no-project --python cpython-3.12.13-macos-aarch64-none \
    --index-url https://pypi.org/simple --with numpy==2.5.5 --with tokenizers==0.23.3 \
    --with pyarrow==25.0.1 python -B "$@"
}
clock_python benchmark/ud_clocks.py --prepare "$headers"
clock_python benchmark/ud_clocks.py --inspect
clock_python benchmark/ud_clock_pilot.py --prepare
clock_python benchmark/ud_clock_pilot.py --inspect
clock_python benchmark/ud_clock_audit.py
# For a staged replacement panel only
clock_python benchmark/ud_clock_panel.py --inspect
```

Only after pilot approval, supply `--approve-pilot PILOT_SEAL --deadline UNIX_SECONDS` to the pilot script. For an authorized resume add `--resume-session SESSION` from the last paused attempt. Keep the same roster. A pause preserves the receipts. No pilot state starts confirmation.

### Release the 500-question study

The [launcher](../benchmark/ud_clocks.py) now checks the reviewed question set r2. For this roster it refuses the retired seal, a missing replacement or a different selection. The pilot still belongs to roster r1. The [compatibility record](../benchmark/redux-clock-release-v1.json) pins the old and current launchers separately. Only this parent can reproduce the frozen protocol identity with the earlier launcher digest. The current [admission code](../benchmark/ud_clock_release.py) is checked separately and bound to the signed review. Changes to the decoder or scoring still invalidate the freeze.

#### External review before confirmation

1. **Operator.** Keep both studies private. Use a new owner-only directory outside the experiment. Inspect r2 and create a blank request with no questions, keys or scores. These commands cannot run either study.

```sh
umask 077
audit_dir=$(mktemp -d "$PWD/.bench-cache/redux-external-r2.XXXXXXXX")
clock_python benchmark/ud_clocks.py --preflight
clock_python benchmark/ud_clocks.py --review-request "$audit_dir/request.json"
```

2. **Reviewer.** Choose someone outside candidate design, question selection, internal review and execution. Record their role and any conflicts. Before seeing outcomes, check the 500 questions against one another, the 12 pilot questions, prior uses, reserves and paraphrases. Use supervised read-only access on the provisioned machine. Match `r1/reviewed/plan.json` group IDs with [source rows](../research/screen/clock_pool.py) using `subject(..., grade=False)` and `archive()`. Check equivalent tasks even when choices, numbers or wording differ. Verify 54 replacements, the unchanged 446 slots and the 25 + 25 split in each subject. Compare the seals with the request. A conflict or missing evidence keeps the study on hold. Record the concern privately and revise the panel if needed.
3. **Reviewer.** On a clean review, copy the request to `review.json`, enter your identity in `reviewer` and set all four declarations to JSON `true`. Leave every digest untouched. Sign the file with your own key using `gpg --armor --detach-sign review.json`. Return only that file and `review.json.asc`. Keep your private key on your own machine.
4. **Operator.** Verify independence and the full primary fingerprint through a separate trusted channel. Make the reviewed public key available in the local GnuPG keyring. Keep both returned files owner-only. Verify the signature before release. This check uses GnuPG with `--assert-signer`, rejects the configured repository signing key and never retrieves keys automatically.

```sh
chmod 600 "$audit_dir/review.json" "$audit_dir/review.json.asc"
clock_python benchmark/ud_clocks.py --preflight --attestation "$audit_dir/review.json" --reviewer-key "$fingerprint"
```

A signature authenticates the document. Independence, completeness of the exposure history and review timing need human verification. No external review can rule out every pretraining exposure. A technical pilot can have its own approval while review is pending.

**Separate release.** After explicit authorization, supply `--approve R2_SEAL --attestation FILE --reviewer-key FINGERPRINT --deadline UNIX_SECONDS` to the launcher. It rechecks all completed pilot receipts and prefix parity before opening the confirmation keys. It retains the shared inference lock and resource limits. Resume with the same signed file, fingerprint and an additional `--resume-session SESSION` from the paused record. Keep the signature and both private study directories. Score `r1/reviewed/plan.json` with `run/trials.json` only after both phases finish. Browser checks establish receipt consistency. Only the operator path authenticates a signature.

### Earlier 40-question reserve

The proposed replication pool uses [MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0) by Edinburgh DAWG, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [selection script](../research/screen/fresh_pool.py) pins revision `372ea425445d51e1ba1188c56e5e893f8138621f`, checks source digests and screens against all 546 archived GPQA stems. It excludes exact and near duplicates using normalized character five-grams with Jaccard similarity at least 0.70. It ranks eligible groups by hash and reserves 10 college mathematics and 10 college physics questions for validation, then a different 10 + 10 for repetition. The script needs the private GPQA archive and pyarrow 25.0.1. Use `python3 -B research/screen/fresh_pool.py --sources DIR` with the pinned files or explicitly opt in to downloading them with `--fetch`. Only identities, digests and selection metadata are reserved.

**Audit before scoring.** Check paraphrases, donor and training overlap, prior use and data permissions. Assign aliases the same canonical group. Record the full exposure ledger and have an independent reviewer attest to the freeze before observing results. Hash matching cannot establish this chronology, equivalent difficulty or freedom from pretraining exposure. A successful replication on these questions would support multiple-choice transfer under this protocol.

### Reproduce a decision

[Confirmation](http://127.0.0.1:5173/#home/decisions/confirmation/en) can read two files locally in a browser. On the development Mac, **Read from Mac** recomputes from `.bench-cache/confirmation-review-v3/plan.json` and `trials.json` using an owner-only directory and files. Only the aggregate report reaches the browser by this route. Keep raw measurements private. The [CLI](../scripts/confirm.mjs) uses the same [scorer](../research/screen/confirmation.js).

```sh
node scripts/confirm.mjs freeze "$private/plan.json"
node scripts/confirm.mjs score "$private/plan.json" "$private/trials.json"
```

- **Plan v3.** Bind the registry, exposure ledger, all related claims, implementation, environment, prediction, falsifier and distinct protocols for 1,024 and 4,096 tokens. Use at least 20 new groups in each phase. Reuse questions across budgets within a phase. Validation and repeat must be disjoint. With one candidate, Original and a control this costs at least 240 generations before reuse.
- **Evidence.** Supply the exact seal, attestation and separate native receipts. Each row has a group ID, reference, control and candidate with strict outcome, reasoning and emitted tokens, active milliseconds, early-exit and loop indicators. Include probes, tools, reads, verification and rollback. Charge setup over 1,000 requests. [Synthetic fixtures](../research/screen/confirmation.test.js) illustrate both files. Missing cells remain unknown.
- **Decision.** Use one paired sign per question per comparison. For quality, count explicit fixes against lost correct answers. For latency, count faster against slower trials. Take the largest one-sided p value across both controls, budgets and phases. Apply [Holm correction](https://stat.ethz.ch/R-manual/R-devel/library/stats/help/p.adjust.html) at 0.05 across the entire frozen family, up to 300 claims. Unmeasured claims stay in the denominator. Never reset by page or selective batch. A claim added after the freeze needs a separate preregistration, fresh evidence and a declared error budget. The workload estimator reports a best-case minimum number of wins. It does not estimate power.

| Primary claim | Additional requirement against Original |
| --- | --- |
| Quality | At least two explicit corrections and at most 10% additional time. |
| Speed | Save at least 10% active time and 15% each of reasoning and emitted tokens. Save time on retained correct answers too. |
| Exact decoding | Save at least 10% active time with identical complete token hashes, stopping, outcomes, choices and counts. |

Reject regressions, loops and premature wrong exits. Check benefit over the matched control and sensitivity to dropping the strongest group. Isolate a control tie or a multiple-choice-only method. Keep incomplete, highly concentrated or statistically uncertain evidence inconclusive. A review decision only lists eligible targets.

## Final comparison

Measure Original on separate budget tasks first. Reserve other tasks for evaluation. Freeze the smallest viable budget for each suite, hardware profile, context, tools, watchdogs, scoring and candidate list. Approve one paired comparison per target only after replication, compatibility review and a successful environment check. Report strict grades and total costs, including failed attempts. A single Coq task cannot establish a full Terminal-Bench score. See [current 128K checks](grouped-gpqa.md#3-review-before-transfer) and the [archived evening plan](evening.md).
