# H6-B · Discriminante di Fisher

[English](H6-B.md) · **Italiano**

Direzione comportamentale · **Misurato** · Metodi e controlli

Stima una direzione dagli stati con esito corretto o errato a chiusura forzata. Escludi dal calcolo delle medie i casi incompleti o non validi.

## Notazione

`v ∝ (Σ + λI)⁻¹(μ₊ − μ₋)`

## GPQA Breve · 1024 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 6141 | 6173 | 147,74 s |

| Riferimento | Errata → corretta | Non valida o incompleta → corretta | Corrette perse | Nuove errate | Nuove non valide | Nuove incomplete |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.it.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.it.md) | 0 | 0 | 2 | 0 | 0 | 3 |

SHA-256 delle righe `f490f2a0dc628c0427585bad769f217ba98af2442b5530df9c00bd28a33fe75b`

## GPQA Esteso · 4096 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0/20 | 1 | 0 | 19 | 79065 | 79070 | 2026,74 s |

| Riferimento | Errata → corretta | Non valida o incompleta → corretta | Corrette perse | Nuove errate | Nuove non valide | Nuove incomplete |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.it.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.it.md) | 0 | 0 | 5 | 0 | 0 | 19 |

SHA-256 delle righe `4a3bd7d88ffa215e8743223eac0ea4bcead45e0887622041a8a5b17f9223215d`

Totali esplorativi su Qwen4 Compact. Esteso usa casi con risultati precedenti discordanti. I costi dipendono dalle condizioni di esecuzione. Confronta le stesse domande nello stesso gruppo. Un nuovo errore può anche essere una risposta corretta persa.

## Tracciabilità

Edizione GPQA 2026-12-13T21:41:07.078Z · `#hypotheses/H6-B/it`

[Fonte nel repository](../../../../benchmark/ULTIMA.md) · [Metodi e limiti](../../../../docs/it/metodi.md) · [Catalogo](../../index.it.md) · [JSON](../../catalog.json)
