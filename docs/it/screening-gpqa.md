# Quale ipotesi vale la pena misurare?

[English](../gpqa-screening.md) · [Apri Screening GPQA](http://127.0.0.1:5173/#home/gpqa/it) · [Prepara una prova](benchmark.md)

## Avviare un confronto locale dalla Home

1. Apri [Nuova variante](http://127.0.0.1:5173/#home/gpqa/new/it). Per esempio, scegli H37 al 75% rispetto a Originale. Per ripetere un metodo registrato al 100%, aprilo in **Confronta** e scegli **Prova su GPQA**. Per più metodi spunta le righe e apri **Prepara**.
2. Per dare un nome all’idea, salva un’ipotesi in [Nuova proposta](http://127.0.0.1:5173/#home/propose/it), scegli **Prepara test GPQA** e indica una direzione. Il piano conserva l’impronta della revisione e il riferimento dichiarato. Usa questa strada solo se la formula sotto realizza la modifica proposta. Un nuovo decoder, una nuova direzione dei pesi o un verificatore come H33.1 richiedono un’implementazione dedicata.
3. Scegli obiettivo e punto di arresto. **Breve → Esteso** usa tutte le 31 domande. **Solo Breve** si ferma dopo 11. I controlli comuni girano una volta per gruppo. Nell’esempio servono 33 generazioni su Breve e 60 su Esteso per Originale, H37 e Mix-H37-75. Ogni esecuzione genera nuove risposte senza copiare esiti dall’archivio.
4. **Verifica piano** controlla dati e risorse locali senza avviare il modello. Rivedi conteggi e pesi. **Conferma e avvia** autorizza solo quel piano fino al punto di arresto scelto. Se il piano cambia o la verifica scade, ripeti il controllo. Ricaricando la stessa scheda ritrovi le modifiche alla bozza. L’autorizzazione scade.
5. [Live](http://127.0.0.1:5173/#home/gpqa/runs/it) si aggiorna ogni cinque secondi. Seleziona una domanda per consultare traccia locale, tempo attivo e token. **Pausa** richiede lo stop al controllo successivo. Per continuare scegli la stessa esecuzione in Live, verificala e premi **Conferma e riprendi**. Si riparte dalla prima risposta senza valutazione. Partire da Prepara crea una prova distinta.

### Cosa cambia nel modello

Il motore locale accetta fino a 12 candidate tra le dieci modifiche statiche registrate e le loro varianti a intensità ridotta. Per queste ultime decodifica la riga originale di chiusura C e la riga registrata D, poi codifica una volta `Q8(C + s/100 × (D − C))` con s intero da 1 a 99. Il controllo usa D al 100%. Il riferimento del confronto può differire da C. Due righe identiche dopo la quantizzazione bloccano l’avvio. Il motore applica ogni riga a una copia privata. Il testo della proposta resta descrittivo.

Servono il servizio di sviluppo (`npm run dev`), l’ambiente macOS/APFS predisposto, Qwen4 Compact, le versioni previste di Strata e del tokenizer, GPQA in inglese e il registro privato Q8. La versione pubblica permette di vedere il piano. Il [motore](../../benchmark/home_gpqa.py) condivide il blocco dei benchmark, usa un solo processo di inferenza con attività obiettivo del 50% e richiede alimentazione, almeno il 70% di carica all’avvio e 12 GiB liberi. Si ferma se manca la corrente, la carica scende al 10% o meno, la pressione sulla memoria diventa critica o lo spazio non basta. Piani, risultati e tracce in `.bench-cache` restano privati.

Live confronta solo le domande valutate per candidata, riferimento e controllo. Le percentuali positive sui costi indicano risparmio. Il tempo attivo comprende elaborazione del prompt e lettura dei punteggi per token. Il tempo totale comprende le pause. Gli esiti restano esplorativi anche dopo entrambi i gruppi. Conferma indipendente e trasferimento richiedono decisioni separate.

## Leggere un confronto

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
