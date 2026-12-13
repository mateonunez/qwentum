# H33-Review · Controllo con tempo extra

[English](H33-Review.md) · **Italiano**

Interferenza reversibile del ragionamento · **Misurato** · Metodi e controlli

Controllo con un secondo ragionamento fino a 128 token. Possiamo recuperare una risposta che il modello aveva quasi scelto?

## GPQA Breve · 1024 token

| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 7/11 | 3 | 1 | 0 | 3247 | 3396 | 129,56 s |

| Riferimento | Errata → corretta | Non valida o incompleta → corretta | Corrette perse | Nuove errate | Nuove non valide | Nuove incomplete |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](Original.it.md) | 0 | 2 | 0 | 0 | 1 | 0 |
| [H16.3](H16.3.it.md) | 0 | 0 | 0 | 0 | 0 | 0 |

SHA-256 delle righe `1dfe827c9a44d35d5a4ad2308145adab4914d298a0f85506e4787c1ecd6b3f27`

## GPQA Esteso · 4096 token

0 righe su 20 al momento del salvataggio. I punteggi compaiono solo a gruppo completo.

Totali esplorativi su Qwen4 Compact. Esteso usa casi con risultati precedenti discordanti. I costi dipendono dalle condizioni di esecuzione. Confronta le stesse domande nello stesso gruppo. Un nuovo errore può anche essere una risposta corretta persa.

## Tracciabilità

Edizione GPQA 2026-12-13T21:41:07.078Z · `#hypotheses/H33-Review/it`

[Fonte nel repository](../../../../benchmark/H33.md) · [Metodi e limiti](../../../../docs/it/metodi.md) · [Catalogo](../../index.it.md) · [JSON](../../catalog.json)
