# Ipotesi · guida per persone e agenti

[English](../HYPOTHESES.md) · [Indice italiano](../it.md) · [Come interpretare i dati](metodi.md) · [Catalogo web](http://127.0.0.1:5173/#hypotheses/it)

**H37 corregge risposte sbagliate o riesce a terminare più spesso?** Leggi la [scheda H37](../../public/docs/cards/method/H37.it.md) o apri [H37 nell’app locale](http://127.0.0.1:5173/#hypotheses/H37/it), seleziona Esteso e cambia il riferimento da Originale a H31. Confronta le correzioni, i recuperi e le risposte corrette perse. La stessa variante può risolvere problemi diversi a seconda del riferimento scelto.

**Guarda un confronto.** [Il prezzo di un punto](http://127.0.0.1:5173/#hypotheses/video-one-point/it) segue H37 e H16.3 fino a E33. La [guida ai video](video.md) raccoglie gli episodi, i limiti e il metodo per prepararne altri.

## Dalla scheda alla prova

In questa revisione il [catalogo pubblico](../../public/docs/catalog.json) raccoglie **304 schede bilingui** fra 77 metodi e controlli, 108 studi e 119 proposte. I punteggi GPQA provengono dalla fotografia di Compact del 13 dicembre 2026 alle 21:41 UTC. Le descrizioni delle proposte possono includere ricerche successive. Prima di citare un numero, verifica da quale fonte arriva.

| Domanda | Dove guardare |
| --- | --- |
| Qual era l’idea? | Apri [P119.v1](../../public/docs/cards/proposal/P119.it.md) per leggere proposta, controllo e valutazione iniziale. Lo stato `offline` descrive il replay. |
| Cosa possiamo provare? | [Decisioni](decisioni.md) confronta la revisione esatta con i [contratti registrati](../../src/home/stagePlan.js). [P119](http://127.0.0.1:5173/#home/decisions/P119/it) mantiene il codice della proposta su GPQA. [P112](http://127.0.0.1:5173/#home/decisions/P112/it) introduce H39 e H39.1, ciascuna con la variante di partenza e un controllo che impedisce la seconda chiusura. |
| Quali prove sono state eseguite? | Consulta gli [esiti del 17 dicembre](calibrazione.md) e i [totali per versione](../results/2026-12-17.json). Sul Mac dell’operatore apri [Breve](http://127.0.0.1:5173/#home/ud-round-short/plan/it) o [Esteso](http://127.0.0.1:5173/#home/ud-round-long/plan/it). Verifica il giro salvato, il modello e i partecipanti in **Piano**, poi le righe valutate in **Domande e ragionamento**. L’orario programmato indica l’intenzione di avviare il giro. Senza ricevuta l’esito resta sconosciuto. |

Segui la [guida ai gruppi GPQA](gruppi-gpqa.md) per preparare un altro giro. Solo l’operatore può autorizzare l’avvio. Le [candidature ai benchmark ufficiali](http://127.0.0.1:5173/#home/official/plan/it) richiedono una valutazione separata. La versione pubblica mostra il percorso senza accedere ai risultati privati.

## Contratto del Lab

Scegli **Apri nel Lab** da qualsiasi ipotesi. Cerca per codice, titolo o formula e filtra per vista. **Scheda ipotesi** torna alla fonte. Il laboratorio legge i file pubblici e le proposte locali. Non carica il modello e non scrive nella coda.

| Vista | Cosa puoi riprodurre |
| --- | --- |
| [H37 su E30](http://127.0.0.1:5173/#lab/view/H37/short/Original/reasoning/E30/it) | La barra viola mostra Original, la verde H37. Da incompleta la risposta diventa corretta con 237 token di ragionamento invece di 1.024. Conta come recupero. Una correzione parte da una risposta esplicitamente errata. |
| [R104](http://127.0.0.1:5173/#lab/view/R104/it) | Esamina i turni in archivio, la decisione e il test proposto. Il selettore degli studi conta le prove archiviate, che possono riutilizzare dati. |
| [P001](http://127.0.0.1:5173/#lab/view/P001/it) e [P086](http://127.0.0.1:5173/#lab/view/P086/it) | Varia il costo di verifica per ricalcolare un limite teorico oppure escludi una traccia per controllare la copertura. Nessuna delle due viste misura un’accelerazione reale. |
| [P115](http://127.0.0.1:5173/#lab/view/P115/it) | Esplora i dati di sviluppo. **Ripristina** recupera i parametri iniziali. **Vista ampia** apre lo stesso esperimento con i valori iniziali. |
| [P116](http://127.0.0.1:5173/#lab/view/P116/it) | Confronta movimento, margine e suscettibilità prima di CLOSE su 13 repliche esatte e 6 nuove chiusure forzate. Il [punteggio di sviluppo](primo-passaggio.md) è calcolato offline sulle misure native. |
| [P117](http://127.0.0.1:5173/#lab/view/P117/it) | Alterna recenza e concordanza dei segni dello stato. Confronta il [replay su sei tracce](memoria-interferenza.md) con la [prova nativa](studio-nativo.md). Entrambe le sequenze speculative divergono da quella seriale all’indice 43. |
| [P118](http://127.0.0.1:5173/#lab/view/P118/it) | Confronta le prime uscite con e senza moto ortogonale. Lo [studio nativo](studio-nativo.md) ha misurato 18 risposte naturali e 72 rami forzati su sei domande. Rimuovere il termine ha lasciato invariate tutte le 18 decisioni. |
| [P119](http://127.0.0.1:5173/#lab/view/P119/it) | Segui il primo token diverso tra H16.3 e Originale. Il [replay retrospettivo](prima-divergenza.md) riutilizza le continuazioni registrate. Il risparmio di token esclude il costo della scelta del percorso. |
| Schema del test | Segui il meccanismo, i controlli e i criteri di decisione. La vista segnala quali dati mancano. |

**Ricalcola** rilegge le due fonti GPQA. Il lettore verifica dimensione del gruppo, limite di token, ordine delle domande e impronte delle due serie. Una riga mancante o diversa blocca il confronto. Il selettore dei tempi richiede zero pause e piena attività documentata per tutte le righe delle due varianti. I gruppi storici hanno limiti di 1.024 o 4.096 token per risposta. I risultati sono descrittivi. L’[indice dei supplementi](../../src/lab/supplements.json) aggiunge solo gruppi completi assenti dall’edizione. Controlla l’indice proposto con `node scripts/lab-supplements.mjs` e la corrispondenza con le fonti con `node --test src/lab/lab.test.js`. Conserva gli originali.

### Nuove ipotesi

Apri [Home → Nuova proposta](http://127.0.0.1:5173/#home/propose/it), scegli **Nuova ipotesi** e completa **Riproduci nel Lab**. Questo modulo usa la versione 2 e richiede una [vista dichiarativa](../../src/lab/contract.js). Usa `{"version":1,"view":"protocol"}` per uno schema senza stime. Per uno scenario, questo esempio va nel campo `lab` della proposta.

```json
{"version":1,"view":"coverage","metric":"emitted","baseline":1000,"prediction":850,"threshold":900}
```

Con quota modificata `x` fra 0 e 1, la media simulata è `(1 − x) × baseline + x × prediction`. Al 50% l’esempio dà 925, sopra il limite di 900 token. Si assume un effetto uniforme. Le medie per domanda di `reasoning`, `emitted` e `ms` hanno una soglia massima. Per la percentuale di corrette (`accuracy`, 0–100%) la soglia è minima. Lo scenario non verifica correttezza o velocità. Le stime sono numeriche. Per cambiarle crea una nuova revisione.

L’[editor di formule GPQA](screening-gpqa.md) salva una revisione Compact di versione 3 con direzione, norma, obiettivo e schema del test. Entrambi gli editor salvano le bozze in locale. Per accedere a un giro di gruppo su Unsloth servono un’implementazione compatibile, controlli e revisione.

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

Confronta le stesse domande e controlla che il saldo `corrections + recovered − lost` coincida con la differenza tra le risposte corrette delle due versioni.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
const catalog = JSON.parse(readFileSync('public/docs/catalog.json', 'utf8'))
if (catalog.version !== 1) throw Error('Unsupported catalog version')
const byID = new Map(catalog.records.map(r => [r.id, r]))
const lane = 'long'
const id = 'H37'
const ref = 'H31'
const sample = byID.get(id)?.panels?.[lane]
const baseline = byID.get(ref)?.panels?.[lane]
const delta = sample?.paired?.[ref]
if (!sample?.digest || !baseline?.digest || !delta ||
    sample.n !== catalog.panels[lane].n || baseline.n !== sample.n)
  throw Error('A complete paired comparison is unavailable')
const net = delta.corrections + delta.recovered - delta.lost
if (net !== sample.correct - baseline.correct) throw Error('Pairing mismatch')
console.log({ capturedAt: catalog.capturedAt, id, ref, lane, n: sample.n, net, ...delta })
JS
```

Per **H37 rispetto a H31 su Esteso** aspettati due correzioni, zero recuperi, zero perdite e una nuova risposta errata. Il saldo è di due risposte corrette in più su 20 domande. Per riprodurre il README imposta `lane` a `short`, `id` a `H16.1` e `ref` a `Original`. Lo stesso guadagno deriva interamente da recuperi.

### Contratto dei dati

Usa lo [schema](../../public/docs/schema.json) per la versione `1`. Leggi `capturedAt` per la data UTC della fotografia GPQA. Descrizioni e revisioni di ricerca possono cambiare indipendentemente da questa data.

- Ogni voce ha `id`, `group`, `kind`, `status`, `title`, `topic`, `summary`, una formula eventuale in `rule` e un riferimento nel repository in `source`. Per l’italiano usa `title.it` e `summary.it`. Il percorso `markdown` parte da `public/docs/` e identifica il file inglese. La traduzione italiana termina in `.it.md`.
- Per i **metodi** leggi `panels.short` e `panels.long`. Un gruppo assente è fuori dal confronto. Se manca `digest` i risultati sono incompleti. `measured` indica almeno un gruppo completo. `scheduled`, `offline`, `conditional` e `blocked` non attribuiscono un punteggio. Il campo `series` separa i supplementi temporali.
- Per gli **studi** distingui l’esito `status` dalla decisione `review.action`. `runs` conta i blocchi di codice conservati. `digest` identifica il file di evidenza, se disponibile. Una decisione favorevole non autorizza alcuna esecuzione.
- Per le **proposte** leggi `test`, `prerequisite`, `inspiration` e `screen`. `bounded` indica che il limite ottimistico resta sotto la soglia alle condizioni provate. `region` riguarda la copertura, `blocked` un prerequisito mancante, `open` una questione aperta. Un limite nullo indica che la stima non è disponibile.
- Le **revisioni di sviluppo** con `screen.category` uguale a `future` riportano revisione, origini, previsione, controllo, evidenza, decisione e condizione per una nuova prova. La valutazione resta offline.

## Aggiornare e citare

`node scripts/docs.mjs check` controlla la coerenza dei file generati. `node scripts/docs.mjs verify` ricontrolla i risultati completi sui report. `node --test scripts/docs.test.mjs` controlla collegamenti, identificatori e casi limite. `node scripts/docs.mjs build` rigenera le schede dopo una modifica alle fonti. `node scripts/docs.mjs capture` sostituisce la fotografia e va riservato a una nuova edizione. Conserva le revisioni precedenti.

Cita il [software](../../CITATION.cff), la revisione del repository, il codice, la data della fotografia, il gruppo, il limite, il riferimento e il numero di domande. Attribuisci separatamente [modello e dataset](../../NOTICE.md). Segui le [istruzioni per agenti](../../AGENTS.md). Tratta il codice archiviato come materiale da leggere.
