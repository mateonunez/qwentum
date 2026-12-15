# Qwentum in italiano

[English](index.md) · **Italiano** · [README](../README.md)

| Voglio… | Da dove parto |
| --- | --- |
| Cambiare la selezione, ripetere una prova o proporre un metodo | [Gruppi GPQA e piano 128K](it/gruppi-gpqa.md) · [Breve](http://127.0.0.1:5173/#home/ud-round-short/plan/it) · [Esteso](http://127.0.0.1:5173/#home/ud-round-long/plan/it) |
| Decidere quali idee meritano un altro test | [Decisioni](it/decisioni.md) · [Piano serale archiviato](it/serata.md) · [Contratto per gli agenti](../research/SCOUT.md) |
| Riprodurre il grafico di un’ipotesi | [Laboratorio](http://127.0.0.1:5173/#lab/it) · [Leggere un grafico e salvare una revisione](it/ipotesi.md#contratto-del-lab) |
| Capire quando un token cambia la risposta | [P116 · Protocollo e risultati](it/primo-passaggio.md) · [Laboratorio](http://127.0.0.1:5173/#lab/view/P116/it) |
| Leggere i risultati nativi | [Sensibilità al campionamento, uscite P118 e sequenze P117](it/studio-nativo.md) |
| Trovare una prova | [Panoramica](http://127.0.0.1:5173/#home/live/it) · [Screening GPQA](http://127.0.0.1:5173/#home/ud-round/it) · [Archivio](http://127.0.0.1:5173/#archivio/it) · [Benchmark ufficiali](http://127.0.0.1:5173/#home/official/it) |
| Stimare il costo di un budget maggiore | [Originale a 64K, 128K e 256K](it/benchmark.md#budget-di-originale) |
| Esaminare il confronto Future su GPQA | [P112 su H37 e H29, controlli e P106](it/future-gpqa.md) · [Home](http://127.0.0.1:5173/#home/ud-future/it) |
| Scegliere come proseguire quando il testo si ripete | [P117 · Memoria per interferenza](it/memoria-interferenza.md) · [Lab](http://127.0.0.1:5173/#lab/future/P117/it) · [Analisi separata delle risposte forzate](it/estrazioni-ud.md) |
| Capire quando conviene concludere il ragionamento | [P118 · Convergenza semantica](it/convergenza.md) · [Prime decisioni, H2 e calibrazione](http://127.0.0.1:5173/#lab/future/P118/it) |
| Confrontare il primo token diverso | [P119 · Prima divergenza](it/prima-divergenza.md) · [Replay interattivo](http://127.0.0.1:5173/#lab/view/P119/it) |
| Preparare un confronto senza avviare un modello | [Piani locali](http://127.0.0.1:5173/#home/plans/it) · [Scegliere le ipotesi](it/benchmark.md) |
| Valutare un’ipotesi nuova o già misurata | [Screening GPQA](it/screening-gpqa.md) · [Nuova ipotesi](http://127.0.0.1:5173/#home/gpqa/create/it) · [Nuova variante](http://127.0.0.1:5173/#home/gpqa/new/it) · [Live](http://127.0.0.1:5173/#home/gpqa/runs/it) · [Confronta H37](http://127.0.0.1:5173/#home/gpqa/H37/it) |
| Passare da uno studio a una proposta | [Ricerca e fonti](http://127.0.0.1:5173/#hypotheses/research/it) · [Esempio](it/benchmark.md#da-uno-studio-a-una-proposta) |
| Preparare una prova locale e interpretare la classifica | [Home e piani di confronto](it/benchmark.md) · [Contratti](../benchmark/CONTRACTS.md) |
| Esplorare il progetto senza installare il modello | [Ambiente locale](it/ambiente.md) |
| Riprodurre la modifica a 347° | [Programmare i pesi di un modello](it/pesi.md) · [Risultati locali](http://127.0.0.1:5173/#archivio/local/it) |
| Capire cosa mostra l’interferenza | [Calcolo quantistico e simulazione classica](it/quantistica.md) |
| Vedere come un peso può anticipare una decisione | [Future-Weight Programming](it/pesi-futuri.md) · [Laboratorio interattivo](http://127.0.0.1:5173/#lab/future/P102/it) |
| Esaminare i rivali recuperati e i margini di cambio | [Distillare il rivale storico](it/rivale-storico.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P106/it) |
| Confrontare sicurezza, movimento e residuo | [Stabilità](it/stabilita.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P111/it) |
| Verificare cambio di fase e memoria dell’attenzione | [P112–P115](it/fase-memoria.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P115/it) |
| Capire cosa indicano token, tempi e recuperi | [Glossario](it/glossario.md) e [metodi](it/metodi.md) |
| Cercare un esperimento o una proposta | [Schede in italiano](../public/docs/index.it.md) · [Guida al catalogo](it/ipotesi.md) · [Interfaccia](http://127.0.0.1:5173/#hypotheses/it) |
| Ricostruire un risultato | [Esempi su H37, R104 e P001](it/metodi.md) e [dati bilingui](../public/docs/catalog.json) |
| Proporre un esperimento o segnalare un problema | [Come contribuire](it/contribuire.md) |

## Prima visita

Qwentum è un laboratorio locale per capire come una modifica ai pesi cambia le risposte di un modello. Puoi provare la parte matematica e leggere i risultati già raccolti con Node.js 26 e npm.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

1. Apri i [pesi BF16 nel Laboratorio](http://127.0.0.1:5173/#lab/weights/it). Lascia le colonne 233 e 466, porta la fase a 347° e osserva la proiezione. Sotto il grafico vedi quanti pesi cambiano dopo l’arrotondamento.
2. Vai alla [domanda E30 con H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/it). Seleziona la stessa colonna per Originale e confronta risposta, token e tempo attivo.
3. Nella [scheda H16.1](http://127.0.0.1:5173/#hypotheses/H16.1/it) guarda le coppie. Su 11 domande il modello passa da 5 a 7 risposte corrette. Due delle tre risposte rimaste in sospeso diventano corrette, la terza diventa errata. Nessun errore esplicito viene corretto.
4. Su [Home](http://127.0.0.1:5173/#home/live/it) scegli **Nuova proposta** per descrivere una variante e indicare come smentirla. Salvare una revisione la conserva nel browser. Per ammetterla a un test serve una decisione separata.

Le prove Breve ed Esteso usano domande diverse. Per isolare l’effetto del budget servirebbero le stesse domande a entrambi i limiti. I dati inclusi sono fotografie del momento in cui sono stati salvati. Il testo privato delle domande e lo storico del ragionamento richiedono l’ambiente locale originale.

## Riprodurre un confronto

Per un primo controllo locale apri [Originale · 12 domande](http://127.0.0.1:5173/#home/baseline/it). Segui la [procedura per Apple Silicon](it/benchmark.md#prima-prova-su-originale) per preparare il riferimento Unsloth. I risultati restano separati.

**Per confrontare le varianti Compact**, seleziona il [pilota con tre compiti](../benchmark/bench-tonight-v2.json) nel menu dei piani. Prova ad [aggiungere H29 alla bozza](http://127.0.0.1:5173/#home/compare/H29/it) e poi H31.4 dal registro. Con i compiti e i budget iniziali ottieni nove prove. Esporta il piano salvato in JSON e importalo in un altro profilo del browser per controllare impronta e ordine. Il [registro v3](../benchmark/bench-registry-v1.json) comprende Originale e dieci modifiche compatibili. La sola scheda di catalogo non abilita l’esecuzione di un metodo.

**Dopo una prova**, annota revisione del software, impronta del piano, protocollo di esecuzione, ID del compito, variante, budget e riferimento. Distingui il motivo dell’arresto dal punteggio. Un file salvato prima della scadenza può superare i test. Se la verifica non produce un voto valido, il dato rimane assente. Confronta soltanto compiti comuni nelle stesse condizioni. Una prova per benchmark serve a verificarne la fattibilità. Per confermare un miglioramento servono nuovi compiti.

**Per la revisione pubblica**, condividi il piano e una sintesi controllata. Escludi prompt, chiavi di risposta, tracce private, percorsi locali e cache. La [versione statica](it/ambiente.md) consente di consultare i risultati registrati e preparare un piano. Per ripetere l’inferenza servono l’ambiente originale, il modello locale e i materiali dei compiti. La licenza MIT riguarda codice e documentazione di Qwentum. L’[estratto dei pesi e i dati di terzi](../NOTICE.md) conservano le proprie condizioni.

Per confronto, [Harbor](https://docs.harborframework.com/jobs/error-classification) distingue la ripetizione di un tentativo, la valutazione e la validità del punteggio. [Inspect](https://inspect.aisi.org.uk/eval-logs.html) conserva i metadati originali insieme alle modifiche successive. [SWE-bench](https://www.swebench.com/SWE-bench/guides/evaluation/) documenta la valutazione di una patch in un contenitore. Sono esempi indipendenti. Il [protocollo locale](../benchmark/CONTRACTS.md) definisce il comportamento di Qwentum.

## Da dove arrivano i dati

Il laboratorio nel browser usa un piccolo estratto BF16. Per i benchmark il modello e le domande rimangono sulla macchina dell’operatore. L’esecuzione produce i resoconti che Home e Ultima leggono. Il catalogo riunisce una copia datata di quei risultati con gli studi e le proposte. Per citare un dato controlla sempre la data dell’edizione e la revisione Git.

I documenti tecnici originali restano consultabili in inglese. Trovi le [trasformazioni sui pesi](../WEIGHT-SPACE-PROGRAMMING.md), la [simulazione classica](../QUANTUM-COMPUTING.md), il [protocollo GPQA](../benchmark/ULTIMA.md), la [selezione delle ipotesi](../benchmark/HYPOTHESIS-PIPELINE.md) e la [preparazione dei test su altri compiti](../benchmark/TRANSFER.md). Le prove precedenti sono nell’[Archivio](http://127.0.0.1:5173/#archivio/it).
