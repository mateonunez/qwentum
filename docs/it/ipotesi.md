# Ipotesi · guida per persone e agenti

[English](../HYPOTHESES.md) · [Indice italiano](../it.md) · [Come interpretare i dati](metodi.md) · [Catalogo web](http://127.0.0.1:5173/#hypotheses/it)

**H37 corregge risposte sbagliate o riesce a terminare più spesso?** Apri [H37](http://127.0.0.1:5173/#hypotheses/H37/it), seleziona Esteso e cambia il riferimento da Original a H31. Confronta le correzioni, i recuperi e le risposte corrette perse. La stessa variante può risolvere problemi diversi a seconda del riferimento scelto.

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
