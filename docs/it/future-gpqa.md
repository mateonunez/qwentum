# Protocollo Future archiviato · GPQA su Unsloth

[English](../future-gpqa.md) · [Confronto Future archiviato](http://127.0.0.1:5173/#home/ud-future/it) · [Piano fissato](../../benchmark/bench-ud-future-v1.json) · [Osservazioni precedenti](../../benchmark/ud-future-screen-v1.json)

**Per una nuova prova**, apri [P112](http://127.0.0.1:5173/#home/decisions/P112/it) o [P119](http://127.0.0.1:5173/#home/decisions/P119/it) in Decisioni e scegli **Aggiungi al Breve**. Nei [giri di gruppo](gruppi-gpqa.md), P112 aggiunge H39 e H39.1 con le rispettive varianti di partenza e i controlli che bloccano la seconda chiusura. P119 occupa un posto tra le versioni accanto a Originale. Salva e rivedi ciascun gruppo separatamente.

Le **217** prove qui descritte appartengono al piano storico P112. I suoi supplementi P119 conservano ricevute distinte. Un nuovo [gruppo Esteso](http://127.0.0.1:5173/#home/ud-round-long/plan/it) può includere direttamente P119. Per esempio, nove versioni compresa P119 su 20 domande danno **180** prove previste. Le 20 prove di P119 sono già incluse. Il conteggio dipende dal piano selezionato.

## Perché P112

Dopo la prima chiusura naturale del ragionamento, ripristinare il punteggio originale del token di chiusura migliora la risposta? Lo [studio precedente su Compact](fase-memoria.md) suggerisce una prova separata su Qwen4 UD-IQ3_XXS. Riprendiamo le 11 domande di Breve e le 20 di Esteso già viste nella selezione. I due gruppi hanno domande distinte. Entrambi sono esplorativi.

Nelle 248 prove storiche su Unsloth ci sono nove risposte con più chiusure su sette domande distinte, tutte in Esteso e tutte non valide. Solo H37 e H29 ripetono la chiusura su almeno due domande diverse ciascuna. Il fenomeno riguarda quattro delle sei risposte non valide di H37 e due delle tre di H29. Breve serve a individuare regressioni dove in precedenza non avevamo osservato il problema.

| Configurazione | Fino alla prima chiusura inclusa | Token successivi |
| --- | --- | --- |
| Originale, H37, H29 | Ciascuna usa i propri pesi | Regola invariata |
| H39, H39.1 | Rispettivamente H37 e H29 | Ripristino del punteggio originale di CLOSE a ogni passo |
| H37-M, H29-M | Rispettivamente H37 e H29 | Seconda chiusura vietata |

Le sette configurazioni ripartono da zero, ruotando l’ordine a ogni domanda. Prima Breve con 77 prove fino a 1.024 token generati ciascuna, poi Esteso con 140 fino a 4.096. La finestra di contesto è di 6.144 token. Il piano fissa llama.cpp b13267, 31 strati Metal, temperatura 1, top-k 20, top-p 0,95 e seed 74112. Il cambio di punteggio conserva lo stato del campionatore e la cache KV. Ogni sequenza deve coincidere con quella di riferimento fino alla prima chiusura. I controlli invariati e le sequenze senza chiusura richiedono corrispondenza completa.

## Come leggere i risultati

In **Domande e ragionamento**, seleziona una cella per tenere visibili la traccia e le misure mentre le prove proseguono. Le frecce della tastiera spostano la selezione nella griglia. Quelle del lettore mantengono la stessa versione e lo stesso budget. Puoi espandere il lettore e premere Esc per ripristinare la griglia. Se risali nel testo live, la prova resta selezionata. **Torna al live** riprende a seguire la prova corrente. Il testo resta in locale. Una traccia assente non determina l’esito della prova.

Per ogni gruppo si confronta il ripristino con la variante di partenza, il blocco corrispondente e Originale. Contano solo le domande valutate da entrambe le versioni. Le tabelle distinguono formato recuperato, correzioni di errori espliciti, recuperi da risposte non valide o incomplete, risposte corrette perse, nuovi errori, token di ragionamento, token totali e tempo attivo. Un formato recuperato può contenere una risposta sbagliata. I risparmi usano i totali delle coppie e includono il costo della lettura durante la generazione. Le misure mancanti restano sconosciute.

Per approfondire servono almeno due recuperi di formato rispetto alla variante di partenza e zero risposte corrette perse. Un blocco equivalente e meno costoso chiude l’ipotesi del ripristino. Per la qualità servono anche due passaggi da errata a corretta, al massimo il 10% di tempo attivo aggiuntivo e i [controlli di Home](screening-gpqa.md). Si esaminano entrambi i gruppi prima di scegliere per Matematica e Coding. La conferma richiede nuove domande e una replica indipendente. Il trasferimento automatico è disabilitato.

[P106](rivale-storico.md) osserva solo Originale. Per una lettera valida emessa direttamente, misuriamo quanto spesso la coppia contiene la risposta corretta. Abbiniamo alla lettera scelta il rivale finale, quello storico o la quarta opzione rimasta quando i due rivali differiscono. Lo storico usa i punteggi a 0, 64, 128, 256 e 512 prima della chiusura. Escludiamo dal conteggio confrontabile i casi senza storia, i pareggi e le risposte prive di una lettera diretta valida. La diagnosi lascia invariati risposta e punteggio.

## P119 · Prima divergenza

La [classifica di Breve](http://127.0.0.1:5173/#home/ud-future-short/it) unisce le 77 prove di P112 e le 11 di [P119](../../benchmark/bench-ud-divergence-v1.json). Per ogni domanda le otto versioni hanno lo stesso testo, seed e limite di 1.024 token. Su [Esteso](http://127.0.0.1:5173/#home/ud-future-long/it), completate le 140 prove principali, è possibile autorizzare il [supplemento P119 da 20 prove](../../benchmark/bench-ud-divergence-long-v1.json) a 4.096 token. Ogni supplemento entra in classifica solo dopo la verifica dell’intero gruppo. Il confronto principale conserva le sue 217 prove e ogni sessione mantiene la propria ricevuta.

Sul prefisso comune il programma copia il campionatore prima dell’estrazione e modifica solo il punteggio di CLOSE per H16.3. Alla prima differenza sceglie H16.3 solo se chiude il ragionamento mentre Originale continua. Mantiene Originale se divergono su token ordinari, chiudono insieme o compare un token di fine. Segue poi il percorso scelto fino in fondo. Il programma di generazione non riceve le scelte storiche o le soluzioni. Prima di accettare un esito controlliamo la posizione della decisione, entrambi i token, il percorso scelto e tutta la sequenza emessa rispetto ai dati del replay. Una differenza ferma il pilota per la verifica.

Seleziona una cella in **Domande e ragionamento** per leggere la traccia della sessione di origine. **Analisi** mostra il percorso e la posizione della decisione contando da uno. L’impronta delle valutazioni abbina ogni supplemento al gruppo principale anche se la ripresa cambia l’identificativo della sessione. Il tempo attivo include le due estrazioni e la scelta. Il tempo totale include la preparazione del modello. Le sessioni sono sequenziali, quindi le differenze di tempo sono descrittive. Esiti mancanti e percorsi non verificati restano sconosciuti.

### Decisione dopo Breve

P119 conserva le quattro risposte corrette di Originale, corregge un errore e recupera una risposta incompleta. Risolve 6 domande su 11 con 5.583 token contro 6.423 di Originale. I risparmi di token (13,1%) e tempo attivo (4,5%) restano sotto le soglie del 15% e del 10%. Nella selezione precedente H16.3 risolveva le stesse sei domande con 3.019 token. H29 resta il controllo per il costo. Nessuna delle 77 prove principali ripete la chiusura, quindi Breve dice poco sull’efficacia del ripristino in H39 e H39.1.

Il [replay](prima-divergenza.md) stima 9 corrette su 20 per P119 in Esteso. L’esecuzione nativa su domande già viste verifica la riproducibilità e misura il costo. Per la conferma servono gruppi nuovi, H16.2, H16.3 e un [controllo sullo stesso prefisso](../../research/screen/prefixMatched.js). Le domande in cui H16.3 e Originale differiscono per correttezza sono due in Breve e otto in Esteso. Sono limiti superiori. Il controllo richiede almeno tre domande con probabilità di scelta strettamente tra zero e uno, calcolata dalle due distribuzioni ordinate sullo stesso prefisso. Senza quelle distribuzioni la misura resta sconosciuta. [Decisioni](http://127.0.0.1:5173/#home/decisions/gpqa/it) separa il confronto nativo dalle simulazioni. Nessun trasferimento automatico.

## Controllo offline

I comandi seguenti riguardano il protocollo archiviato. Per le revisioni di gruppo salvate consulta i [controlli attuali per l’operatore](gruppi-gpqa.md#controlli-operativi).

Su un’installazione privata già predisposta, eseguire `python -B benchmark/ud_future.py` con le dipendenze dello studio. Aggiungere `--headers <directory>` per compilare prima il componente nativo con le intestazioni previste. Il controllo verifica i risultati storici, le righe iniziali e la proiezione su 3.019 stati registrati. Lascia libero il blocco di esecuzione e non inizializza il modello. La Home pubblica mostra il piano anche senza dati privati.

La generazione richiede un’autorizzazione separata per la versione verificata, una scadenza futura esplicita, il blocco esclusivo e i controlli sulle risorse. Una divergenza nel prefisso condiviso, nella proiezione o nella valutazione ferma il giro per la verifica. Le tracce rimangono private. Lo [studio nativo di sviluppo](studio-nativo.md) e i suoi esiti negativi restano separati.

Per il supplemento, `python -B benchmark/ud_divergence.py` controlla entrambe le versioni offline. Alla prima compilazione aggiungere `--headers <directory>`. Con il via esplicito dell’operatore, `--short-first` riceve l’impronta della versione principale e `--approve` quella di P119. La scadenza Unix `--deadline` vale per entrambe. La ripresa di Breve richiede l’identificativo esatto della sessione interrotta in `--resume-session`. Dopo un blocco di memoria i controlli sulle risorse devono tornare positivi. Il programma conserva il tentativo incompleto prima di riprovare. Il programma si ferma prima di Esteso e riacquisisce il blocco per P119 solo alla conclusione regolare di Breve. Pausa manuale, blocco di sicurezza o prove mancanti impediscono il passaggio. Per Breve già completato, `--after-session` indica la sessione autorizzata. Il browser non può avviare questo protocollo.

Per Esteso, `python -B benchmark/ud_divergence_long.py --headers <directory>` compila il componente e controlla 4.096 copie dello stato di campionamento. Senza opzioni, il programma verifica offline Breve e i riferimenti per le 20 domande. Nessuno dei due comandi avvia il modello. Per un’esecuzione autorizzata servono l’impronta restituita dal controllo in `--approve`, la sessione principale completa da 217 prove in `--after-session`, una scadenza Unix futura in `--deadline` e il blocco esclusivo libero. Per riprendere aggiungere la sessione interrotta di P119 Esteso in `--resume-session`.
