# Quale ipotesi vale la pena misurare?

[English](../gpqa-screening.md) · [Gruppi GPQA](gruppi-gpqa.md) · [Compact Q8](http://127.0.0.1:5173/#home/gpqa/it) · [Prepara una prova](benchmark.md)

## Scegliere il confronto

| Punto di partenza | Prossimo passo |
| --- | --- |
| Un metodo registrato su Unsloth UD-IQ3_XXS | In [Breve → Piano](http://127.0.0.1:5173/#home/ud-round-short/plan/it) cerca per codice, nome o proposta. Salva un nuovo giro e [programma un singolo avvio](gruppi-gpqa.md#programmare-un-giro). Esamina i risultati di Breve prima di scegliere un gruppo separato per Esteso. |
| Una proposta di ricerca | Apri [Decisioni](http://127.0.0.1:5173/#home/decisions/research/it) per esaminare evidenze e controlli. Solo le implementazioni già verificate possono entrare nel piano di una prova di gruppo. |
| Una nuova formula per Compact | Segui la procedura locale qui sotto. Modifiche Q8 ed esiti restano associati a Compact. Per riusare l’idea su Unsloth servono un’implementazione Q6_K e una calibrazione dedicate. |
| Misure raccolte su un altro sistema | Usa le [misure esterne](#misure-esterne-facoltative). I risultati importati servono alla revisione e lasciano invariata la coda locale. |

## Provare una modifica senza avviare il modello

Apri [Nuova ipotesi](http://127.0.0.1:5173/#home/gpqa/create/it) nell’[app locale](../it.md#avvio-rapido). Chiama la bozza **Orthogonal close**, seleziona **Proiezione** e verifica che la direzione sia `perp(O - E, C)`. Imposta la norma a `0.120` e scegli **Ridurre tempo e token**. Cerca **33 + 60 generazioni** nell’anteprima. Tre versioni su 11 domande di Breve e 20 di Esteso danno 93 risposte previste. Puoi fermarti qui.

![Editor Compact in inglese. L’anteprima mostra la modifica, Originale e un controllo con le coordinate rimescolate e la stessa norma richiesta.](../assets/new-hypothesis.png)

**Come capire se la direzione conta?** Confrontala con la modifica di pari intensità a coordinate rimescolate. Se entrambe conservano le stesse risposte e risparmiano lo stesso tempo, il ruolo della direzione rimane da dimostrare.

## Avviare un confronto Compact locale dalla Home

Per questi passaggi serve l’ambiente privato di Compact. Per Unsloth segui la [guida ai gruppi GPQA](gruppi-gpqa.md).

1. Scegli [Nuova ipotesi](http://127.0.0.1:5173/#home/gpqa/create/it) per definire una direzione dai pesi originali. Dalle un nome, scegli l’obiettivo, inserisci la direzione, verifica il controllo e premi **Salva e prepara**. Una nuova revisione conserva la formula precedente e i suoi risultati. Per cambiare obiettivo crea una revisione. Prova formule con obiettivi diversi in esecuzioni separate.
2. Per dosare una modifica già registrata apri [Nuova variante](http://127.0.0.1:5173/#home/gpqa/new/it). Per ripetere un metodo al 100% scegli **Confronta → Prova su GPQA**. Per più metodi spunta le righe e apri **Prepara**. Da una proposta già scritta scegli **Definisci formula GPQA** per creare una revisione. Un altro decoder, uno strato diverso o un nuovo verificatore richiedono un’implementazione dedicata.
3. Scegli **Breve → Esteso** per tutte le 31 domande oppure **Solo Breve** per fermarti dopo 11. Per una formula, Originale, controllo rimescolato e candidata generano 33 risposte su Breve e 60 su Esteso. Le versioni comuni girano una volta per gruppo. Nessun esito viene copiato dall’archivio.
4. **Verifica piano** controlla dati e risorse locali senza avviare il modello. Rivedi conteggi e pesi. **Conferma e avvia** autorizza solo quel piano fino al punto di arresto scelto. Se il piano cambia o la verifica scade, ripeti il controllo. Ricaricando la stessa scheda ritrovi le modifiche alla bozza. L’autorizzazione scade.
5. [Live](http://127.0.0.1:5173/#home/gpqa/runs/it) si aggiorna ogni cinque secondi. Seleziona una domanda per consultare traccia locale, tempo attivo e token. **Pausa** richiede lo stop al controllo successivo. Per continuare scegli la stessa esecuzione in Live, verificala e premi **Conferma e riprendi**. Si riparte dalla prima risposta senza valutazione. Partire da Prepara crea una prova distinta.

In **Proposte**, **Nascondi da GPQA** rimuove dallo screening di questo browser una singola revisione locale. **Mostra in GPQA** la ripristina. Entrambi i comandi conservano la proposta e i risultati registrati.

### Cosa cambia nel modello

L’[editor di formule](http://127.0.0.1:5173/#home/gpqa/create/it) usa tre righe verificate della matrice di uscita di Compact, ognuna di 2.048 dimensioni. C chiude il ragionamento, O lo apre ed E termina il messaggio. Inserisci una direzione. Cambia solo C, in una copia privata.

| Espressione | Significato |
| --- | --- |
| `perp(O - E, C)` | Rimuovi da O − E la componente lungo C. |
| `reflect(E, O - C)` | Inverti la componente di E parallela a O − C. |
| `tanh(C * O) - E * roll(C)` | Moltiplica le coordinate corrispondenti, applica tanh elemento per elemento e sposta C di un posto a destra, a rotazione. |
| `unit(O) - 0.3 * unit(E)` | Normalizza separatamente i due vettori prima della sottrazione. |

Usa `+`, `-`, `*`, parentesi e numeri fino a 9.9999 con il punto e al massimo quattro decimali. L’[interprete](../../src/home/weightFormula.js) ammette fino a 31 operandi e operazioni in tutto. Il [motore](../../benchmark/home_formula.py) ricontrolla i tipi, accetta un risultato vettoriale e calcola `Q8(C + r × unit(direzione))`. La norma r va da 0,010 a 0,420 a passi di 0,001. L’intervallo comprende le dimensioni delle modifiche registrate su questo modello. Non garantisce l’accuratezza delle risposte.

Il controllo rimescola una volta le coordinate della modifica con seme 74112. Le due norme coincidono prima della codifica. **Verifica piano** mostra le norme dopo la decodifica e quante coordinate cambiano rispetto a C. Una direzione nulla, una riga duplicata o una sorgente diversa bloccano l’avvio. Un solo rimescolamento serve come controllo diagnostico. La generalizzazione richiede prove indipendenti.

Fino a 12 candidate possono condividere il piano. I dieci metodi registrati permettono anche di interpolare con `Q8(C + s/100 × (D − C))`, dove D è una riga registrata e s è un intero da 1 a 99. In quel caso il controllo usa D al 100%. Le formule usano `qwentum.gpqa.local.v2`. I piani v1 restano leggibili. Il piano locale contiene le operazioni e l’impronta della revisione. Il testo descrittivo rimane nel browser. Il motore non esegue codice incollato.

Servono il servizio di sviluppo (`npm run dev`), l’ambiente macOS/APFS predisposto, Qwen4 Compact, le versioni previste di Strata e del tokenizer, GPQA in inglese e il registro privato Q8. La versione pubblica permette di vedere il piano. Il [motore](../../benchmark/home_gpqa.py) condivide il blocco dei benchmark, usa un solo processo di inferenza con attività obiettivo del 50% e richiede alimentazione, almeno il 70% di carica all’avvio e 12 GiB liberi. Si ferma se manca la corrente, la carica scende al 10% o meno, la pressione sulla memoria diventa critica o lo spazio non basta. Piani, risultati e tracce in `.bench-cache` restano privati.

Live confronta solo le domande valutate per candidata, riferimento e controllo. Le percentuali positive sui costi indicano risparmio. Il tempo attivo comprende elaborazione del prompt e lettura dei punteggi per token. Il tempo totale comprende le pause. Gli esiti restano esplorativi anche dopo entrambi i gruppi. Conferma indipendente e trasferimento richiedono decisioni separate.

## Leggere un confronto Compact

Apri [H37](http://127.0.0.1:5173/#home/gpqa/H37/it). Breve usa 11 domande con un massimo di 1.024 token. Esteso usa 20 domande diverse a 4.096 token. Per stimare l’effetto del budget servono le stesse domande a entrambe le soglie. La differenza fra queste due percentuali comprende anche la difficoltà delle domande.

| Riferimento su Esteso | Corrette prima → dopo | Errori corretti | Recuperi da formato o limite | Corrette perse |
| --- | ---: | ---: | ---: | ---: |
| Originale | 0 → 6 | 0 su 1 | 6 su 19 | 0 |
| H16.3 | 5 → 6 | 1 | 1 | 1 |

Con **Confronta con → H16.3**, guarda E82 (correzione), E91 (recupero) ed E49 (perdita). Apri un numero per accedere all’archivio. **Lab** apre il confronto sulla prima correzione, perdita o recupero disponibile. Rispetto a Originale, H37 ha anche prodotto dieci nuove risposte errate e due nuovi errori di formato. Le nuove errate includono ogni passaggio allo stato errato. Originale ha un solo errore esplicito su Esteso. Il criterio di qualità richiede due correzioni, quindi su questi dati è irraggiungibile rispetto a Originale. Fissa il riferimento prima di misurare.

Lo storico include controlli e supplementi completi. Breve copre 67 versioni ed Esteso 43. Il trattino indica un gruppo incompleto o un denominatore nullo. Il **divario colmato** è il saldo di corrette diviso per le domande irrisolte del riferimento. Può essere negativo e resta indefinito con un riferimento perfetto. È una misura descrittiva locale.

## Cosa prendiamo da OpenWSP

[OpenWSP, sezioni 2.2–2.3](https://arxiv.org/html/2611.36676v1) distingue lettura dei pesi, modifica di un comportamento e miglioramento di una capacità. Varia l’accesso al modello, limita le chiamate e separa esercitazione e valutazione. In Qwentum ci poniamo tre domande.

1. Quali informazioni e risorse ha usato il metodo? Registra segnali, chiamate al modello e tempo di preparazione. Distingui la modifica statica dei pesi da una strategia di decodifica o ibrida.
2. Cosa cambia nel comportamento? Confronta ogni domanda con riferimento e controllo. Misura anche le corrette perse, gli errori di formato, le risposte incomplete e i costi.
3. Il vantaggio si trasferisce? Fissa la famiglia, verifica su domande inedite, ripeti e valuta ogni compito finale. Il [pilota locale su tre compiti](../../benchmark/bench-tonight-v2.json) valuta la fattibilità dei budget. Da solo non dimostra il trasferimento.

I compiti e i punteggi dello studio restano separati. Qwentum controlla i vincoli dei file. L’operatore verifica a parte accesso effettivo, numero di chiamate e provenienza delle misure.

## Misure esterne facoltative

Apri **Prepara → Avanzate** per la selezione salvata e lo scambio di file con altre implementazioni.

1. Salva **Nuova proposta** oppure scegli un metodo dal catalogo. Cerca per codice o nome, anche fra le ipotesi senza misure. Spunta le candidate. La selezione salvata conserva in questo browser ordine, riferimento e obiettivo. Puoi cercare anche le vecchie revisioni D insieme alle P-local. Le proposte locali mantengono il proprio riferimento e la revisione. Le proiezioni del Lab restano stime.
2. Scegli **Correggere errori**, **Ridurre tempo e token** o **Stessa sequenza, più veloce**. Scarica **Modello screening**. Prima delle misure native, fissa separatamente implementazione, controllo, ambiente e budget. Questa vista non invia dati e non avvia inferenze.
3. Completa il file `qwentum.gpqa.discovery.v1` con le misure locali private. Puoi importare prima Breve completo e lasciare Esteso vuoto. Per aggiungere Esteso importa il file combinato con la stessa selezione. Ogni importazione sostituisce la vista di sessione. Conserva il file originale in privato.

| Contratto | Campi e controlli |
| --- | --- |
| Identità | Conserva ordine delle candidate, revisione, origine, previsione, meccanismo, riferimento, descrizione del controllo e criterio di falsificazione. Completa i campi vuoti. Usa impronte distinte per le implementazioni, controlli equivalenti e un motore verificato. |
| Progettazione | In `access.signals` elenca uno o più segnali fra `weights`, `outputs`, `activations`, `routing`. Usa `static`, `decoder` o `hybrid` per `intervention`. Misura le chiamate con la stessa unità per tutti i metodi. Registra `0 ≤ usedForwards ≤ maxForwards` in progettazione. Le righe registrate richiedono accesso statico ai pesi. |
| Gruppi | Conserva ID, ordine e budget. Registra SHA-256 esadecimali minuscoli per protocollo, ambiente, implementazione e ricevute uniche per gruppo. Elenca in `plan.fit` gli ID di calibrazione ed escludi entrambi i gruppi dalla calibrazione. Lascia fuori prompt, soluzioni, tracce e codice eseguibile. |
| Terne | Ogni ID richiede riferimento, controllo e candidata. Inserisci `status` (correct, wrong, invalid, unfinished), `emitted`, `reasoning` e tempo attivo `ms`, incluse le verifiche durante la generazione. Per sequenze identiche servono SHA-256 `sequence` e `ended: true`. Registra il costo iniziale in `plan.setupMs`. Se il risparmio medio per richiesta è positivo, dividiamo il costo iniziale per quel risparmio e arrotondiamo per eccesso. |

Le [regole di screening](../../research/screen/evaluate.js) richiedono zero corrette perse. Per la qualità servono almeno due errori espliciti corretti. Per la velocità servono almeno il 10% di tempo e il 15% di token risparmiati. Per la sequenza identica serve almeno il 10% di tempo risparmiato. Contano anche distribuzione degli esiti, controllo, dipendenza da una singola domanda e costo iniziale. Anche un buon esito esplorativo richiede una replica indipendente.

## Conferma indipendente

Esporta **Bozza di conferma**. Per le candidate importate con entrambi i gruppi completi, la bozza include il digest del file e i campi riconosciuti dell’implementazione. L’impronta identifica i byte. Verifica le ricevute a parte. Completa l’impronta separata dello screening, la previsione, i compiti finali, il protocollo, l’ambiente, il limite di preparazione e gli ID inediti. Includi in `exposed` E1–E96 e ogni esempio già visto. Usa due gruppi disgiunti ed escludi la calibrazione. Controlla a monte alias e contenuti duplicati.

In **Conferma** apri l’intera [campagna v2](../../src/home/campaign.js) prima delle prove. Mantieni in un’unica famiglia fino a 300 ipotesi dichiarate, incluse le varianti esplorate. Conserva l’impronta del piano. Scarica il modello dei risultati e importa per ciascun gruppo misure e replica distinta. Per ogni ipotesi conta il test appaiato meno favorevole fra riferimento e controllo, sui due budget e sulle repliche. La correzione di Holm copre tutta la famiglia. Con 300 ipotesi, anche nel caso migliore servono almeno 13 confronti favorevoli senza perdite per il primo rifiuto dell’ipotesi nulla. È una soglia teorica. La potenza effettiva dipende dall’effetto atteso. Undici domande non bastano.

**Aggiungi al trasferimento** apre un piano separato solo per i metodi registrati. Discussione, selezione e revisione lasciano ferma la coda. Per i metodi **Solo GPQA** come H33.1 serve un verificatore adatto al compito finale. Valuta separatamente le risposte aperte.

Per la manutenzione, `node scripts/gpqa-screen.mjs` ricostruisce l’indice pubblico dai report completi dopo un aggiornamento autorizzato delle evidenze. `node --test src/home/gpqa.test.js` controlla indice e importazioni. Conserva intatta l’edizione citabile del catalogo.
