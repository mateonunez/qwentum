# Qwentum in italiano

[English](index.md) · **Italiano** · [README](../README.md)

| Voglio… | Da dove parto |
| --- | --- |
| Esplorare il progetto senza installare il modello | [Ambiente locale](it/ambiente.md) |
| Riprodurre la modifica a 347° | [Programmare i pesi di un modello](it/pesi.md) · [Risultati locali](http://127.0.0.1:5173/#archivio/local/it) |
| Capire cosa mostra l’interferenza | [Calcolo quantistico e simulazione classica](it/quantistica.md) |
| Vedere come un peso può anticipare una decisione | [Future-Weight Programming](it/pesi-futuri.md) · [Laboratorio interattivo](http://127.0.0.1:5173/#lab/future/P102/it) |
| Esaminare i rivali recuperati e i margini di cambio | [Distillare il rivale storico](it/rivale-storico.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P106/it) |
| Confrontare sicurezza, movimento e residuo | [Stabilità](it/stabilita.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P111/it) |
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

1. Apri il [Laboratorio](http://127.0.0.1:5173/#lab/it). Lascia le colonne 233 e 466, porta la fase a 347° e osserva la proiezione. Sotto il grafico vedi quanti pesi cambiano dopo l’arrotondamento.
2. Vai alla [domanda E30 con H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/it). Seleziona la stessa colonna per Originale e confronta risposta, token e tempo attivo.
3. Nella [scheda H16.1](http://127.0.0.1:5173/#hypotheses/H16.1/it) guarda le coppie. Su 11 domande il modello passa da 5 a 7 risposte corrette. Due delle tre risposte rimaste in sospeso diventano corrette, la terza diventa errata. Nessun errore esplicito viene corretto.
4. Su [Screening](http://127.0.0.1:5173/#home/screen/it) puoi proporre una variante e indicare come smentirla. Salvare una revisione la conserva nel browser. Per ammetterla a un test serve una decisione separata.

Le prove Breve ed Esteso usano domande diverse. Per isolare l’effetto del budget servirebbero le stesse domande a entrambi i limiti. I dati inclusi sono fotografie del momento in cui sono stati salvati. Il testo privato delle domande e lo storico del ragionamento richiedono l’ambiente locale originale.

## Da dove arrivano i dati

Il laboratorio nel browser usa un piccolo estratto BF16. Per i benchmark il modello e le domande rimangono sulla macchina dell’operatore. L’esecuzione produce i resoconti che Home e Ultima leggono. Il catalogo riunisce una copia datata di quei risultati con gli studi e le proposte. Per citare un dato controlla sempre la data dell’edizione e la revisione Git.

I documenti tecnici originali restano consultabili in inglese. Trovi le [trasformazioni sui pesi](../WEIGHT-SPACE-PROGRAMMING.md), la [simulazione classica](../QUANTUM-COMPUTING.md), il [protocollo GPQA](../benchmark/ULTIMA.md), la [selezione delle ipotesi](../benchmark/HYPOTHESIS-PIPELINE.md) e la [preparazione dei test su altri compiti](../benchmark/TRANSFER.md). Le prove precedenti sono nell’[Archivio](http://127.0.0.1:5173/#archivio/it).
