# Come interpretare un esperimento

[English](../METHODS.md) · [Guida al catalogo](ipotesi.md) · [Indice italiano](../it.md) · [Gruppi GPQA](gruppi-gpqa.md) · [Protocollo Compact](../../benchmark/ULTIMA.md#focused-gpqa-long) · [Metodi di screening](../../research/screen/README.md)

**Che cosa è cambiato?** Una risposta breve può essere prematura. Una risposta corretta in più può arrivare da una domanda prima rimasta incompleta. Una simulazione con meno passaggi può costare di più sul dispositivo. I tre esempi qui sotto mostrano come distinguere questi casi.

## Identifica prima il tipo di evidenza

| Fonte | Cosa puoi dedurre |
| --- | --- |
| [Fotografia di Compact](../edition.json) | Ricalcola le differenze sulle domande abbinate. Le schede dei metodi descrivono l’edizione alla data di acquisizione. |
| [Esiti di Giorno zero](calibrazione.md) | Confronta voti primari, recuperi e lettura separata della scelta finale per tutte le 15 versioni. Il pilota sui compiti usa una configurazione di memoria diversa. |
| [Studio di sviluppo su Unsloth](studio-nativo.md) | Verifica il meccanismo con interventi controllati. Per P118 le stesse sei domande hanno prodotto 18 risposte naturali con tre semi. Per valutare l’indipendenza conta sei gruppi di domande. |
| [Gruppi GPQA](gruppi-gpqa.md) | Sul Mac dell’operatore confronta gli esiti valutati nello stesso gruppo e giro. Registra modello, protocollo, seme, budget, revisione e impronta del piano. Un codice come H16.3 può ricorrere con modelli e regole di campionamento diversi. |
| [Conferma indipendente](decisioni.md#conferma-indipendente) | Verifica l’ipotesi fissata su gruppi di domande nuovi e ripeti su altri gruppi disgiunti. La selezione, la prenotazione e un esito su domande già viste lasciano aperta questa verifica. |

Per esempio, il [replay di P119](prima-divergenza.md) sceglie fra due continuazioni registrate. Ottiene 15 corrette su 31 domande già osservate. Per valutare la strategia in esecuzione, cerca [P119 in Decisioni](http://127.0.0.1:5173/#home/decisions/P119/it) e controlla separatamente le ricevute di Breve ed Esteso. Includi il costo delle letture aggiuntive e della scelta del percorso. Ripetere le stesse domande può verificare l’implementazione, ma per valutare la generalizzazione servono domande nuove.

## H37 · Correggere un errore o riuscire a finire?

[H37](http://127.0.0.1:5173/#hypotheses/H37/it) cambia la riga di pesi che assegna un punteggio al token di fine ragionamento. Due domande di sviluppo avevano sempre la risposta corretta nei punti di misura. Per quelle H37 anticipa la chiusura, proteggendo i prefissi più difficili. La [modifica](../../benchmark/H33.md#final-gpqa-supplement) resta fissa durante la generazione.

Totali sulle stesse **20 domande** di Esteso nella [fotografia del 13 dicembre](../edition.json).

| Metodo | Corrette | Errate | Non valide | Incomplete | Token di ragionamento | Token in uscita | Secondi attivi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 0 | 1 | 0 | 19 | 79.065 | 79.070 | 1.736,414 |
| H16.3 | 5 | 13 | 2 | 0 | 10.575 | 10.760 | 275,944 |
| H31 | 4 | 12 | 3 | 1 | 13.992 | 14.482 | 346,104 |
| H37 | 6 | 11 | 2 | 1 | 13.049 | 13.379 | 334,566 |

| H37 rispetto a | Errata → corretta | Incompleta o non valida → corretta | Corrette perse | Nuove errate | Saldo corrette |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 0 | 6 | 0 | 10 | +6 |
| H16.3 | 1 | 1 | 1 | 1 | +1 |
| H31 | 2 | 0 | 0 | 1 | +2 |

**La lettura cambia con il riferimento.** Original ha esaurito il budget su 19 domande. H37 ne recupera sei e produce dieci nuove risposte errate. Rispetto a H31 conserva quattro risposte corrette e corregge due errori, ma introduce anche una nuova risposta sbagliata. Rispetto a H16.3 perde una risposta corretta e richiede più tempo. Su Breve H37 e H31 ottengono entrambe 7/11. Serve una verifica indipendente.

Per controllare la terza riga esegui `node scripts/docs.mjs show H37` e leggi `panels.long.paired.H31`. Confronta con `node scripts/docs.mjs show H31`. Il saldo è `corrections + recovered − lost`.

## Quali risultati si possono confrontare?

- **Modello e compito.** Questo confronto su H37 usa Qwen4 Compact, domande a scelta multipla GPQA Extended in inglese, ragionamento High e scelta del token con il punteggio più alto. Il [laboratorio](../../WEIGHT-SPACE-PROGRAMMING.md) usa un estratto BF16 distinto. L’interferenza è calcolata in modo classico. Non ci sono prove di accelerazione quantistica.
- **Breve.** Undici domande con limite di 1.024 token. Le 59 configurazioni complete producono 649 decisioni. Alcuni metodi sono stati sviluppati dopo avere visto risultati precedenti.
- **Esteso.** Venti domande diverse con limite di 4.096 token, scelte tra disaccordi precedenti. Il [piano ristretto](../../benchmark/gpqa-focus-v1.json) comprende 35 varianti. Le due risposte H4-D archiviate e i supplementi temporali non rientrano in questo confronto.
- **Unità di misura.** Una domanda offre un’osservazione appaiata. Le cinque strategie [H33](../../benchmark/H33.md) possono condividere una generazione. Cinque giudizi non equivalgono a cinque repliche indipendenti.
- **Limite.** Sono campioni piccoli e già osservati. Per isolare l’effetto del limite di token servono le stesse domande a entrambi i budget.

La correttezza è `correct / n` e include nel denominatore gli errori, i casi non validi e quelli incompleti. Il trattino indica un dato assente. Una perdita può anche essere un nuovo errore. I token di uscita includono già il ragionamento. Una variazione negativa di costo indica risparmio. Il tempo attivo esclude le pause. Le [condizioni di esecuzione](../../benchmark/ULTIMA.md#resource-envelope) sono variate durante Esteso.

### Quando la risposta è chiara ma fuori formato

GPQA valuta l’opzione finale. Il criterio stretto controlla il formato richiesto e confronta la scelta con la chiave. Il ragionamento può usare parole diverse da quelle della spiegazione di riferimento. Una prova in attesa di valutazione è diversa da una prova già classificata come incompleta per esaurimento dei token.

Nella [revisione semantica privata](gruppi-gpqa.md#interpretare-le-scelte-fuori-formato) si può riconoscere una singola opzione anche da una parafrasi univoca nella risposta finale. Le scelte contraddittorie restano irrisolte. Riporta il conteggio accanto al voto stretto sulle stesse domande. Voto iniziale, catalogo e decisione di ammissione restano invariati. La lettura non certifica la validità del ragionamento.

### Leggere la formula

A parità di prefisso, cambiare la riga di chiusura `C` di una quantità `Δ` sposta il suo punteggio di `hₜᵀΔ`, dove `hₜ` è lo stato al passo considerato. Se il margine originale è `gₜ`, la prima posizione con `gₜ + hₜᵀΔ > 0` predice una chiusura. Dopo un token diverso, i passi successivi della traccia precedente perdono validità. Verifica il segno dopo la quantizzazione Q8. `O` è la riga di apertura. In H5-3D `E` indica la fine del messaggio, mentre in H16.3 `E` e `L` sono le medie degli stati iniziali e finali.

Una chiusura imposta a un punto di misura serve a sondare la risposta. La generazione libera può fermarsi prima. H7.3 raggiunge i sei obiettivi in calibrazione e zero obiettivi esatti lasciando fuori a turno una domanda.

## R104 · Un turno risparmiato fa guadagnare tempo?

La [quarta prova](../../research/evidence/R104.md#run-4) riproduce 3.072 token registrati dopo la verifica. Due proposte concatenate risparmiano 372 turni simulati contro 349 del trasporto diretto e 335 di una sola proposta. Il vantaggio incrementale su quest’ultima è 37 turni. Mancano i costi reali di previsione, trasferimento, verifica e ripristino. La [verifica tecnica](../../research/R104-transport.md) elenca le operazioni richieste.

## P001 · Quando è possibile evitare una prova costosa?

[P001](http://127.0.0.1:5173/#hypotheses/P001/it) cerca sequenze simili saltando una posizione. Suggerisce il successore solo se tutti i riscontri concordano. Al costo relativo di verifica di 0,70782 il risparmio massimo stimato è circa il 6,905% su sei tracce di sviluppo. Resta sotto l’obiettivo del 10%. Se il costo, le tracce o i candidati cambiano, ricalcola il limite. Consulta le [ipotesi di partenza](../../research/screen/prospectus.md) e le [prove successive](../../research/screen/future-evidence.md).

## Prima di generalizzare

Fissa in anticipo il meccanismo, i controlli, le esclusioni, i criteri e il budget. Separa le famiglie di domande tra sviluppo e verifica. Considera tutte le alternative esplorate quando correggi per confronti multipli. Ripeti in condizioni omogenee, misura tutti i costi e conserva i risultati negativi. La validazione su nuovi compiti rappresenta una prova distinta.
