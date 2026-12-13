# Selective · 2D opening and closing rows

**English** · [Italiano](Selective.it.md)

Baselines and controls · **measured** · method

Build the new closing row in the opening and closing plane. H5-3D adds a third direction.

## GPQA Short · 1024 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 5913 | 5945 | 141.04 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 2 | 0 | 0 | 3 |

Row SHA-256 `b1d559221311ee9da168485b9fe7b17936491638c26115d15d935a8e262dbbf7`

These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.

## Traceability

GPQA snapshot 2026-12-13T21:41:07.078Z · `#hypotheses/Selective/en`

[Source in repository](../../../../benchmark/ULTIMA.md) · [Methods and limits](../../../../docs/METHODS.md) · [Catalog](../../README.md) · [JSON](../../catalog.json)
