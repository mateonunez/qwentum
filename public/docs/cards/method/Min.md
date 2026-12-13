# Min · Minimum-norm edit

**English** · [Italiano](Min.it.md)

Baselines and controls · **measured** · method

How far must the closing row move to satisfy the constraints? Compare against the spectral direction in H5.

## GPQA Short · 1024 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 5728 | 5760 | 139.43 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 2 | 0 | 0 | 3 |

Row SHA-256 `b09e3012fc370dcf81d7f0b8fa6d8056078bb3debfd4f16a5ae905433cfa9770`

These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.

## Traceability

GPQA snapshot 2026-12-13T21:41:07.078Z · `#hypotheses/Min/en`

[Source in repository](../../../../benchmark/ULTIMA.md) · [Methods and limits](../../../../docs/METHODS.md) · [Catalog](../../README.md) · [JSON](../../catalog.json)
