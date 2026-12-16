# Qwentum in italiano

[English](index.md) · **Italiano** · [README](../README.md)

**[Guida visiva](it/guida-visiva.md)** · [Ambiente locale](it/ambiente.md) · [Catalogo italiano](../public/docs/index.it.md)

Qwentum permette di verificare se una modifica ai pesi cambia una risposta e quanto costa. Per iniziare prova [H16.1](../public/docs/cards/method/H16.1.it.md). Nel confronto storico Compact passa da 5 a 7 corrette su 11. I due guadagni sono risposte prima incomplete. Nessuna risposta esplicitamente errata diventa corretta.

## Prima visita

Con Node.js 26 e npm esegui questi comandi in una copia pulita. Il laboratorio usa un estratto BF16 e i risultati inclusi.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

1. Apri [H16.1 sulla domanda E30](http://127.0.0.1:5173/#home/short/E30/H16.1/it). Confronta i 237 token di ragionamento con i 1.024 di Originale.
2. Prova la fase a 347° sulle colonne 233 e 466 nel [Laboratorio](http://127.0.0.1:5173/#lab/weights/it). Osserva la proiezione e quanti pesi cambiano dopo l’arrotondamento.
3. In [Decisioni](http://127.0.0.1:5173/#home/decisions/P118/it) esamina il pilota P118. Puoi salvare una [nuova proposta](http://127.0.0.1:5173/#home/propose/it) nel browser. La revisione e l’ammissione a una prova sono passaggi distinti.

## Il prossimo giro in Home

[Panoramica](http://127.0.0.1:5173/#home/live/it) mostra le tre fasi. Una copia pulita consente di esplorare il piano. Sul Mac configurato, le ricevute private abilitano la selezione delle versioni. **Programma** autorizza un singolo avvio GPQA dopo conferma. **Prenota** salva solo gli orari per il piano ufficiale da 128K.

**[Giorno zero](it/gruppi-gpqa.md#giorno-zero)** usa le stesse 15 versioni a 37 strati Metal su Breve ed Esteso. Il [censimento](../benchmark/gpqa-archive-v1.json) conserva la copertura precedente. Ogni avvio richiede un’autorizzazione separata.

[![Panoramica in inglese con gli orari delle prove simulati](assets/schedule-overview.png)](it/guida-visiva.md)

*Esempio sintetico in inglese. Gli orari simulano una programmazione privata. Nessuna prova reale è documentata nell’immagine.*

| Voglio… | Da dove parto |
| --- | --- |
| Verificare un piano | [Screening GPQA](http://127.0.0.1:5173/#home/ud-round/it) · [Benchmark ufficiali](http://127.0.0.1:5173/#home/official/it) |
| Cambiare la selezione, ripetere una prova o proporre un metodo | [Gruppi GPQA e piano 128K](it/gruppi-gpqa.md) · [Breve](http://127.0.0.1:5173/#home/ud-round-short/plan/it) · [Esteso](http://127.0.0.1:5173/#home/ud-round-long/plan/it) |
| Programmare, spostare o annullare un avvio | [Avvio GPQA e prenotazione degli ufficiali](it/gruppi-gpqa.md#programmare-un-giro) · [Gestisci in Home](http://127.0.0.1:5173/#home/live/it) |
| Decidere quali idee meritano un altro test | [Decisioni](it/decisioni.md) · [Contratto per gli agenti](../research/SCOUT.md) |
| Preparare una prova locale e interpretare la classifica | [Home e piani di confronto](it/benchmark.md) · [Contratti](../benchmark/CONTRACTS.md) |

## Laboratorio e ricerca

| Voglio… | Da dove parto |
| --- | --- |
| Cercare un esperimento o una proposta | [Schede in italiano](../public/docs/index.it.md) · [Guida al catalogo](it/ipotesi.md) · [Interfaccia](http://127.0.0.1:5173/#hypotheses/it) |
| Ricostruire un risultato | [Esempi su H37, R104 e P001](it/metodi.md) e [dati bilingui](../public/docs/catalog.json) |
| Capire cosa indicano token, tempi e recuperi | [Glossario](it/glossario.md) e [metodi](it/metodi.md) |
| Riprodurre il grafico di un’ipotesi | [Laboratorio](http://127.0.0.1:5173/#lab/it) · [Leggere un grafico e salvare una revisione](it/ipotesi.md#contratto-del-lab) |
| Passare da uno studio a una proposta | [Ricerca e fonti](http://127.0.0.1:5173/#hypotheses/research/it) · [Esempio](it/benchmark.md#da-uno-studio-a-una-proposta) |
| Vedere come un peso può anticipare una decisione | [Future-Weight Programming](it/pesi-futuri.md) · [Laboratorio interattivo](http://127.0.0.1:5173/#lab/future/P102/it) |
| Esaminare i rivali recuperati e i margini di cambio | [Distillare il rivale storico](it/rivale-storico.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P106/it) |
| Confrontare sicurezza, movimento e residuo | [Stabilità](it/stabilita.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P111/it) |
| Verificare cambio di fase e memoria dell’attenzione | [P112–P115](it/fase-memoria.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P115/it) |
| Capire quando un token cambia la risposta | [P116 · Protocollo e risultati](it/primo-passaggio.md) · [Laboratorio](http://127.0.0.1:5173/#lab/view/P116/it) |
| Scegliere come proseguire quando il testo si ripete | [P117 · Memoria per interferenza](it/memoria-interferenza.md) · [Lab](http://127.0.0.1:5173/#lab/future/P117/it) · [Analisi separata delle risposte forzate](it/estrazioni-ud.md) |
| Capire quando conviene concludere il ragionamento | [P118 · Convergenza semantica](it/convergenza.md) · [Prime decisioni, H2 e calibrazione](http://127.0.0.1:5173/#lab/future/P118/it) |
| Distinguere una correzione da un cambio di risposta | [Analisi sui dati di sviluppo e controlli](../research/screen/REPAIR-DIRECTION.md#italiano) · [Fonti](../research/screen/REPAIR-REFERENCES.md#italiano) |
| Capire quando conviene continuare a ragionare | [Geometria dei prefissi, chiusura e campionamento di P119](../research/screen/PREFIX-STUDIES.md#italiano) · [Sensibilità ai blocchi](../research/screen/FUTURE-MATH.md#italiano) |
| Confrontare il primo token diverso | [P119 · Prima divergenza](it/prima-divergenza.md) · [Replay interattivo](http://127.0.0.1:5173/#lab/view/P119/it) |
| Leggere i risultati nativi | [Sensibilità al campionamento, uscite P118 e sequenze P117](it/studio-nativo.md) |

## Confronti precedenti

In [Archivio](http://127.0.0.1:5173/#archivio/it) trovi i confronti precedenti, tra cui Ultima e Future. Il [vecchio piano serale](it/serata.md) documenta il pilota iniziale. Il suo stato si riferisce alla raccolta dei dati. Le 11 domande di Breve e le 20 di Esteso sono diverse. Per isolare l’effetto del budget servirebbero le stesse domande a entrambi i limiti.

| Voglio… | Da dove parto |
| --- | --- |
| Esaminare il confronto Future su GPQA | [P112 su H37 e H29, controlli e P106](it/future-gpqa.md) · [Archivio](http://127.0.0.1:5173/#home/ud-future/it) |
| Preparare un confronto senza avviare un modello | [Piani locali](http://127.0.0.1:5173/#home/plans/it) · [Scegliere le ipotesi](it/benchmark.md) |
| Preparare una bozza Compact | [Screening Compact](it/screening-gpqa.md) · [Nuova ipotesi](http://127.0.0.1:5173/#home/gpqa/create/it) · [Nuova variante](http://127.0.0.1:5173/#home/gpqa/new/it) |
| Stimare il costo di un budget maggiore | [Originale a 64K, 128K e 256K](it/benchmark.md#budget-di-originale) |
| Riprodurre la modifica a 347° | [Programmare i pesi di un modello](it/pesi.md) · [Risultati locali](http://127.0.0.1:5173/#archivio/local/it) |
| Capire cosa mostra l’interferenza | [Calcolo quantistico e simulazione classica](it/quantistica.md) |

## Strumenti e contributi

| Voglio… | Da dove parto |
| --- | --- |
| Esplorare il progetto senza installare il modello | [Ambiente locale](it/ambiente.md) |
| Proporre un esperimento o segnalare un problema | [Come contribuire](it/contribuire.md) |

## Riprodurre un confronto

Per un primo controllo locale apri [Originale · 12 domande](http://127.0.0.1:5173/#home/baseline/it). Segui la [procedura per Apple Silicon](it/benchmark.md#prima-prova-su-originale) per preparare il riferimento Unsloth. I risultati restano separati.

**Per confrontare le varianti Compact**, seleziona il [pilota con tre compiti](../benchmark/bench-tonight-v2.json) nel menu dei piani. Prova ad [aggiungere H29 alla bozza](http://127.0.0.1:5173/#home/compare/H29/it) e poi H31.4 dal registro. Con i compiti e i budget iniziali ottieni nove prove. Esporta il piano salvato in JSON e importalo in un altro profilo del browser per controllare impronta e ordine. Il [registro v3](../benchmark/bench-registry-v1.json) comprende Originale e dieci modifiche compatibili. La sola scheda di catalogo non abilita l’esecuzione di un metodo.

**Dopo una prova**, annota revisione del software, impronta del piano, protocollo di esecuzione, ID del compito, variante, budget e riferimento. Distingui il motivo dell’arresto dal punteggio. Un file salvato prima della scadenza può superare i test. Se la verifica non produce un voto valido, il dato rimane assente. Confronta soltanto compiti comuni nelle stesse condizioni. Una prova per benchmark serve a verificarne la fattibilità. Per confermare un miglioramento servono nuovi compiti.

**Per la revisione pubblica**, condividi il piano e una sintesi controllata. Escludi prompt, chiavi di risposta, tracce private, percorsi locali e cache. La [versione statica](it/ambiente.md) consente di consultare i risultati registrati e preparare un piano. Per ripetere l’inferenza servono l’ambiente originale, il modello locale e i materiali dei compiti. La licenza MIT riguarda codice e documentazione di Qwentum. L’[estratto dei pesi e i dati di terzi](../NOTICE.md) conservano le proprie condizioni.

Per confronto, [Harbor](https://docs.harborframework.com/jobs/error-classification) distingue la ripetizione di un tentativo, la valutazione e la validità del punteggio. [Inspect](https://inspect.aisi.org.uk/eval-logs.html) conserva i metadati originali insieme alle modifiche successive. [SWE-bench](https://www.swebench.com/SWE-bench/guides/evaluation/) documenta la valutazione di una patch in un contenitore. Sono esempi indipendenti. Il [protocollo locale](../benchmark/CONTRACTS.md) definisce il comportamento di Qwentum.

## Da dove arrivano i dati

Il laboratorio nel browser usa un piccolo estratto BF16. Per i benchmark il modello e le domande rimangono sulla macchina dell’operatore. Home legge i resoconti privati. Una revisione separata seleziona i dati da pubblicare. Il catalogo riunisce una copia datata di quei risultati con gli studi e le proposte. Per citare un dato controlla sempre la data dell’edizione e la revisione Git.

I documenti tecnici originali restano consultabili in inglese. Trovi le [trasformazioni sui pesi](../WEIGHT-SPACE-PROGRAMMING.md), la [simulazione classica](../QUANTUM-COMPUTING.md), il [protocollo GPQA](../benchmark/ULTIMA.md), la [selezione delle ipotesi](../benchmark/HYPOTHESIS-PIPELINE.md) e la [preparazione dei test su altri compiti](../benchmark/TRANSFER.md). Le prove precedenti sono nell’[Archivio](http://127.0.0.1:5173/#archivio/it).
