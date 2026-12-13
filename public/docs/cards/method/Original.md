# Original · Unmodified Qwen4 Compact

**English** · [Italiano](Original.it.md)

Baselines and controls · **measured** · method

Measure the unchanged model. Track recoveries from the token limit separately from corrections to wrong answers.

## GPQA Short · 1024 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 6141 | 6173 | 147.04 s |

Row SHA-256 `ba09d1a27b428f8368683727936880f74fcb02e3253ec8819dc01b6163faab3d`

## GPQA Long · 4096 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0/20 | 1 | 0 | 19 | 79065 | 79070 | 1736.41 s |

Row SHA-256 `7e6b6441254cf4af06143374862927f43c13ac9725e0f6c06853393aafb1a1e9`

These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.

## Traceability

GPQA snapshot 2026-12-13T21:41:07.078Z · `#hypotheses/Original/en`

[Source in repository](../../../../benchmark/ULTIMA.md) · [Methods and limits](../../../../docs/METHODS.md) · [Catalog](../../README.md) · [JSON](../../catalog.json)
