# H33-Review · Extra reasoning control

**English** · [Italiano](H33-Review.it.md)

Reversible thought interference · **measured** · method

Control with up to 128 more reasoning and answer tokens. Can we recover an answer the model nearly chose?

## GPQA Short · 1024 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 7/11 | 3 | 1 | 0 | 3247 | 3396 | 129.56 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 2 | 0 | 0 | 1 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 0 | 0 | 0 | 0 |

Row SHA-256 `1dfe827c9a44d35d5a4ad2308145adab4914d298a0f85506e4787c1ecd6b3f27`

## GPQA Long · 4096 tokens

0 of 20 rows at capture. Scores appear only for a complete panel.

These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.

## Traceability

GPQA snapshot 2026-12-13T21:41:07.078Z · `#hypotheses/H33-Review/en`

[Source in repository](../../../../benchmark/H33.md) · [Methods and limits](../../../../docs/METHODS.md) · [Catalog](../../README.md) · [JSON](../../catalog.json)
