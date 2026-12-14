# Originale e le prossime notti

[English](TRANSFER-NIGHTS.md) · [Home](http://127.0.0.1:5173/#home/live/it) · [Prove e punteggi](TRANSFER.md)

Il pilot locale usa solo Originale, con Qwen4 Compact, prompt in inglese, ragionamento High e scelta greedy. GPQA rimane chiuso. Il pilot può suggerire un budget per ciascun benchmark. Ogni confronto successivo richiede una decisione separata.

## Come leggere la pagina

Home legge un riepilogo locale ogni cinque secondi quando la scheda è visibile. Se il dato supera 45 secondi, sospende l’indicazione di attività. Il piano comprende 42 tentativi. Nel conteggio entrano solo i risultati verificati. Immagini mancanti, risorse insufficienti e problemi tecnici restano in attesa. Anche una prova arrivata al limite può avere prodotto un file valido. Leggi insieme punteggio ed esito.

In **Domanda per domanda** scegli una cella per consultare i tre budget della stessa prova. **Vedi ragionamento** apre i turni della selezione. **Segui live** torna al tentativo in corso. Il pilot non salva il testo del ragionamento. Durante la generazione il grafico mostra i token prodotti per turno. I contatori avanzano ogni 128 token e a inizio turno. A fine generazione la parte viola indica i token di ragionamento. La velocità divide i token generati per i secondi attivi del modello, inclusa la lettura del contesto.

**Classifica → Versioni** mostra le prove valutate di Originale per il benchmark e il budget selezionati. H37 e H16.3 sono candidati per il confronto successivo. Una prova con verifica sospesa può avere i contatori salvati, ma non riceve un punteggio. **Classifica → Budget** mostra i risultati disponibili senza attribuire posizioni finché mancano prove comuni. Il **Piano di confronto** riepiloga tutte le suite per budget.

La classifica usa solo le prove valutate a tutti e tre i budget nel benchmark selezionato. I conteggi delle prove valutate e dei limiti si riferiscono al piano intero. Un budget è escluso appena metà delle prove previste esaurisce i token o il tempo. La proposta richiede il completamento del benchmark. Un trattino indica un dato mancante.

Prima di partire il processo controlla le quattro ricevute GPQA, motore, pesi e dati. Attende la fine della compilazione di Coq ed esegue un tentativo alla volta. Parte e riparte col Mac collegato e carico almeno al 70%. Si ferma al 10%, se manca l’alimentazione o se la lettura è incerta. Pressione critica sulla memoria, spazio disco insufficiente o scadenza di sicurezza richiedono una verifica. Tieni il Mac aperto, la sessione attiva e Docker Desktop disponibile. L’avvio vale solo per questa sessione.

Ogni tentativo usa una conversazione nuova e due ambienti Linux isolati senza rete, uno per il lavoro e uno per la verifica. I limiti di 4.096, 8.192 e 16.384 token comprendono ragionamento, comandi e marcatori finali su tutti i turni. Ogni richiesta riserva altre 6.144 posizioni al contesto e indica quanti turni sono stati omessi. Il modello legge i file a sezioni. Ogni comando ha 90 secondi e un’anteprima di 8 KiB. Il tempo attivo include la lettura del contesto. Quello totale comprende anche avvio, strumenti e verifica. Dopo un guasto si può rivalutare un elaborato salvato. Una conversazione interrotta riparte da zero.

Il confronto riguarda questo sottoinsieme e questo agente locale. DeepSWE raccoglie le modifiche nel progetto isolato senza creare commit. NL2Repo parte da uno spazio Python vuoto con specifica completa e verifica su un’immagine separata. Controlla eventuali problemi di dipendenze o raccolta dei test prima di decidere. Per Coq usiamo la revisione prevista del catalogo opam sotto forma di archivio. Lean resta in attesa finché mancano 4 CPU, 16 GiB di RAM e 50 GiB di spazio disponibili per la prova.

## Confronti successivi

Il [piano](transfer-nights-v1.json) riserva 23 blocchi con Originale, H37 e H16.3 in ordine alternato. Un blocco raggruppa prove abbinate e può durare più o meno di una notte.

| Benchmark | Primo confronto | Riserva |
| --- | --- | --- |
| DeepSWE | 6 progetti nuovi × 3 | 22 progetti in 4 blocchi |
| NL2Repo | 6 progetti nuovi × 3 | 92 progetti in 16 blocchi |
| Terminal-Bench | 2 prove già viste × 3, solo esplorative | Nessuna prova indipendente |

Per ogni benchmark esaminiamo il primo blocco prima delle repliche. Confrontiamo ciascuna variante con un nuovo Originale sulle stesse prove, con gli stessi strumenti, risorse e budget. Contiamo soluzioni guadagnate e perse, punteggi, formati invalidi, limiti, token di ragionamento e totali, tempo attivo e complessivo. Sei progetti danno un primo segnale. Per confermarlo servono le prove ancora intatte.

Gli [strumenti di preparazione](TRANSFER-NIGHTS.md) controllano i pesi, gli input privati e i materiali dei verificatori. Prima di ogni avvio restano da verificare le immagini, approvare il budget e collegare il confronto all’esecutore. Il processo di Originale non avvia queste varianti.
