# Confrontare le versioni in Home

[English](../benchmarks.md) · [Home](http://127.0.0.1:5173/#home/live/it) · [Formato del contratto](../../benchmark/CONTRACTS.md)

Parti da [Screening GPQA](screening-gpqa.md) per confrontare i metodi e preparare una conferma indipendente. Torna qui per il piano del singolo compito.

**Ipotesi incluse** indica le modifiche previste nella revisione corrente. **Solo Originale** significa che il piano misura il riferimento. Usa **Scegli ipotesi** e **Salva piano** per creare una revisione di confronto. Ogni ipotesi inclusa riceve le stesse prove e gli stessi budget di Originale.

In **Configura piano** scegli prove, budget e versioni. Il browser conserva separatamente le revisioni. Esporta il piano in JSON per trasferirlo su un altro browser. L’importazione controlla l’impronta del piano, il catalogo delle prove e il registro delle versioni. L’impronta identifica il contenuto. L’avvio richiede un’autorizzazione separata.

In **Scegli ipotesi** apri **Aggiungi dal registro**, cerca un codice o un nome e seleziona la modifica. Puoi anche scegliere **Aggiungi alla bozza** dalla scheda di un’ipotesi compatibile, per esempio [H29](http://127.0.0.1:5173/#hypotheses/H29/it). Controlla il numero di prove e salva. Con i tre compiti del pilota, Originale, H29 e H31.4 danno nove prove. Aprire il link lascia invariato il piano salvato.

H37 e H16.3 sono le candidate iniziali. H29, H31.4, H16.1, H16.2, H25.3-E, H25.3-L, H31 e H31.1 sono opzioni sperimentali. Ciascuna ha una riga Q8 statica registrata. H33.1 è visibile per il solo confronto GPQA. Verifica due risposte A–D in entrambi gli ordini. I compiti che richiedono file hanno bisogno di un protocollo diverso.

Le nuove revisioni usano il [registro v3](../../benchmark/bench-registry-v1.json). Quelle v2 conservano selezioni e impronte originali. La disponibilità è indipendente dai risultati sui nuovi compiti. Il salvataggio lascia le prove ferme.

**Nuova proposta** salva localmente un’ipotesi o un nuovo benchmark. Indica il meccanismo, il riferimento, il controllo e il risultato che smentirebbe l’idea. Conserva revisione e riferimenti alle proposte precedenti nello scambio JSON. Per ammettere una proposta nel registro eseguibile servono revisione, implementazione supportata, dati locali e valutazione isolata. Evita credenziali o testi privati nelle proposte.

Scegli una [vista del Lab](ipotesi.md#contratto-del-lab) per ogni nuova ipotesi. Dopo il salvataggio, **Apri nel Lab** mostra lo schema o permette di variare le stime. Il contratto della vista resta separato dal piano eseguibile.

## Da uno studio a una proposta

1. Apri **Idee e prove** nella Home. Scegli due metodi da affiancare a Originale e seleziona Breve o Esteso. La tabella affianca alle descrizioni dell’[edizione pubblica](../../public/docs/catalog.json) i risultati GPQA in archivio, inclusi i supplementi successivi. Ogni confronto considera le stesse domande del gruppo. Un trattino indica un dato assente o non applicabile.
2. Nella scheda [H37](http://127.0.0.1:5173/#hypotheses/H37/it) confronta GPQA Esteso con Originale. Le sei corrette in più vengono da risposte mancanti o non valide. Nessuna risposta esplicitamente errata è diventata corretta. Sono comparse anche dieci nuove errate. Leggi questi conteggi prima di valutare il risparmio di token.
3. In [Ricerca e fonti](http://127.0.0.1:5173/#hypotheses/research/stratedit/it) cerca per titolo, autore o codice esatto. [StratEdit](https://arxiv.org/abs/2612.04220) suggerisce di studiare come modificare la chiusura del ragionamento. Qwentum misura separatamente l’intervento su una singola riga. **Esporta elenco** scarica in Markdown le note filtrate. L’anno indica la prima versione su arXiv.
4. **Proposta da questa fonte** riporta il link dello studio nella nuova idea. **Crea proposta locale** sulla scheda di catalogo riprende anche l’origine e i campi disponibili. Per esempio, [P103](http://127.0.0.1:5173/#home/propose/P103/it) eredita da P103.v1 il riferimento H37, il controllo e la previsione. Prima di salvare, verifica la modifica proposta, fissa una soglia misurabile e indica cosa smentirebbe l’ipotesi.
5. Ritrovi le bozze in **Proposte** nella stessa scheda del browser. Le revisioni salvate restano nel profilo del browser. Esporta il JSON per condividerle. Per modificare il piano usa la configurazione. L’avvio richiede una conferma separata dell’operatore.

Le [note bibliografiche](../../src/science/sources.js) collegano le fonti primarie agli ID esatti del catalogo. Si aggiornano separatamente dall’edizione congelata. Verifica le nuove fonti con `node --test src/science/*.test.js`.

## Leggere il budget

La prima revisione di [night-01](../../benchmark/bench-tonight-v2.json) è un pilota locale con Originale. Ogni prova riparte da un ambiente pulito. I limiti sono esplorativi per il nostro agente con High e decodifica greedy. Il campione e il metodo di valutazione differiscono dai benchmark pubblicati.

| Benchmark | Prova | Token generati in tutti i turni | Tempo massimo per tentativo |
| --- | --- | ---: | ---: |
| Terminal-Bench 4.1 | coq-block-bound | 65.536 | 30.500 s |
| DeepSWE 1.1 | fastapi-implicit-head-options | 65.536 | 13.000 s |
| NL2Repo | retrying | 131.072 | 13.000 s |

Ogni turno prevede fino a 6.144 token in ingresso e 8.192 in uscita. Ragionamento e chiamate agli strumenti consumano il budget di generazione. Le risposte degli strumenti contano in ingresso quando vengono lette. Il contesto può perdere i turni meno recenti. In NL2Repo la specifica è disponibile in un file da leggere a sezioni. Al limite del turno l’azione parziale viene scartata. Il turno successivo può usare il budget rimanente. La prova si ferma dopo 256 turni, con ingressi cumulativi pari a 16 volte il budget di generazione o dopo tre azioni consecutive malformate. Preparazione, strumenti e verifica consumano il tempo disponibile. Per generare 131.072 token in 13.000 secondi servono oltre 10 token al secondo sull’intera prova.

[Qwen](https://huggingface.co/Qwen/Qwen4-35B-A3B#best-practices) suggerisce due massimali separati di 262.144 token per il ragionamento e 131.072 per la risposta quando il sistema supporta entrambi i controlli. Qui un unico budget copre tutta la prova. Secondo lo [studio NL2Repo-Bench](https://arxiv.org/html/2512.12730v1) anche il solo codice può richiedere decine di migliaia di token. Il consumo del modello locale rimane da misurare.

## Avvio locale e ripresa

1. Controlla prove e ordine. Sono disponibili una prova Coq, sei DeepSWE e sei NL2Repo. Lean resta sospeso per capacità. La versione pubblica permette di configurare i piani e leggere i dati pubblici in archivio. Per eseguire le prove servono il Mac configurato, le dipendenze locali e le immagini isolate.
2. Sul server locale scegli **Verifica e avvia**, poi **Verifica senza avviare**. Il controllo salva il piano privato e verifica i prerequisiti. La conferma finale autorizza quel piano e quella configurazione. Il processo ricontrolla materiali e pesi prima di usarli. Aprire Home o importare un JSON lascia le prove ferme.
3. Un solo processo detiene il blocco esclusivo. Attende alimentazione e carica almeno al 70%. Se manca la corrente o la carica scende al 10% o meno, interrompe il tentativo e attende di nuovo le condizioni iniziali. La pausa manuale richiede una ripresa esplicita. Pressione di memoria, meno di 12 GiB liberi, scadenza del tempo di sicurezza o problemi tecnici richiedono un controllo.
4. La pagina visibile si aggiorna ogni cinque secondi. Seleziona domanda e turno per consultare il ragionamento privato se era attiva la registrazione. **Segui live** torna al turno corrente. Se i dati diventano obsoleti, restano le valutazioni e scompare il riferimento alla prova attiva. Alla ripresa le valutazioni completate restano valide e una consegna salvata può essere verificata senza rigenerarla.

## Interpretare i risultati

Controlla perché il modello si è fermato, strumenti, omissioni, tempo e punteggio. I file salvati possono ottenere punti anche se il modello ha raggiunto il limite. Le prove prive di verifica restano fuori dal punteggio. Una domanda da sola non stabilisce il budget ottimale. Fissa il budget prima di confrontare Originale con le ipotesi selezionate sulle stesse prove. Le domande già viste servono per esplorare. Conferma su prove indipendenti.

La classifica è distinta per benchmark e considera solo le domande valutate per tutte le righe a confronto. Prima la qualità, poi l’efficienza in base al tempo attivo (50%), ai token di ragionamento (25%) e ai token generati (25%). La velocità del modello include la lettura del contesto. In [Archivio](http://127.0.0.1:5173/#archivio/it) rimangono GPQA, i supplementi e il pilota interrotto a 4–16K, esclusi dalle nuove classifiche.

## Seguire una prova

Seleziona un benchmark in alto per limitare avanzamento ed elenco delle prove. Selezionalo di nuovo per tornare al piano intero. La prova attiva e quella successiva sono indicate separatamente. Con **Segui live** puoi lasciare una domanda fissata. Se il dato è vecchio, lo stato dell’esecuzione resta incerto.

- **Tempo e budget** mostra la velocità effettiva minima richiesta dal tetto maggiore di ogni gruppo. La simulazione divide i token generati per la velocità che inserisci. A 10 token/s, 131.072 token richiedono circa 13.107 secondi, oltre il limite di 13.000 secondi per il coding. Lo scenario assume budget pieni ed esclude pause e nuovi tentativi. Non pianifica alcun avvio.
- **Ragionamento** consente di sfogliare i turni e trovare azioni rifiutate, contesto ridotto e turni esauriti. La latenza del primo token parte dalla richiesta di generazione e si conclude con il primo token ricevuto. La velocità del turno include questa attesa. I tempi assenti rimangono tali. Puoi disabilitare il salvataggio del testo. I controlli leggono la stessa traccia locale.
- **Domanda per domanda** confronta con Originale a parità di budget e, quando disponibile, con la stessa variante al budget più basso. Se esiste un budget intermedio, mostra anche il livello subito inferiore. In un piano da 32K → 64K → 128K, un guadagno rispetto a 32K può nascondere una perdita rispetto a 64K. I file salvati possono ottenere punti anche se la generazione raggiunge il limite. Un blocco tecnico rimane senza voto.
- **Classifica → Tutte le metriche** distingue correzioni, recuperi e soluzioni completate partendo da un risultato parziale. Seleziona un guadagno o una perdita per aprire il compito. Con almeno due compiti comuni, l’intervallo indica come varia il divario tra i punteggi escludendo un compito alla volta. Non esprime un livello di confidenza. Con un solo compito comune nessuna riga viene evidenziata come vincitrice.
- **Piano di confronto → Esporta risultati** scarica l’intera revisione anche da una vista filtrata. Il JSON `qwentum.results.v1` riporta ID pubblici, budget, configurazione del modello, impronte, motivi di arresto e punteggi. Un voto nullo indica una prova senza valutazione. Non include prompt, risposte, tracce, percorsi locali, credenziali di sessione o autorizzazioni. Controlla il file prima di condividerlo. Conserva a parte il piano originale. Il tempo totale somma i tentativi valutati e include la preparazione. Esclude tentativi scartati, attese esterne e pause. I tempi di modello, strumenti e verifica sono misure separate.

## Riferimenti per la progettazione

Ricognizione del 14 dicembre 2026. Questi progetti hanno orientato il design. Il browser non ne installa gli esecutori.

| Fonte | Limite della vista precedente | Scelta per Qwentum |
| --- | --- | --- |
| [Risultati Harbor](https://hub.harborframework.com/) e [gestione degli errori](https://docs.harborframework.com/jobs/error-classification) | Una prova valutata poteva nascondere l’esaurimento del budget. | Mostrare esito e motivo di arresto separati. Escludere dai confronti gli errori privi di voto. |
| [Inspect View](https://inspect.aisi.org.uk/log-viewer.html) e [traiettorie Harbor](https://docs.harborframework.com/agents/atif) | L’ultimo turno poteva nascondere un problema di contesto o di strumenti. | Permettere di rivedere turni ed eventi segnalati mantenendo la traccia locale. |
| [Tempi di EvalScope](https://evalscope.readthedocs.io/en/latest/user_guides/stress_test/quick_start.html) | La sola velocità di generazione non basta a prevedere se il tempo disponibile è sufficiente. | Separare latenza del primo token, tempo del modello e velocità effettiva. |
| [Registri di Inspect](https://inspect.aisi.org.uk/eval-logs.html) e [lm-eval](https://github.com/EleutherAI/lm-evaluation-harness) | Un aggregato è difficile da verificare e può nascondere una perdita. | Collegare i punteggi ai singoli compiti ed esportare le misure essenziali. |
| [TokenCliff, EMNLP 2026](https://aclanthology.org/2026.emnlp-main.410/) | Il budget minimo può nascondere una perdita tra livelli vicini. | Confrontare lo stesso compito e la stessa versione con il budget subito inferiore nel piano. Lasciare in sospeso le coppie incomplete. |
| [OpenWSP](https://arxiv.org/abs/2611.36676) | Una modifica può riprodurre gli obiettivi di calibrazione senza migliorare su nuovi compiti. | Separare i dati di sviluppo. Scegliere il budget su Originale, fissare il confronto e confermare su compiti mai osservati prima di trarre conclusioni. |
| [Raccomandazioni Qwen4](https://huggingface.co/Qwen/Qwen4-35B-A3B#best-practices) | Si rischia di scambiare i massimali separati di uscita per consumi misurati. | Identificare Compact greedy come pilota locale. Un solo tetto cumulativo copre tutti i turni. Confrontare i budget prima di generalizzare. |
