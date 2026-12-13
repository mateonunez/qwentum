# Original · Qwen4 Compact invariato

[English](Original.md) · **Italiano**

Riferimenti e controlli · **Misurato** · Metodi e controlli

Misura la risposta senza modifiche. Un recupero al limite di token è diverso dalla correzione di una risposta errata.

## GPQA Breve · 1024 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 6141 | 6173 | 147,04 s |

SHA-256 delle righe `ba09d1a27b428f8368683727936880f74fcb02e3253ec8819dc01b6163faab3d`

## GPQA Esteso · 4096 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0/20 | 1 | 0 | 19 | 79065 | 79070 | 1736,41 s |

SHA-256 delle righe `7e6b6441254cf4af06143374862927f43c13ac9725e0f6c06853393aafb1a1e9`

Totali esplorativi su Qwen4 Compact. Esteso usa casi con risultati precedenti discordanti. I costi dipendono dalle condizioni di esecuzione. Confronta le stesse domande nello stesso gruppo. Un nuovo errore può anche essere una risposta corretta persa.

## Tracciabilità

Edizione GPQA 2026-12-13T21:41:07.078Z · `#hypotheses/Original/it`

[Fonte nel repository](../../../../benchmark/ULTIMA.md) · [Metodi e limiti](../../../../docs/it/metodi.md) · [Catalogo](../../index.it.md) · [JSON](../../catalog.json)
