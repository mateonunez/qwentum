# Timer · H2 prima del token 200, altrimenti H1

[English](Timer.md) · **Italiano**

Riferimenti e controlli · **Misurato** · Metodi e controlli

Seleziona in base al tempo trascorso. H10 usa anche la periodicità. Verifica quante volte le due decisioni differiscono.

## GPQA Breve · 1024 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5/11 | 3 | 0 | 3 | 5295 | 5327 | 130,47 s |

| Riferimento | Errata → corretta | Non valida o incompleta → corretta | Corrette perse | Nuove errate | Nuove non valide | Nuove incomplete |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.it.md) | 0 | 0 | 0 | 0 | 0 | 0 |
| [H16.3](H16.3.it.md) | 0 | 0 | 2 | 0 | 0 | 3 |

SHA-256 delle righe `5864d1964103633225874f5f0184fd8ba8359a810d1701e4ff0908d725406743`

Totali esplorativi su Qwen4 Compact. Esteso usa casi con risultati precedenti discordanti. I costi dipendono dalle condizioni di esecuzione. Confronta le stesse domande nello stesso gruppo. Un nuovo errore può anche essere una risposta corretta persa.

## Tracciabilità

Edizione GPQA 2026-12-13T21:41:07.078Z · `#hypotheses/Timer/it`

[Fonte nel repository](../../../../benchmark/ULTIMA.md) · [Metodi e limiti](../../../../docs/it/metodi.md) · [Catalogo](../../index.it.md) · [JSON](../../catalog.json)
