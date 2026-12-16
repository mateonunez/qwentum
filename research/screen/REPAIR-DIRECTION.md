# Which changes fix the answer?

[Italiano](#italiano) · [Evidence](repair-direction-v1.json) · [Readout](repair_direction.py) · [Research context](REPAIR-REFERENCES.md)

**Decision · hold `repair-direction.v1`.** We can reproduce a comparison about changing answers. None of the observed pairs tests whether the proposed score separates a correction from a switch to a different error. Retire the separate rule for guessing the next letter. Keep the simpler change score as a diagnostic only.

## What the archive can tell us

The [P118 pilot](NATIVE-STUDY.md) contains six exposed development questions with three seeds each. We compare the same path's forced answers at 32→64, 64→128 and 128→256 reasoning tokens. Each branch resumes the sampler after forcing CLOSE. The 54 transitions comprise 31 unchanged explicit letters, 5 corrections, 3 regressions, 3 switches between wrong letters and 12 transitions involving an invalid answer. None ended unfinished on these forced branches. Each of the 72 checkpoints belongs to a single path and adjacent transitions share endpoints.

**The primary contrast is missing.** At each question and clock we can compare three pairs of seeds. These 54 pairs are different from the 54 transitions. Both paths have readable endpoints in 37 pairs. Both start wrong in 17 pairs and on the same error in 15. Seven of the 15 have one change. None has two, even if we allow different starting errors across the 17. The primary result is unknown. A score of zero would be incorrect.

## Measurement

Read the four Q6_K output rows at the final projection input before drawing token `t`. For each window of eight states, take the softmax of the mean A–D logits. Let `d` be the vector for `t−7…t` minus the one for `t−23…t−16`. These shares are restricted to four letters. They do not measure the probability of a valid answer. No forced output, future token or key enters the score.

- Let `p` be the prompt-end four-letter softmax, `u = p − ¼`, and `A = d·u`. This recovers the earlier alignment score because the components of `d` sum to zero.
- For the primary prediction remove that direction, `r = d − u A / (u·u)`, keeping `d` when `u` is zero. The larger `‖r‖` should mark the correction when both paths change the same wrong answer. Compare against `‖d‖`, `A` and the early score at 32.
- The secondary rule predicts a destination by `argmax r` among all four options. A tie abstains and stays in the denominator. The rule finds **2/11** changed destinations, including **1/5** corrections. The recent distribution alone finds 3/11, the prompt alone 3/11 and `argmax d` 1/11.

## Why the earlier 9/9 can mislead

A separate retrospective test ranks a switch above persistence. Selecting pairs requires later observations. Half credit goes to tied scores. The aggregate also reports a mean giving each question equal weight.

| Score | Same question, time and starting option | Same question and time |
| --- | ---: | ---: |
| Alignment A | 9/9 | 12/14 |
| A at 32 | 7/9 | 11/14 |
| Total movement ‖d‖ | 5/9 | 6/14 |
| Residual movement ‖r‖ | 3/9 | 4/14 |
| Change in share of the initial leader B, post hoc | 9/9 | 12/14 |
| Recent share of that leader, post hoc | 8/9 | 10/14 |

The nine comparisons reuse six changes on four questions. The higher score picks a correction six times, a regression twice and a switch between errors once. Counting each change once leaves four repairs, one loss and one switch between errors.

Replacing the prompt reference with the other five prompts' mean gives 6/9. Of 720 reassignments of prompt references, 24 preserve 9/9. None of the 265 permutations with no fixed point does. Only the identity among six synchronized seed permutations reaches 9/9. These counts describe sensitivity after exploration. They do not establish significance.

**A simpler explanation.** Set `m = argmax p` and `B = d[m]`. This post hoc control needs only the initial leader's index plus both four-letter windows. The leader was correct on just one of the four contributing questions. The best single fixed letter gets 7/9. A and B make the same two mistakes on the broader set. Removing any one contributing question leaves their mean difference at zero. Their rankings agree strictly on 52 of all 54 seed pairs, with one shared tie and one disagreement.

For `e = dᵢ − dⱼ` and `s = sign(e[m])`, the smallest possible signed alignment difference at a fixed initial leader mass is `p[m] |e[m]| + (1 − p[m]) min(k ≠ m) s e[k]`. It assigns all remaining mass to the least favorable coordinate. It is positive for 8/9 and 13/14 pairs. On those pairs even the most adverse redistribution cannot reverse B's ordering.

**Single paths.** A positive B precedes 4 of 5 corrections, all 3 regressions, 1 switch between errors, 17 unchanged answers and 8 unresolved transitions. At 128 tokens the residual's leading letter matches 1/9 readable natural answers, versus 5/9 from the recent distribution alone. Nine other natural continuations were unfinished. Guessing the key across all 18 paths gives 7/18 for the residual and 7/18 for total letter movement. These exploratory checks supply no stopping rule or measured speed benefit.

## Reopening condition

Freeze a collection budget and a single 128→256 comparison on fresh development questions and distinct seeds. Record scores before observing any forced outcome. First check whether at least eight independent questions supply an informative pair. If they do, require better ranking than the simple controls, including B and a token-frequency predictor, after dropping the strongest group. Measure natural outcomes, branch costs and latency separately. Require disjoint validation and repeat before any promotion. No new run has been scheduled for this test.

## Italiano

[Studio P118](../../docs/it/studio-nativo.md) · [Fonti](REPAIR-REFERENCES.md#italiano) · [Dati aggregati](repair-direction-v1.json)

**Decisione · `repair-direction.v1` in sospeso.** Abbiamo riprodotto il confronto sul cambio di risposta. Manca una coppia che distingua la correzione dal passaggio a un altro errore. Accantoniamo la regola per indovinare la nuova lettera. Conserviamo il segnale di cambio più semplice come diagnostica.

**Che cosa abbiamo misurato.** Sei domande di sviluppo già viste, tre semi per domanda, 72 risposte a chiusura forzata con il campionatore clonato. Nei 54 passaggi a 32→64, 64→128 e 128→256 token troviamo 31 lettere stabili, 5 correzioni, 3 peggioramenti, 3 cambi fra errori e 12 passaggi con almeno una risposta invalida. Nessuna risposta forzata è rimasta incompleta. Due passaggi consecutivi condividono un estremo.

A ogni domanda e istante possiamo abbinare tre coppie di semi. Queste 54 coppie hanno un denominatore distinto dai 54 passaggi. Solo 37 hanno quattro estremi leggibili. In 17 entrambi i percorsi partono da un errore, in 15 dallo stesso errore. In 7 delle 15 coppie cambia una sola risposta. In nessuna cambiano entrambe, anche ammettendo errori diversi nelle 17 coppie. La misura primaria resta sconosciuta.

**Il calcolo.** Prima di estrarre il token `t`, proiettiamo gli stati sulle quattro righe Q6_K delle opzioni. Calcoliamo la softmax dei logit medi nelle finestre `t−7…t` e `t−23…t−16`. La loro differenza è `d`. Sono quote relative alle sole lettere A–D. Il segnale non legge soluzioni, risposte forzate o token futuri.

Con `p` uguale alla softmax iniziale su A–D e `u = p − ¼`, l'allineamento è `A = d·u`. Rimuoviamo questa direzione con `r = d − u A / (u·u)`, conservando `d` se `u` è nullo. La previsione primaria assegna un valore di `‖r‖` maggiore al percorso che si corregge. La regola secondaria sceglie la lettera con la componente maggiore di `r`. In caso di pareggio si astiene e rimane nel denominatore. Indovina **2/11** cambi, compresa **1/5** delle correzioni. Le sole quote recenti o iniziali ne indovinano 3/11 ciascuna, la componente maggiore di `d` ne indovina 1/11.

**Il 9/9.** Il confronto precedente chiede quale percorso cambia rispetto a quello che mantiene la risposta. La selezione delle coppie richiede di conoscere gli esiti successivi. Ogni pareggio vale mezzo punto. Nei dati aggregati la media per domanda assegna lo stesso peso a ciascuna.

| Segnale | Stessa domanda, tempo e opzione iniziale | Stessa domanda e tempo |
| --- | ---: | ---: |
| Allineamento A | 9/9 | 12/14 |
| A a 32 token | 7/9 | 11/14 |
| Movimento totale ‖d‖ | 5/9 | 6/14 |
| Movimento residuo ‖r‖ | 3/9 | 4/14 |
| Variazione della quota della favorita iniziale B, a posteriori | 9/9 | 12/14 |
| Quota recente della favorita, a posteriori | 8/9 | 10/14 |

Nei nove confronti il punteggio maggiore indica sei volte una correzione, due volte un peggioramento e una volta un cambio fra errori. I confronti riutilizzano sei cambi su quattro domande. Contando ciascun cambio una sola volta restano quattro correzioni, una perdita e un passaggio a un altro errore.

La media iniziale delle altre cinque domande ottiene 6/9. Delle 720 permutazioni dei riferimenti iniziali, 24 conservano il 9/9. Nessuna delle 265 senza punti fissi lo conserva. Fra le sei permutazioni sincronizzate dei semi soltanto l'identità ottiene 9/9. Questi controlli descrittivi risentono della ricerca a posteriori.

**Una spiegazione più semplice.** Per `m = argmax p`, basta seguire `B = d[m]`. Servono ancora i quattro logit per le due finestre. La favorita iniziale è corretta in una sola delle quattro domande considerate. La migliore lettera fissa ottiene 7/9. A e B sbagliano le stesse due coppie su 14 e restano pari escludendo una domanda alla volta. Sulle 54 coppie fra semi si osservano 52 ordinamenti concordi, un pareggio comune e una discordanza. Il limite matematico riportato sopra dimostra che, tenendo fissa la quota iniziale della favorita, neppure la peggiore redistribuzione del resto può invertire l'ordine in 8/9 e 13/14 coppie.

**Su un percorso singolo**, B positivo precede 4 delle 5 correzioni, tutti e 3 i peggioramenti, 1 cambio fra errori, 17 risposte stabili e 8 passaggi irrisolti. A 128 token la lettera suggerita dal residuo coincide con 1/9 risposte naturali leggibili, rispetto a 5/9 delle sole quote recenti. Le altre nove sono rimaste incomplete. Sui 18 percorsi, sia il residuo sia il movimento grezzo indovinano la soluzione 7 volte. Nessuna evidenza di un beneficio in velocità o di una regola di arresto affidabile.

**Quando riaprire.** Fissare prima un costo massimo e il solo intervallo 128→256 su domande di sviluppo nuove e semi distinti. Registrare i segnali prima di osservare le risposte forzate. Verificare anzitutto che almeno otto domande indipendenti offrano una coppia informativa. Richiedere un vantaggio sui controlli semplici, inclusi B e le frequenze dei token, anche togliendo il gruppo migliore. Misurare separatamente esiti naturali, costo delle diramazioni e tempi. Servono conferma indipendente e replica prima della promozione. Nessun nuovo test è stato programmato.

## Reproduction · Riproduzione

The first command uses portable fixtures. The second requires the sealed local P118 development receipts, the original capture, tokenizer and output rows. It checks all 18 packet digests, the pilot summary and all 24 overlapping windows for seed 74112. It prints only aggregates.

Il primo comando usa dati sintetici e aggregati. Il secondo richiede le registrazioni locali di sviluppo P118, il campionamento originale, il tokenizer e le righe di uscita. Verifica le impronte dei 18 pacchetti, il riepilogo del pilota e le 24 finestre comuni al seme 74112. Stampa solo aggregati.

```sh
python3 -B -m unittest research.screen.test_repair_direction
PYTHONPATH=benchmark python3.12 -B -m research.screen.repair_direction | cmp - research/screen/repair-direction-v1.json
```
