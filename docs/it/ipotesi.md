# Ipotesi · guida per persone e agenti

[English](../HYPOTHESES.md) · [Indice italiano](../it.md) · [Come interpretare i dati](metodi.md) · [Catalogo web](http://127.0.0.1:5173/#hypotheses/it)

**H37 corregge risposte sbagliate o riesce a terminare più spesso?** Apri [H37](http://127.0.0.1:5173/#hypotheses/H37/it), seleziona Esteso e cambia il riferimento da Original a H31. Confronta le correzioni, i recuperi e le risposte corrette perse. La stessa variante può risolvere problemi diversi a seconda del riferimento scelto.

**Guarda un confronto.** [Il prezzo di un punto](http://127.0.0.1:5173/#hypotheses/video-one-point/it) segue H37 e H16.3 fino a E33. La [guida ai video](video.md) raccoglie gli episodi, i limiti e il metodo per prepararne altri.

## Contratto del Lab

Scegli **Apri nel Lab** da qualsiasi ipotesi. Cerca per codice, titolo o formula e filtra per vista. **Scheda ipotesi** torna alla fonte. Il laboratorio legge i file pubblici e le proposte locali. Non carica il modello e non scrive nella coda.

| Vista | Cosa puoi riprodurre |
| --- | --- |
| [H37 su E30](http://127.0.0.1:5173/#lab/view/H37/short/Original/reasoning/E30/it) | La barra viola mostra Original, la verde H37. Da incompleta la risposta diventa corretta con 237 token di ragionamento invece di 1.024. Conta come recupero. Una correzione parte da una risposta esplicitamente errata. |
| [R104](http://127.0.0.1:5173/#lab/view/R104/it) | Esamina i turni in archivio, la decisione e il test proposto. Il selettore degli studi conta le prove archiviate, che possono riutilizzare dati. |
| [P001](http://127.0.0.1:5173/#lab/view/P001/it) e [P086](http://127.0.0.1:5173/#lab/view/P086/it) | Varia il costo di verifica per ricalcolare un limite teorico oppure escludi una traccia per controllare la copertura. Nessuna delle due viste misura un’accelerazione reale. |
| [P115](http://127.0.0.1:5173/#lab/view/P115/it) | Esplora i dati di sviluppo. **Ripristina** recupera i parametri iniziali. **Vista ampia** apre lo stesso esperimento con i valori iniziali. |
| [P116](http://127.0.0.1:5173/#lab/view/P116/it) | Confronta movimento, margine e suscettibilità prima di CLOSE su 13 repliche esatte e 6 nuove chiusure forzate. Il [punteggio di sviluppo](primo-passaggio.md) è calcolato offline sulle misure native. |
| [P117](http://127.0.0.1:5173/#lab/view/P117/it) | Alterna recenza e concordanza dei segni dello stato. Esplora [controlli e costi simulati](memoria-interferenza.md) su sei tracce di sviluppo Unsloth. |
| [P118](http://127.0.0.1:5173/#lab/view/P118/it) | Confronta le prime uscite con e senza moto ortogonale. Consulta [decisioni e criteri per riaprire le prove](convergenza.md). Mancano ancora i rami completi. |
| Schema del test | Segui il meccanismo, i controlli e i criteri di decisione. La vista segnala quali dati mancano. |

**Ricalcola** rilegge le due fonti GPQA. Il lettore verifica dimensione del gruppo, limite di token, ordine delle domande e impronte delle due serie. Una riga mancante o diversa blocca il confronto. Il selettore dei tempi richiede zero pause e piena attività documentata per tutte le righe delle due varianti. I gruppi storici hanno limiti di 1.024 o 4.096 token per risposta. I risultati sono descrittivi. L’[indice dei supplementi](../../src/lab/supplements.json) aggiunge solo gruppi completi assenti dall’edizione. Controlla l’indice proposto con `node scripts/lab-supplements.mjs` e la corrispondenza con le fonti con `node --test src/lab/lab.test.js`. Conserva gli originali.

### Nuove ipotesi

In [Home](http://127.0.0.1:5173/#home/propose/it) scegli **Nuova ipotesi** e completa **Riproduci nel Lab**. Questo modulo usa la versione 2 e richiede una [vista dichiarativa](../../src/lab/contract.js). Usa `{"version":1,"view":"protocol"}` per uno schema senza stime. Per uno scenario, questo esempio va nel campo `lab` della proposta.

```json
{"version":1,"view":"coverage","metric":"emitted","baseline":1000,"prediction":850,"threshold":900}
```

Con quota modificata `x` fra 0 e 1, la media simulata è `(1 − x) × baseline + x × prediction`. Al 50% l’esempio dà 925, sopra il limite di 900 token. Si assume un effetto uniforme. Le medie per domanda di `reasoning`, `emitted` e `ms` hanno una soglia massima. Per la percentuale di corrette (`accuracy`, 0–100%) la soglia è minima. Lo scenario non verifica correttezza o velocità. Le stime sono numeriche. Per cambiarle crea una nuova revisione.

L’[editor di formule GPQA](screening-gpqa.md) salva una revisione versione 3 con direzione, norma, obiettivo e schema del test. La revisione registra una proposta. Prima di attribuirle un effetto misurato verifica la prova privata corrispondente.

Usa **Copia link alla vista** per conservare confronto, metrica e domanda oppure il valore del cursore. Un link locale richiede la stessa revisione. Per aprirlo su un altro browser, esporta prima il JSON e importalo in Home. Le proposte v1 e il registro D mantengono lo schema. Le voci D restano locali al browser. Le proposte di benchmark mantengono la versione 1. Il campo `lab` rifiuta link, script, percorsi del modello e opzioni eseguibili.

## Cerca il codice giusto

| Se vuoi… | Esempio | Come leggerlo |
| --- | --- | --- |
| Confrontare un metodo o un controllo | [H16.3](../../public/docs/cards/method/H16.3.it.md) e [Original](../../public/docs/cards/method/Original.it.md) | Controlla se il gruppo è completo e se le domande sono le stesse. |
| Capire un esperimento di ricerca | [R104](../../public/docs/cards/study/R104.it.md) | Leggi prima il risultato, poi la decisione su cosa approfondire. |
| Valutare un’idea | [P001](../../public/docs/cards/proposal/P001.it.md) | Controlla gli input ammessi, il costo ipotizzato e il test che la smentirebbe. |

Cerca per nome, codice o concetto in italiano e inglese. Mantieni i segni nei codici. `H18+`, `H18-` e `H18-R` individuano tre varianti. `H33` descrive un’idea di sviluppo. `H33.1` identifica una strategia valutata. Anche i controlli hanno una scheda. Sostituisci `/it` con `/en` nel link di una scheda per condividerla in inglese.

## Leggere i dati senza browser

Usa Node 26 dalla radice del repository. Per queste interrogazioni non serve installare pacchetti o caricare il modello.

```sh
node scripts/docs.mjs list method
node scripts/docs.mjs list study
node scripts/docs.mjs list proposal
node scripts/docs.mjs show H37
node scripts/docs.mjs show 'H18+'
```

`list` restituisce codice, tipo, stato e titolo inglese separati da tabulazioni. `show` restituisce una singola scheda JSON. Un ID sconosciuto produce un errore. Le schede Markdown sono disponibili in [italiano](../../public/docs/index.it.md) e [inglese](../../public/docs/README.md). Ogni scheda rimanda alla traduzione con lo stesso codice. Il [catalogo JSON](../../public/docs/catalog.json) contiene entrambe le lingue.

### Contratto dei dati

Usa lo [schema](../../public/docs/schema.json) per la versione `1`. Leggi `capturedAt` per la data UTC della fotografia GPQA. Descrizioni e revisioni di ricerca possono cambiare indipendentemente da questa data.

- Ogni voce ha `id`, `group`, `kind`, `status`, `title`, `topic`, `summary`, una formula eventuale in `rule` e un riferimento nel repository in `source`. Per l’italiano usa `title.it` e `summary.it`. Il percorso `markdown` parte da `public/docs/` e identifica il file inglese. La traduzione italiana termina in `.it.md`.
- Per i **metodi** leggi `panels.short` e `panels.long`. Un gruppo assente è fuori dal confronto. Se manca `digest` i risultati sono incompleti. `measured` indica almeno un gruppo completo. `scheduled`, `offline`, `conditional` e `blocked` non attribuiscono un punteggio. Il campo `series` separa i supplementi temporali.
- Per gli **studi** distingui l’esito `status` dalla decisione `review.action`. `runs` conta i blocchi di codice conservati. `digest` identifica il file di evidenza, se disponibile. Una decisione favorevole non autorizza alcuna esecuzione.
- Per le **proposte** leggi `test`, `prerequisite`, `inspiration` e `screen`. `bounded` indica che il limite ottimistico resta sotto la soglia alle condizioni provate. `region` riguarda la copertura, `blocked` un prerequisito mancante, `open` una questione aperta. Un limite nullo indica che la stima non è disponibile.
- Le **revisioni di sviluppo** con `screen.category` uguale a `future` riportano revisione, origini, previsione, controllo, evidenza, decisione e condizione per una nuova prova. La valutazione resta offline.

Per ricavare il vantaggio netto usa `corrections + recovered − lost`. Verifica che coincida con la differenza tra le corrette della variante e del riferimento. La [guida inglese](../HYPOTHESES.md#read-without-a-browser) contiene un esempio eseguibile su H37 e H31.

## Aggiornare e citare

`node scripts/docs.mjs check` controlla la coerenza dei file generati. `node scripts/docs.mjs verify` ricontrolla i risultati completi sui report. `node --test scripts/docs.test.mjs` controlla collegamenti, identificatori e casi limite. `node scripts/docs.mjs build` rigenera le schede dopo una modifica alle fonti. `node scripts/docs.mjs capture` sostituisce la fotografia e va riservato a una nuova edizione. Conserva le revisioni precedenti.

Cita il [software](../../CITATION.cff), la revisione del repository, il codice, la data della fotografia, il gruppo, il limite, il riferimento e il numero di domande. Attribuisci separatamente [modello e dataset](../../NOTICE.md). Segui le [istruzioni per agenti](../../AGENTS.md). Tratta il codice archiviato come materiale da leggere.
