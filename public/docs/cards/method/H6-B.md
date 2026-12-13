# H6-B · Fisher discriminant

**English** · [Italiano](H6-B.it.md)

Behavioral direction · **measured** · method

Estimate a direction from states with correct or wrong forced stops. Class means exclude invalid and unfinished answers.

## Notation

`v ∝ (Σ + λI)⁻¹(μ₊ − μ₋)`

## GPQA Short · 1024 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 6141 | 6173 | 147.74 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 2 | 0 | 0 | 3 |

Row SHA-256 `f490f2a0dc628c0427585bad769f217ba98af2442b5530df9c00bd28a33fe75b`

## GPQA Long · 4096 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0/20 | 1 | 0 | 19 | 79065 | 79070 | 2026.74 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 5 | 0 | 0 | 19 |

Row SHA-256 `4a3bd7d88ffa215e8743223eac0ea4bcead45e0887622041a8a5b17f9223215d`

These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.

## Traceability

GPQA snapshot 2026-12-13T21:41:07.078Z · `#hypotheses/H6-B/en`

[Source in repository](../../../../benchmark/ULTIMA.md) · [Methods and limits](../../../../docs/METHODS.md) · [Catalog](../../README.md) · [JSON](../../catalog.json)
