# Piano serale archiviato · 20:00–08:00 Europe/Rome

[English](../evening.md) · [Panoramica](http://127.0.0.1:5173/#home/live/it) · [Criteri di decisione](decisioni.md) · [Configurazione](benchmark.md)

**Vuoi pianificare una nuova serata?** Segui [Programmare un giro](gruppi-gpqa.md#programmare-un-giro). Seleziona la revisione salvata di Breve o Esteso e conferma i suoi orari di avvio e pausa. Panoramica mostra data, fuso orario e stato. Scegli **Gestisci** per modificare o annullare quell’avvio. Una [prenotazione per i benchmark ufficiali](http://127.0.0.1:5173/#home/official/plan/it) registra solo la finestra proposta per la revisione. Gli orari di questo esempio sono storici.

## Cosa comprende la stima

Il piano precedente prevedeva **due avvii manuali, un solo processo di prova alla volta**. Prima si misurava Originale su Coq. Terminata la sessione e liberato il blocco, un’autorizzazione GPQA separata copriva le sette versioni di P112 in sequenza su Breve ed Esteso. La stima storica esclude i supplementi P119. Per i nuovi giri conta la selezione di ciascun gruppo.

| Studio | Prove | Token generati per prova | Durata stimata |
| --- | ---: | ---: | ---: |
| [Coq · Originale](http://127.0.0.1:5173/#home/ud-tasks-128/it) | 1 | 131.072 tra tutti i turni | 8.550 s |
| [GPQA Breve](http://127.0.0.1:5173/#home/ud-future-short/it) | 77 | 1.024 | 3.678 s |
| [GPQA Esteso](http://127.0.0.1:5173/#home/ud-future-long/it) | 140 | 4.096 | 9.495 s |

Questo [esempio di pianificazione](../../src/home/eveningPlan.js) richiede **6 h 02 min**. Partendo alle 20:00 si arriverebbe alle 02:02 circa, esclusi controlli preliminari, revisioni, interruzioni e nuovi costi. Per Coq la stima deriva dal pilota che ha esaurito 64K, inclusi strumenti e verifica. Per GPQA si usa il tempo osservato sulla stessa domanda per la variante di partenza. Consulta le misure locali aggiornate quando disponibili. I tempi mancanti restano ignoti.

## Controlli per l’avvio dei piani archiviati

1. Verifica alimentazione di rete, carica almeno al 70%, almeno 12 GiB liberi, pressione della memoria leggibile e sotto il livello critico, blocco condiviso disponibile. Imposta come scadenza il tempo Unix **in secondi** delle 08:00 previste a Roma. Controlla data e scarto rispetto a UTC. Rivaluta il tempo residuo prima di ogni avvio.
2. **[Coq v8](../../benchmark/ud_budget.py)** richiede il pilota v6 in pausa o completato senza blocchi, passaggio di consegne concluso e ricevuta Coq di Originale con punteggio zero al limite di 65.536 token. Per l’ispezione usa `--deadline` con la scadenza scelta. Solo dopo l’autorizzazione esplicita, passa il `digest` della ricevuta ottenuta a `--approve` con la stessa scadenza. Il supervisore ricontrolla la ricevuta sotto blocco e verifica l’isolamento delle macchine virtuali e il contesto prima della prova. Il limite è 30.500 s. Il supervisore chiede la pausa 20 s prima della scadenza.
3. **[GPQA v7](../../benchmark/ud_future.py)** ha [controlli offline](future-gpqa.md) dedicati. Verifica versione, evidenza storica, righe iniziali e proiezione ripristinata. Con autorizzazione separata, passa il valore restituito in `approval` a `--approve` e una scadenza futura a `--deadline`. I limiti sono 600 s per prova su Breve e 1.800 s su Esteso. Il supervisore controlla la scadenza durante la prova. Lascia tempo per la chiusura del processo.

## Interruzioni e ricevute

Se manca la corrente o la carica scende al 10% o meno, il lavoro attivo si ferma. Prima di una prova, il processo in attesa di alimentazione può ricontrollarla da solo. Un’interruzione durante la generazione GPQA o il controllo del contesto Coq può terminare la sessione. Prima di valutare un nuovo tentativo, verifica il processo e la presenza di aggiornamenti recenti. Non eliminare mai il blocco manualmente.

In caso di pausa, spazio insufficiente o pressione della memoria, esamina prima la causa. Se scatta il limite di tempo, si rileva un ciclo, il prefisso diverge o l’infrastruttura fallisce, indaga prima di un nuovo avvio. Conserva in privato `live.json`, protocollo, controlli preliminari o autorizzazioni, registri delle interruzioni e risultati sigillati. Verifica la corrispondenza tra sessione, prova e protocollo. Una pausa non assegna un voto. Una ripresa autorizzata conserva le prove verificate e può ricominciare una prova incompleta. Se si ripete la verifica, usa la stessa consegna salvata.

## Decisione del mattino

- **Budget.** Un successo verificato su Coq rende 128K un budget candidato. Al raggiungimento del limite controlla progressi reali con gli strumenti, contesto omesso, turni ripetuti e tetto di 8.192 token per turno prima di considerare 256K in un nuovo piano. DeepSWE a 128K richiederebbe 14.822 s contro 13.000 s disponibili. Rivaluta prima velocità e limite temporale. [NL2Repo](benchmark.md#riprendere-un-pilot-già-pianificato) resta nel pilota separato.
- **Screening.** Esamina tutte le 217 [prove P112](future-gpqa.md). Distingui formato leggibile, correzioni di errori espliciti, recuperi, perdite, risposte errate, non valide e incomplete. Confronta H39 e H39.1 con le rispettive varianti di partenza, il blocco della seconda chiusura e Originale. La [decisione](http://127.0.0.1:5173/#home/decisions/gpqa/it) richiede entrambi i gruppi completi. Le nuove idee entrano in una revisione successiva.
- **Trasferimento.** Richiedi validazione indipendente, replica su domande disgiunte e controllo manuale della compatibilità con risposte aperte. Per ogni suite parti da uno studio separato del budget di Originale su compiti indipendenti. Riserva compiti mai usati per la valutazione, fissa budget, strumenti, criteri di verifica e candidati, poi autorizza un confronto abbinato per suite. Riporta separatamente tempo attivo e totale, inclusi strumenti e verifica. Un pilota locale non basta a stabilire il punteggio della suite.
