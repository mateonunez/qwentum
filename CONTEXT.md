# Qwentum vocabulary

**English** · [Italiano](docs/it/glossario.md) · [Documentation](docs/index.md)

| Term | Meaning in this repository |
| --- | --- |
| Original | The unmodified reference for a particular model and protocol. Compare it with candidates from that same setup. |
| GPQA | Graduate-level science questions with four answer options. Short and Long name Qwentum’s two screening subsets. |
| Token | A piece of text or a special marker processed by the model. One word can take several tokens. |
| Lab | Browser experiments on a fixed BF16 slice. Projection and inversion are numerical measurements. |
| Ultima | The recorded Qwen4 Compact comparison, its plans, diagnostics and reports. |
| Round | A saved roster for one stage, bound to its controls, evidence, budget and ordered trials. Changing the roster preserves earlier rounds. |
| Scheduled start | One local authorization to start a specific GPQA round within its start minute. The pause time limits its duration. Check the live session for actual progress. |
| Reservation | Proposed time for an official benchmark review. Saving it grants no permission to run a task. |
| Proposal · P | An idea with a mechanism, a control and a falsifier. A cost bound depends on its assumptions. |
| Study · R | An archived research question. A numbered run inside a study identifies a specific program and its recorded output. |
| Method · H | A named intervention or policy. Check the card and the panel for availability. Controls such as Original also have cards. |
| Revision | A specific change to a proposal with its parent and prediction. A draft can exist only in the current browser. |
| Panel | An ordered set of questions with one protocol and output cap. Short and Long use different questions. |
| Arm | A single configuration in a panel. A numeric suffix in its name is part of its identity. |
| Pair | The candidate and reference on the same question under comparable conditions. Missing rows stay missing. |
| Supplement | An independently versioned extension with its own progress, controls and admission rules. |
| Replay | Evaluation on previously captured signals. It can test a decision on an observed prefix. A changed continuation needs fresh generation. |
| Receipt | Evidence of one actual execution. A digest identifies content but cannot prove when a decision was made. |
| Transfer | A separate evaluation of an eligible method on a new task. A multiple-choice policy may require a new design for open-ended tasks. |

## Reading a comparison

**Correct** and **wrong** require a gradable response. **Invalid** records a format failure. **Unfinished** records an incomplete response. **Pending** has no graded result. Keep the last three distinct.

A [**semantic review**](docs/grouped-gpqa.md#reading-a-choice-outside-the-requested-format) records a second reading of the final choice. It keeps the original format grade and the same denominator.

A **fix** turns a wrong answer into a correct one. A **recovery** turns an invalid or unfinished result into a correct answer. A **loss** changes a correct answer into any other graded outcome. Gains and losses can coexist even when accuracy ties.

**Reasoning tokens** are a subset of generated tokens. **Active time** is the measured work used by the comparison. **Elapsed time** also reflects pauses and monitoring. The Home inspector divides emitted tokens by active seconds for its throughput figure. Check the [resource envelope](benchmark/ULTIMA.md#resource-envelope) before comparing speed.

The [catalog](public/docs/README.md) links individual records. The [screening rules](research/screen/README.md) and [campaign review](src/home/campaign.js) describe different stages of evaluation.
