# Does a change in hidden state predict a correction?

[Italiano](#italiano) · [Replay and decision](REPAIR-DIRECTION.md) · [Development study](NATIVE-STUDY.md) · [Screening rules](README.md)

**Proposed diagnostic.** Can a score recorded before the answer distinguish a fix from a switch to another wrong option?

| Primary source | Evidence and limit |
| --- | --- |
| [Liu et al., Tables 10–11](https://arxiv.org/html/2406.15673v2) | The authors separate fixes, changed errors and repeated errors. They explicitly ask for a revision. This leaves spontaneous changes during reasoning untested. |
| [Bulut, §4.4](https://arxiv.org/html/2609.03436v1) | At token 4 a reconstructed probe scored 0.849 pooled AUROC and 0.496 within problems, weighted by failure count. This tests final correctness. It leaves later corrections open. |
| [He et al., Tables 1–2](https://arxiv.org/html/2609.36461v1) | On MATH, mean probe AUROC fell from 0.66 across questions to 0.51 within questions. Phase alignment helped rank paths. Locating the 15% checkpoint in Table 1 requires the eventual path length. |
| [Ehab et al., §3.1](https://arxiv.org/html/2607.11089v1) | Their stopping objective trades expected accuracy against token cost. A gain in this utility alone cannot establish that more explicit errors were fixed. |

**Discriminating test.** Freeze the score and two token counts before seeing fresh questions. Score the first prefix before any forced answer. Use grades only for evaluation. Match paths by question, token count and initial wrong option. Both must switch by the second checkpoint. Does the score rank the fix above the new error? Count ties as half, average within each question, then weight questions equally.

Require a ranking score above both 0.5 and the score of a fixed predictor using token frequencies from the same prefix. Reject added value if a prespecified upper confidence bound for either gain is at most zero. Use independent questions as the sampling unit. Sparse or inconclusive evidence and gains driven by one question stay unresolved. Report coverage, unchanged errors, losses, invalid and unfinished answers separately. Keep missing observations unknown.

## Italiano

[Analisi e decisione](REPAIR-DIRECTION.md#italiano) · [Studio di sviluppo](../../docs/it/studio-nativo.md) · [Criteri di valutazione](../../docs/it/decisioni.md)

**Diagnostica proposta.** Un punteggio ricavato dallo stato interno prima della risposta distingue una correzione dal passaggio a un’altra opzione sbagliata?

| Fonte primaria | Evidenza e limite |
| --- | --- |
| [Liu et al., tabelle 10–11](https://arxiv.org/html/2406.15673v2) | Gli autori distinguono correzioni, cambi verso un altro errore ed errori ripetuti. Chiedono esplicitamente una revisione. Resta da verificare il caso dei cambi spontanei durante il ragionamento. |
| [Bulut, §4.4](https://arxiv.org/html/2609.03436v1) | Al token 4 un predittore ricostruito ottiene un’AUROC aggregata di 0,849 e di 0,496 entro problema, con pesi basati sul numero di insuccessi. Il test riguarda la correttezza finale. La previsione delle correzioni successive resta aperta. |
| [He et al., tabelle 1–2](https://arxiv.org/html/2609.36461v1) | Su MATH l’AUROC media scende da 0,66 fra domande a 0,51 entro domanda. Allineare le fasi aiuta a ordinare le traiettorie. Individuare il punto al 15% della tabella 1 richiede di conoscere la lunghezza finale. |
| [Ehab et al., §3.1](https://arxiv.org/html/2607.11089v1) | Il criterio di arresto bilancia accuratezza attesa e costo in token. Un aumento di questa utilità da solo non dimostra che siano stati corretti più errori espliciti. |

**Prova discriminante.** Fissare il punteggio e due posizioni in token prima di vedere nuove domande. Calcolare il punteggio sul primo prefisso prima di forzare una risposta. Usare gli esiti solo per valutare. Abbinare traiettorie con stessa domanda, stesso numero di token e stessa opzione iniziale sbagliata. Entrambe devono cambiare opzione entro il secondo punto. Il punteggio assegna un valore maggiore alla correzione che al nuovo errore? Assegnare metà punto ai pareggi, fare la media entro domanda e poi dare pari peso alle domande.

Richiedere un risultato superiore sia a 0,5 sia a quello di un predittore prefissato che usa le frequenze dei token dello stesso prefisso. Scartare il valore aggiunto se il limite superiore di confidenza prestabilito per uno dei due vantaggi è pari o inferiore a zero. Usare come unità le domande indipendenti. Sospendere il giudizio se i dati sono scarsi, incerti o il vantaggio dipende da una sola domanda. Riportare separatamente copertura, errori invariati, risposte corrette perse, invalide e incompiute. Le osservazioni mancanti restano ignote.
