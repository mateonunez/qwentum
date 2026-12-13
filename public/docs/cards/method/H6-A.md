# H6-A · Centroid difference

**English** · [Italiano](H6-A.it.md)

Behavioral direction · **measured** · method

Estimate a direction from states with correct or wrong forced stops. Class means exclude invalid and unfinished answers.

## Notation

`v ∝ μ₊ − μ₋`

## GPQA Short · 1024 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 6141 | 6173 | 146.76 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 2 | 0 | 0 | 3 |

Row SHA-256 `e8f474b0bd00b2b2db416d1e9249efac966882ccc53185764eb3c325aa6a5a89`

## GPQA Long · 4096 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0/20 | 1 | 0 | 19 | 79065 | 79070 | 2036.23 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 5 | 0 | 0 | 19 |

Row SHA-256 `1f90e4c02d2567e789680ccc605b68d949c64b5866174f550d91361919d62855`

These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.

## Traceability

GPQA snapshot 2026-12-13T21:41:07.078Z · `#hypotheses/H6-A/en`

[Source in repository](../../../../benchmark/ULTIMA.md) · [Methods and limits](../../../../docs/METHODS.md) · [Catalog](../../README.md) · [JSON](../../catalog.json)
