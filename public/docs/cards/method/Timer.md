# Timer · H2 before token 200, otherwise H1

**English** · [Italiano](Timer.it.md)

Baselines and controls · **measured** · method

Use elapsed tokens to choose the edit. H10 uses periodicity. Compare how often their decisions differ.

## GPQA Short · 1024 tokens

| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 5295 | 5327 | 130.47 s |

| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.md) | 0 | 0 | 2 | 0 | 0 | 3 |

Row SHA-256 `5864d1964103633225874f5f0184fd8ba8359a810d1701e4ff0908d725406743`

These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.

## Traceability

GPQA snapshot 2026-12-13T21:41:07.078Z · `#hypotheses/Timer/en`

[Source in repository](../../../../benchmark/ULTIMA.md) · [Methods and limits](../../../../docs/METHODS.md) · [Catalog](../../README.md) · [JSON](../../catalog.json)
