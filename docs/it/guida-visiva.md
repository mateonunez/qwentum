# Dalla singola domanda al punteggio

[English](../walkthrough.md) · [Ambiente locale](ambiente.md) · [Guida operativa](gruppi-gpqa.md) · [Video di ricerca](video.md)

Il primo esempio usa un risultato reale di Compact incluso nel repository. Puoi seguire le schermate in inglese qui sotto o [aprire l’app in italiano](../it.md#avvio-rapido). Il [video sulla programmazione](#trascrizione-e-comandi) usa dati simulati.

## Leggere un risultato in archivio

1. Apri [E30 con H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/it). Ogni riga corrisponde a una versione del modello, ogni colonna a una domanda. La cella evidenziata indica la prova selezionata.
2. Seleziona **Originale** nella colonna **E30**. Il modello ha raggiunto il limite di 1.024 token senza completare la risposta. Torna su **H16.1**. La variante ha risposto correttamente in 240 token, di cui 237 per il ragionamento. Il tempo attivo è stato di 7,90 secondi.
3. Apri **Classifica**. Sulle stesse 11 domande H16.1 guadagna due risposte corrette. Per capire come, leggi la [riga Original nella tabella di Breve](../../public/docs/cards/method/H16.1.it.md#gpqa-breve--1024-token). E30 è un **recupero**. Per contare una **correzione** serve una risposta errata di Originale.

![Risultati Compact sulla domanda E30. Il dettaglio di H16.1 mostra il voto, i 237 token di ragionamento, i 240 totali e il tempo misurato.](../assets/paired-results.png)

**Dove leggo il ragionamento?** L’archivio pubblico include il voto e i contatori. Sul Mac dell’operatore puoi leggere la traccia se sono disponibili i dati privati della stessa prova. Il voto registrato resta valido anche quando la traccia manca. [Come interpretare risposte non valide e incomplete](metodi.md).

## Scegliere una versione

1. Apri la [scheda di un metodo](http://127.0.0.1:5173/#hypotheses/H37/it). Leggi la previsione e le fonti. La scheda usa l’[edizione del catalogo](../edition.json).
2. In [Decisioni](decisioni.md) controlla la revisione e il riferimento. Una proposta può corrispondere a più implementazioni. Cerca **P112** nel **Piano** per trovare H39 e H39.1.
3. Verifica le aggiunte manuali. Per cambiare le versioni di un giro programmato salvane uno nuovo. Annulla l’avvio precedente se non serve più. Autorizza separatamente il nuovo giro.

![H37 in Ipotesi con il meccanismo, le fonti, le proposte collegate, il video e il confronto a parità di domanda.](../assets/method-and-sources.png)

## Trascrizione e comandi

**[Guarda la guida in italiano](../assets/portal-it.mp4)** · [Video in inglese](../assets/portal-en.mp4) · 32 secondi · senza audio, con istruzioni a schermo

Il video mostra la programmazione privata con l’avvio disabilitato. Date, versioni e progressi sono simulati. L’esempio usa cinque versioni. Il [piano Giorno zero](gruppi-gpqa.md#giorno-zero) ne prevede quindici.

[![Programmazione simulata di cinque versioni su GPQA Esteso. Seleziona per aprire il video.](../assets/schedule-overview.png)](../assets/portal-it.mp4)

| Tempo | Cosa fare |
| --- | --- |
| 00:00 | In [Panoramica](http://127.0.0.1:5173/#home/live/it) apri il giro GPQA programmato. |
| 00:04 | Verifica revisione, numero di domande e limite di token. Cinque versioni su 20 domande danno 100 prove previste. |
| 00:08 | Scegli **Gestisci**. Rivedi le versioni e scegli **Modifica orari** o **Annulla programmazione**. |
| 00:13 | Sposta l’inizio dalle 19:00 alle 19:30. Lascia **Pausa entro** alle 08:00 del giorno dopo. Controlla il fuso orario. |
| 00:17 | Ogni modifica richiede conferma. Nel video chiudiamo senza salvare. Rimane valido l’orario precedente. |
| 00:22 | Apri **Benchmark ufficiali**. Controlla il contesto proposto di 128K e le tre prove per Originale. |
| 00:27 | Scegli **Prenota** per vedere la finestra proposta. La prenotazione salva solo gli orari. Il pilota richiede un via separato. |

![In Modifica orari la finestra precedente resta visibile sopra la nuova. La durata massima è di 12 ore e 30 minuti. La casella di autorizzazione è vuota.](../assets/schedule-editor.png)

Per applicare una modifica reale spunta la casella di autorizzazione, scegli **Conferma modifica** e verifica gli orari in Panoramica. Le modifiche si chiudono 30 secondi prima dell’avvio GPQA. Per annullare scegli **Annulla programmazione** e conferma. Il piano rimane disponibile.

Per verificare l’avvio della generazione controlla che la sessione sia aggiornata e che i contatori avanzino. Se l’orario è passato senza progressi, rivedi i [controlli operativi](gruppi-gpqa.md#controlli-operativi) prima di riprogrammare.

*Schermate e registrazioni del 15 dicembre 2026. L’archivio usa l’[edizione del 13 dicembre](../edition.json).*
