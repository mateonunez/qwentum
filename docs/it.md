# Qwentum in italiano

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

[README in inglese](../README.md) · [Documentazione tecnica](index.md) · [Archivio](http://127.0.0.1:5173/#archivio/it)
