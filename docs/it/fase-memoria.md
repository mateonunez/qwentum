# Fase, geometria compressa e memoria dell’attenzione

[English](../../research/screen/PHASE-MEMORY.md) · [Lab](http://127.0.0.1:5173/#lab/future/P115/it) · [Dati aggregati](../../research/screen/phase-memory-v1.json) · [Calcolo](../../research/screen/phaseMemory.js)

14 dicembre 2026 · Qwen4 Compact · P112–P115 appartengono alla stessa famiglia esplorativa. Le sei tracce e i pannelli GPQA sono già stati osservati. Le decisioni seguono l’analisi dei dati. Nessuna nuova inferenza, valutazione, latenza reale o lettura KV. Il registro esecutivo resta invariato.

| Revisione | Decisione | Prossima prova |
| --- | --- | --- |
| [P112.v1](http://127.0.0.1:5173/#hypotheses/P112/it) | Prima verifica di fattibilità | Contare le chiusure ripetute e confrontare il ripristino con un semplice divieto |
| [P113.v1](http://127.0.0.1:5173/#hypotheses/P113/it) | Scartata | Lo spareggio a 64 coordinate perde anche ipotizzando letture gratuite |
| [P114.v1](http://127.0.0.1:5173/#hypotheses/P114/it) | In attesa | Misurare lettura dell’attenzione, verifica e ripristino della cache |
| [P115.v1](http://127.0.0.1:5173/#hypotheses/P115/it) | In attesa | Isolare i singoli interventi, misurare il prezzo e replicare su gruppi nuovi |

## P112 · La riga serve ancora dopo la prima chiusura?

Lo [studio sulle interruzioni anticipate](https://arxiv.org/abs/2611.00166) suggerisce di contare anche il lavoro successivo. La fase indica se il ragionamento del turno è ancora aperto. Dopo il primo CLOSE di H37 si propone di ripristinare la riga originale senza correggere i token già emessi. Ogni nuovo turno ripartirebbe con H37. È un intervento classico sui punteggi.

Tra le [versioni registrate](../../benchmark/bench-registry-v1.json), nel Breve ci sono 6 formati invalidi (11 versioni × 11 domande) e nell’Esteso 19 (10 × 20, H25.3-L differita). Le chiusure ripetute sono rispettivamente zero e tre. Raggruppando almeno due versioni per domanda e durata del ragionamento, escluse le interruzioni, le sequenze divergono in 0/21 gruppi nel Breve e 1/37 nell’Esteso. Su E91 cinque versioni chiudono a 114. La durata da sola non dimostra l’identità dei prefissi. Il controllo privato ha trovato identici i primi 116 token di H37 e H25.3-E, poi una coppia ripetuta in H25.3-E. Il caso è già noto e il voto invalido resta invariato.

[H37](../../public/docs/cards/method/H37.it.md) non presenta doppie chiusure documentate nei due pannelli. Prima misurarne la frequenza su nuovi turni. Confrontare H37 permanente, ripristino, blocco delle chiusure successive e Original, a parser, budget, prompt e valutazione identici. Controllare il prefisso comune fino al primo CLOSE fra le varianti di H37. Misurare formato, azioni valide, soluzioni e costo del cambio. Richiedere almeno due recuperi indipendenti e nessuna perdita per proseguire. Se il divieto pareggia a costo minore, scartare. Bench v3 supporta righe statiche.

I recuperi di formato giustificano solo l’approfondimento. La soglia di qualità richiede almeno due errori espliciti corretti, zero perdite, al massimo il 10% di tempo attivo aggiuntivo e gli altri controlli di Home. Per accelerazione esatta serve almeno il 10% di tempo attivo in meno rispetto sia al seriale sia al testo con la stessa politica di fase.

## P113 e P114 · Cosa contengono le alternative?

La [geometria predittiva](https://arxiv.org/abs/2609.37717) suggerisce di verificare quali coordinate contano. Selezioniamo 16 + 32k per k da 0 a 63 e normalizziamo. È un campionamento diverso dalla precedente [proiezione con segni](../../research/screen/future-evidence.md). Al passo t conosciamo il token verificato xₜ e lo stato che lo ha scelto. Fra le occorrenze precedenti j dello stesso token copiamo al massimo quattro token dopo j, senza superare t. Una verifica consuma un passo di riferimento e il prefisso esatto. Il testo usa il suffisso più lungo di almeno tre token, preferendo il più recente nei pareggi. P113 usa prima il coseno, poi la recenza.

[KVShot](https://arxiv.org/abs/2604.26412) ispira P114. A ogni ricorrenza offriamo il miglior suffisso e fino a tre altri precedenti scelti per coseno. Per la verifica futura fissiamo una testa di interrogazione nell’ultimo strato di attenzione completa e la relativa testa KV. Per ogni j leggiamo la chiave e il valore alla posizione j+1 nella convenzione precedente alla decisione, fino al precedente xⱼ. Usiamo l’attenzione dell’interrogazione corrente per mediare i valori, li ordiniamo per coseno rispetto alla media e ci asteniamo sotto una soglia fissata su gruppi di sviluppo separati. Controlli con sole chiavi, sola geometria, valori disallineati fra posizioni passate e quattro suffissi testuali. Stessa finestra e stesso budget di calibrazione. L’archivio contiene stati ricostruiti, token e margini. Mancano interrogazioni, chiavi e valori allineati.

## P115 · Conviene prima della chiusura?

La [ricerca adattiva](https://arxiv.org/abs/2606.05742) motiva la scelta dei blocchi. Incrociare H37 permanente e P112 con generazione seriale, copia testuale e P114. Fermare la proposta al primo CLOSE, senza confermare token successivi. Ogni accelerazione deve produrre esattamente la sequenza e le chiusure della propria versione seriale. Confrontare a parte la qualità con Original e H37. La continuazione dopo il ripristino richiede una nuova generazione.

Ogni [chiusura H37](../../research/screen/stop-result.json) delimita un prefisso, CLOSE incluso. D6 resta aperta a 512. I cinque prefissi appartengono alle stesse sei tracce. Il prezzo β misura i passi aggiuntivi per verifica. Passi netti S = token accettati − β × verifiche. A ogni posizione si calcola il massimo fra saltare la proposta e k − β + F(t + 1 + k) per ogni lunghezza esatta k disponibile. Il selettore ideale conosce il futuro, può accorciare i blocchi e non paga le letture. Stesse libertà per quattro alternative testuali.

| Prefissi e prezzo | Testo | P113 | Quattro suffissi ideali | Gruppo misto ideale | Massimo sul testo |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6 × 512, β = 1 | 165 | 163 | 552 | 563 | 13,69% |
| 5 prefissi H37, β = 1 | 109 | 107 | 232 | 232 | 10,18% |
| 6 × 512, β = 0,5 | 315 | 313,5 | 781,5 | 793 | 17,34% |
| 5 prefissi H37, β = 0,5 | 165 | 163,5 | 318,5 | 319 | 13,37% |

La percentuale è (F − S_testo) / (token − S_testo). A β = 1 il massimo è 123 su 1.208 passi residui. Per arrivare al 10% restano solo 2,2 passi per tutti i costi extra. Togliendo D4 il massimo scende all’8,19%. A metà prezzo il minimo fra le esclusioni è 10,96%. Massimi uguali non dimostrano selettori equivalenti. Il vantaggio KV resta ignoto.

Nel tempo attivo includere ingresso, estrazione, proiezione, trasferimenti, ricerca, scarti, verifica, ripristino KV e stato ricorrente, cambio di fase e uscita. Separare preparazione e memoria di picco. Applicare [qualificazione e replica](../../benchmark/HYPOTHESIS-PIPELINE.md) su gruppi nuovi. La selezione preliminare non autorizza alcuna esecuzione.

## Riproduzione

I test portabili verificano aggregati pubblici, impronte, controlli e casi sintetici. Il secondo comando usa l’archivio privato originale in sola lettura e stampa gli aggregati dalla radice del progetto.

```sh
node --test research/screen/phaseMemory.test.js
node research/screen/phaseReplay.mjs /percorso/dense.npz
```

L’impronta dell’implementazione identifica il calcolo preliminare. L’intervento nativo è ancora da implementare.
