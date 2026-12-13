# H6-A · Differenza dei centroidi

[English](H6-A.md) · **Italiano**

Direzione comportamentale · **Misurato** · Metodi e controlli

Stima una direzione dagli stati con esito corretto o errato a chiusura forzata. Escludi dal calcolo delle medie i casi incompleti o non validi.

## Notazione

`v ∝ μ₊ − μ₋`

## GPQA Breve · 1024 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 6141 | 6173 | 146,76 s |

| Riferimento | Errata → corretta | Non valida o incompleta → corretta | Corrette perse | Nuove errate | Nuove non valide | Nuove incomplete |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.it.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.it.md) | 0 | 0 | 2 | 0 | 0 | 3 |

SHA-256 delle righe `e8f474b0bd00b2b2db416d1e9249efac966882ccc53185764eb3c325aa6a5a89`

## GPQA Esteso · 4096 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0/20 | 1 | 0 | 19 | 79065 | 79070 | 2036,23 s |

| Riferimento | Errata → corretta | Non valida o incompleta → corretta | Corrette perse | Nuove errate | Nuove non valide | Nuove incomplete |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.it.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.it.md) | 0 | 0 | 5 | 0 | 0 | 19 |

SHA-256 delle righe `1f90e4c02d2567e789680ccc605b68d949c64b5866174f550d91361919d62855`

Totali esplorativi su Qwen4 Compact. Esteso usa casi con risultati precedenti discordanti. I costi dipendono dalle condizioni di esecuzione. Confronta le stesse domande nello stesso gruppo. Un nuovo errore può anche essere una risposta corretta persa.

## Tracciabilità

Edizione GPQA 2026-12-13T21:41:07.078Z · `#hypotheses/H6-A/it`

[Fonte nel repository](../../../../benchmark/ULTIMA.md) · [Metodi e limiti](../../../../docs/it/metodi.md) · [Catalogo](../../index.it.md) · [JSON](../../catalog.json)
