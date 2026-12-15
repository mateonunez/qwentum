# Rivedere un giro prima dell’avvio

[English](../walkthrough.md) · [Ambiente locale](ambiente.md) · [Guida operativa](gruppi-gpqa.md) · [Video di ricerca](video.md)

**[Guarda la guida in italiano](../assets/portal-it.mp4)** · [Video in inglese](../assets/portal-en.mp4) · 32 secondi · senza audio, con istruzioni a schermo

La registrazione mostra il portale su una copia isolata con l’avvio disabilitato. Le date, le selezioni, i progressi e le qualificazioni nella dimostrazione sono simulati. Le schermate di riferimento sono in inglese. Per vedere un confronto reale disponibile in ogni copia, passa a [Leggere un risultato in archivio](#leggere-un-risultato-in-archivio).

[![La Panoramica evidenzia Esteso, gli orari e le cinque versioni dell’esempio simulato.](../assets/schedule-overview.png)](../assets/portal-it.mp4)

## Trascrizione e comandi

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

## Scegliere una versione

1. Apri la [scheda di un metodo](http://127.0.0.1:5173/#hypotheses/H37/it). Leggi la previsione e le fonti. La scheda usa l’[edizione del catalogo](../edition.json).
2. In [Decisioni](decisioni.md) controlla la revisione e il riferimento. Una proposta può corrispondere a più implementazioni. Cerca **P112** nel **Piano** per trovare H39 e H39.1.
3. Verifica le aggiunte manuali. Per cambiare le versioni di un giro programmato salvane uno nuovo. Annulla l’avvio precedente se non serve più. Autorizza separatamente il nuovo giro.

![H37 in Ipotesi con il meccanismo, le fonti, le proposte collegate, il video e il confronto a parità di domanda.](../assets/method-and-sources.png)

## Leggere un risultato in archivio

[Apri E30 con H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/it) nell’archivio Compact. Seleziona la stessa colonna per Originale. Aveva esaurito il budget. H16.1 ha risposto correttamente con 240 token totali. È un recupero. Per parlare di correzione servirebbe una risposta esplicitamente errata di Originale. L’esito registrato è pubblico. La traccia richiede i dati locali della stessa prova.

![Griglia storica Compact su E30 con H16.1 selezionata e costi visibili a fianco.](../assets/paired-results.png)

Per una prova in diretta verifica che la sessione sia aggiornata e che i contatori avanzino. Un orario salvato da solo non dimostra l’avvio del modello. Se il minuto previsto è passato senza un avvio, rivedi i [controlli operativi](gruppi-gpqa.md) prima di riprogrammare.
