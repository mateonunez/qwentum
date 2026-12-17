# Confrontare le versioni in Home

[English](../benchmarks.md) · [Home](http://127.0.0.1:5173/#home/live/it) · [Giri attuali](gruppi-gpqa.md) · [Contratti precedenti v2–v8](../../benchmark/CONTRACTS.md)

Usa questa guida per controllare un modello, un budget o un giro salvato. Per leggere prima i risultati, apri la [guida visiva](guida-visiva.md). Una copia pulita mostra i piani. Per generare nuove risposte servono il modello previsto, i file dei compiti e l’approvazione dell’operatore.

[Scegliere il budget](#budget-di-originale) · [Provare Originale](#prima-prova-su-originale) · [Controllare GPQA](#gpqa-su-unsloth) · [Leggere un esito](#interpretare-i-risultati) · [Seguire una prova](#seguire-una-prova)

## Trovare una prova

Da [Panoramica](http://127.0.0.1:5173/#home/live/it) puoi [gestire gli avvii programmati](gruppi-gpqa.md#programmare-un-giro). In [Decisioni](decisioni.md) trovi la ricerca, i motivi di una sospensione e i requisiti per un confronto su domande nuove.

| Dove andare | Cosa verificare |
| --- | --- |
| [GPQA Breve](http://127.0.0.1:5173/#home/ud-round-short/plan/it) ed [Esteso](http://127.0.0.1:5173/#home/ud-round-long/plan/it) | Controlla giro salvato, versioni e controlli. Ogni avvio GPQA richiede un via dedicato. Dopo aver programmato un avvio, le modifiche alla selezione entrano in un giro separato. |
| [Conferma indipendente](http://127.0.0.1:5173/#home/decisions/confirmation/it) | Scegli le versioni per lo [studio da 500 domande](decisioni.md#conferma-indipendente). La selezione GPQA lascia invariate le versioni dello studio. |
| [Benchmark ufficiali](http://127.0.0.1:5173/#home/official/plan/it) | Esamina il pilota proposto, candida le varianti o prenota un orario. La prenotazione lascia libero il modello. |
| [Archivio](http://127.0.0.1:5173/#archivio/it) | Consulta [Future](future-gpqa.md), le prove precedenti su Unsloth e Compact Q8. Ogni confronto conserva il proprio denominatore. |
| [Strumenti → Piani locali](http://127.0.0.1:5173/#home/plans/it) | Modifica bozze separate. Il [percorso per le formule](screening-gpqa.md) usa Compact e il suo registro. |

**Avvio programmato** registra una singola autorizzazione. Per verificare che la generazione sia iniziata, cerca una sessione attiva con progressi recenti. La **Classifica** usa le domande valutate in comune. In **Domande e ragionamento** puoi esaminare la risposta selezionata e la traccia locale. Il voto registrato può essere disponibile anche quando manca la traccia privata.

## Budget di Originale

Il [piano da 128K](../../benchmark/ud-official-128-v1.json) comprende un compito su Originale per ciascuna suite fra Terminal-Bench 4.1, DeepSWE 1.1 e NL2Repo. Il 17 dicembre solo il primo ha ricevuto un voto. [Vedi i costi misurati e il prossimo confronto](calibrazione.md).

| Profilo | Finestra di contesto | Ingresso per turno | Uscita per turno | Token generati in tutti i turni per compito |
| --- | ---: | ---: | ---: | ---: |
| Primo pilota da 128K | 131.072 | 122.880 | 8.192 | 131.072 ciascuno |
| [Pilota precedente](http://127.0.0.1:5173/#home/ud-tasks/it) | 16.384 | 6.144 | 8.192 | 65.536 / 65.536 / 131.072 nell’ordine delle suite |
| [Prova precedente su Coq](../../benchmark/bench-ud-budget-v1.json) | 16.384 | 6.144 | 8.192 | 131.072 solo per Coq |

Un contesto maggiore conserva più storico. Un budget maggiore permette di generare più token nell’arco di più turni. Il limite di **8.192** può ancora interrompere un’azione. Per una nuova prova occorre rivedere il profilo esatto, verificare memoria, tempo e isolamento e ottenere il via. Consulta i [criteri per gli ufficiali](gruppi-gpqa.md#3-valuta-il-passaggio-agli-ufficiali). Un successo nel pilota misura la fattibilità locale sui soli compiti esaminati.

### 4. Calibrare Originale

Apri [Benchmark ufficiali → Piano](http://127.0.0.1:5173/#home/official/plan/it). **Pilota precedente** mostra le [misure del 17 dicembre](../results/2026-12-17.json). Coq ha ottenuto zero, DeepSWE è in pausa senza voto e NL2Repo non è partito. L’[anteprima v2](../../benchmark/ud_calibration.py) mantiene 31 strati Metal e un contesto di 131.072 token. Il limite di ingresso è cambiato rispetto al pilota, quindi serve un nuovo controllo.

| Solo Originale | Ingresso per turno | Uscita per turno | Uscita per compito |
| --- | ---: | ---: | ---: |
| control | 114.688 | 8.192 | 131.072 |
| longer-turn | 114.688 | 16.384 | 131.072 |
| larger-total · sospeso | 114.688 | 16.384 | 262.144 |

Parti da Coq. Confronta i primi due profili a parità di compito, campionatore e sequenza di semi, in ambienti puliti. Registra azioni, interruzioni, storico perso, voti del verificatore, tempo totale, pressione di memoria e swap. Conferma 128K solo se entrambe le prove abbinate hanno misure valide e almeno una ottiene il punteggio pieno. Entrambe devono generare token e consegnare o esaurire il budget di uscita entro il tempo limite. Solo NL2Repo ammette un punteggio parziale.

Manca ancora una velocità misurata con i profili v2 abbinati. Valuta 256K separatamente per ogni compito solo se con il turno più lungo Originale esaurisce 128K senza successo. Servono progressi verificabili e tempo sufficiente, inclusi strumenti e valutazione. A velocità costante, consumare tutti i 256K richiede il doppio del tempo di una prova da 128K esaurita. I limiti locali sono 30.500 s per Coq e 13.000 s per ogni compito di coding. Anche una stima favorevole richiede un controllo dei tempi. Verifica esecutore, memoria e isolamento prima di chiedere il via. Anteprima e prenotazioni lasciano ferme le prove.

### 5. Confrontare su compiti nuovi

Verifica la [conferma indipendente](decisioni.md#conferma-indipendente) di ogni revisione candidata rispetto a Originale e al suo controllo, con validazione e replica su gruppi distinti a entrambi i budget. Distingui i controlli dalle candidate. Redux v2 copre solo la scelta multipla. Per i compiti aperti occorre una verifica separata di compatibilità, con un adattatore dedicato per P119, H39 e H39.1. Anche le candidature manuali seguono questi criteri.

Tutti i dieci compiti della [vecchia riserva](../../benchmark/bench-ud-transfer-v1.json) appartengono al [pilota Compact](../../benchmark/transfer-pilot-v1.json). Escludi l’intero pilota, gli ID sospesi e i compiti di calibrazione anche in assenza di voto. Conta gli ID distinti del [piano pubblico](../../benchmark/transfer-nights-v1.json) per fase, escludendo i blocchi esplorativi. **Nessun compito è certificato per il confronto finale.** L’esecutore attuale non ammette questi nuovi ID.

| Fuori dal pilota precedente, da verificare | Screening | Replica | Totale |
| --- | ---: | ---: | ---: |
| Terminal-Bench | 0 | 0 | 0 |
| DeepSWE | 6 | 22 | 28 |
| NL2Repo | 6 | 92 | 98 |

Per Terminal-Bench servono nuovi compiti. Verifica usi precedenti e compatibilità di ciascun ID. Prima del confronto abbinato fissa per ogni suite il budget minimo verificato, gli ID dei compiti, hardware, contesto, strumenti, tempi limite, valutazione e versioni. Ottieni il via per ogni confronto. Riporta le variazioni di voto e tutti i costi, compresi i tentativi falliti. Lascia visibili le prove senza voto.

### Dopo Giorno zero

**GPQA e il pilota sui compiti usano configurazioni diverse.** [Giorno zero](gruppi-gpqa.md#giorno-zero) carica 37 strati su 42 su Metal con un contesto di 6.144 token. Il [pilota da 128K](../../benchmark/ud_night128.py) verifica nel registro del motore che gli strati siano 31 su 42 e il contesto di 131.072 token. Confronta i tempi a parità di configurazione.

1. **Esamina lo screening.** La [revisione per domanda](../../benchmark/ud_night_review.py) controlla i due gruppi completi e registra guadagni, perdite e primo token diverso rispetto a Originale. Verifica P119 con una simulazione basata su H16.3. Una candidata in attesa di validazione indipendente richiede ancora dati nuovi.
2. **Controlla l’autorizzazione.** Una prenotazione in Home salva solo gli orari. Il passaggio automatico richiede un via separato, valido una sola volta per la finestra di Esteso, le impronte dei due gruppi, il software approvato e la scadenza fissata. Attende la fine di Esteso e richiede accesso esclusivo al modello. Può eseguire solo Originale.
3. **Distingui il controllo di memoria dal voto.** Il primo ingresso verifica che il contesto entri in memoria. Questa prova non ha punteggio. Conta ogni compito solo dopo la verifica. In caso di pausa o controllo fallito, esamina la causa prima di procedere.

### Leggere le stime dei budget precedenti

**Budget** confronta 64K, 128K e 256K token generati in totale per compito. **Esamina turni** mostra le azioni e la traccia locale disponibile.

Una cella misurata riporta tempo trascorso e punteggio. Calcoliamo la velocità solo per prove di Originale valutate che hanno esaurito il budget. Dividiamo il nuovo limite per la velocità complessiva, inclusi strumenti e verifica, per stimare il tempo necessario a usare tutti i token. La consegna può arrivare prima. I limiti locali sono 30.500 secondi per Terminal-Bench e 13.000 per DeepSWE. Se la stima li supera occorre riesaminare il tempo disponibile. Le misure mancanti restano sconosciute.

Il [confronto Coq a 128K](http://127.0.0.1:5173/#home/ud-tasks-128/it) usa un [piano separato](../../benchmark/bench-ud-budget-v1.json) con un solo compito per Originale. Riparte da zero e il prompt mostra il budget residuo. Il pilota precedente conserva i propri risultati e lo stato di pausa. Prima dell’avvio consulta i [controlli per l’operatore](../../benchmark/CONTRACTS.md#original-budget-trial). Valuta 256K solo con progressi osservabili e tempo sufficiente. Cerca il budget minimo con una consegna verificata con successo e confermalo su altri compiti prima di trasferire i candidati GPQA.

## Prima prova su Originale

Per una prima verifica su Unsloth apri [Originale · 12 domande](http://127.0.0.1:5173/#home/baseline/it) o seleziona **original-12**. I piani Compact conservano il loro storico. Il [controllo locale](../../benchmark/bench-baseline-plan.json) usa le prime quattro domande di ciascuna delle categorie matematica, logica e Python della raccolta inglese, in ordine fisso. Il modello vede solo la domanda e le alternative mescolate. Per ogni domanda parte un nuovo processo con ragionamento alto, un solo turno, senza strumenti, fino a 1.024 token generati e 600 secondi inclusi i tempi di caricamento. Il massimo totale è di 12.288 token.

Una risposta valida richiede una sola chiusura del ragionamento, una lettera maiuscola A–D e un arresto naturale. Tieni separati risposte corrette, errori, formato non valido e limiti raggiunti. I tentativi interrotti entrano nel denominatore solo dopo la valutazione. **Ciclo più lungo** misura quanti token consecutivi di ragionamento ripetono esattamente uno schema di 1–16 token almeno otto volte. Zero esclude solo questo tipo di ciclo. Un dato assente resta vuoto. Esamina latenza del primo token, tempo attivo e tempo totale. Queste domande note aiutano a trovare problemi di configurazione. Per misurare la qualità su compiti difficili servono altre prove.

Su un Mac Apple Silicon già configurato con il blocco locale dei benchmark, Clang e Python 3.12, esegui i comandi dalla radice del progetto. Il primo scarica e verifica i [due file Unsloth](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/3260a77d6f04ad2a5b227b1915b6a1d148140fad/UD-IQ3_XXS), il tokenizer compatibile di Qwen e [llama.cpp b13267](https://github.com/ggml-org/llama.cpp/releases/tag/b13267). Servono circa 39 GiB inclusi i 12 GiB di riserva. Il secondo controlla l’installazione senza avviare inferenze.

```sh
python3.12 -B benchmark/prepare_metal.py
uv run --offline --no-project --python 3.12 --with numpy==2.5.5 --with tokenizers==0.23.3 python -B benchmark/bench_runner.py --plan benchmark/bench-baseline-plan.json --check
```

**Verifica e avvia** richiede una conferma separata. Dopo aver esaminato i 12 esiti puoi selezionare **unsloth-01**, una prova Coq indipendente con 65.536 token totali. La finestra da 16.384 token ospita fino a 6.144 token in ingresso e 8.192 generati per turno. Le [impostazioni](../../benchmark/bench-ud-v1.json) seguono la [guida Unsloth](https://unsloth.ai/docs/models/qwen4) per leggere la tabella degli embedding su richiesta via CPU. Temperatura 1, top-k 20, top-p 0,95. Il seed riparte da 74112 per domanda e aumenta di uno a ogni turno. Con la migrazione cambiano insieme pesi, motore e campionamento. Per attribuire un cambiamento nelle ripetizioni occorre isolare ciascun fattore. Le nuove modifiche Q6_K richiedono calibrazione e approvazione dedicate.

## GPQA su Unsloth

Per i nuovi giri segui la [guida ai gruppi GPQA](gruppi-gpqa.md). Il [piano iniziale di Breve](../../benchmark/bench-ud-round-v1.json) fissa gli ingressi e le versioni supportate. L’[esecutore dei gruppi](../../benchmark/ud_group.py) verifica ogni successiva revisione salvata rispetto a queste identità. Le serie precedenti descritte qui sotto forniscono lo storico. Il riuso di una misura lascia invariato il conteggio delle prove.

[Originale](http://127.0.0.1:5173/#home/ud-gpqa/it) e [confronto a coppie](http://127.0.0.1:5173/#home/ud-study/it) conservano registri separati. Il [piano di Originale, revisione 2](../../benchmark/bench-ud-gpqa-fit.json) usa 31 strati su Metal, un microbatch di 128 e un contesto di 6.144 token. Le domande provengono da GPQA Extended e sono diverse nei due gruppi. Breve ne contiene 11 con un massimo di 1.024 token generati ciascuna. Esteso ne contiene 20 con un massimo di 4.096. Ogni versione usa gli stessi input, seme e regole di valutazione. Rispetto alle prove Compact sono cambiati anche il motore e il campionamento. Il confronto non isola l’effetto della quantizzazione.

- **Controlla le ripetizioni.** Oltre al contatore di schemi brevi, il confronto cerca almeno tre copie esatte che coprano almeno 128 token di ragionamento, anche con periodi lunghi. Una scansione pulita può comunque lasciar passare lo stesso pensiero riformulato.
- **Confronta le risposte.** Il [primo confronto Q6_K](../../benchmark/bench-ud-series-v1.json) riusa i 31 risultati verificati di Originale e prevede fino a 93 risposte nuove. H1 mette in contrasto le righe di chiusura e apertura. H2 scala la riga di chiusura originale fino alla norma di H1. H3 combina in parti uguali le due modifiche decodificate. Una cella vuota indica che manca la valutazione. Confronta i costi solo a parità di domanda.
- **Leggi lo screening di sviluppo separatamente.** Usiamo prefissi fissi di altre sei domande. Il supporto conta le posizioni in cui la chiusura supera i filtri top-20 e top-p 0,95. La probabilità iniziale stima la possibilità di chiudere entro le prime 80 posizioni lungo quei prefissi. Durante la generazione il percorso può cambiare. Una lettura forzata, una riga duplicata o un meccanismo indisponibile non assegnano punti GPQA.
- **Controlla il campionamento forzato.** L’[analisi di r1](estrazioni-ud.md) conferma 35 prefissi fissi su 36 prima di qualsiasi sostituzione. Ogni ramo forzato riparte dalla stessa sequenza casuale. Questo limita le conclusioni sulla calibrazione di H16.2, H16.3, H29 e H37. Tieni separati gli esiti delle risposte generate naturalmente su GPQA.
- **Distingui la scelta dal formato.** A Originale completato, `python3.12 -B benchmark/ud_choice.py` cerca una risposta isolata sulla prima riga dopo una singola chiusura del ragionamento e una fine naturale. Aggiungi `--paired` dopo l’avvio del confronto. Puoi usare anche `--dashboard DIGEST` con il digest di sviluppo per salvare solo i conteggi locali in **Scelta e formato**. Le risposte esaminate possono essere meno di quelle già valutate in diretta. Il controllo segnala dichiarazioni esplicite discordanti nelle righe successive e lascia irrisolti i casi ambigui. I punteggi e la selezione restano invariati. La regola è nata dopo avere visto risposte invalide e va verificata su nuovi casi.
- **Controlla l’alternativa prima della verifica.** `python3.12 -B benchmark/ud_selectors.py --development DIGEST` ripete la selezione di H33.1, H33.3, H33.4, H33-Top2 e H36 su sei chiusure forzate per domanda di sviluppo. Conta sia le scelte errate per cui viene proposta l’alternativa corretta sia le corrette messe in discussione. I prefissi sono condivisi e la soglia H36 è calibrata sugli stessi dati. Restano da verificare il cambio di risposta e il risparmio di tempo.
- **Escludi una domanda di sviluppo.** `python3.12 -B benchmark/ud_folds.py --development DIGEST` ricalibra le sequenze compatibili su cinque domande e misura la sesta. La concordanza confronta, a parità di domanda, la probabilità di chiusura nei punti con risposta forzata corretta ed errata. Un pareggio vale mezzo punto. La media comprende solo le domande con entrambi gli esiti. La verifica resta esplorativa perché le sei domande hanno orientato scelte precedenti.
- **Valuta il passaggio alle prove successive.** Il [piano](../../benchmark/bench-ud-transfer-v1.json) richiede entrambi i gruppi completi per ogni candidato, zero corrette perse, nessuna nuova risposta errata o invalida e nessun ciclo lungo. In ciascun gruppo servono risparmi di almeno il 15% sia sui token di ragionamento sia sui token generati totali e del 10% sul tempo attivo. I tre compiti proposti costituiscono un pilot locale tratto dalle suite ufficiali. Prima dell’avvio occorre verificare contesto e isolamento e ottenere il via dell’operatore.

### Selezione precedente di sette varianti e pilota sui compiti

[Home](http://127.0.0.1:5173/#home/live/it) rimanda alla fase attiva. [Selezione GPQA](http://127.0.0.1:5173/#home/ud-all/it) conserva i 124 risultati verificati di Originale e H1–H3 con gli stessi indici. La [revisione 2](../../benchmark/bench-ud-series-v2.json) aggiunge 124 prove per H16.3 (equilibrio temporale), H37 (chiusura statica adattata), H16.2 (protezione del prompt) e H29 (margine robusto di chiusura). Ciascuna usa una diversa riga di chiusura Q6_K su Unsloth. In totale sono **248 prove**. Il primo confronto resta consultabile in [Archivio](http://127.0.0.1:5173/#archivio/it). Il carico della macchina può influire sui tempi delle diverse fasi.

L’[anteprima dei compiti](http://127.0.0.1:5173/#home/ud-tasks/it) mostra Originale fino alla verifica di tutti i risultati GPQA. L’operatore può autorizzare un singolo passaggio legato alla sessione attiva, ai compiti e ai criteri indicati. La coda attende il completamento e l’accesso esclusivo al modello. Una pausa, un cambio di sessione, un controllo di sicurezza fallito o un ciclo lungo rilevato bloccano il passaggio. Al pilot separato partecipano Originale e le varianti che rispettano tutte le soglie in **entrambi** i gruppi. Se nessuna si qualifica, prosegue solo Originale. Il pilot usa un compito per ciascuna suite, Terminal-Bench 4.1, DeepSWE 1.1 e NL2Repo, con budget cumulativi di 65.536, 65.536 e 131.072 token generati. Queste prove locali non permettono di assegnare un punteggio sulle suite complete.

### Riprendere un pilot già pianificato

Questi passaggi valgono soltanto per il precedente pilota v6. Una prenotazione nel piano ufficiale attuale non ha un processo da riprendere.

Il [supervisore dei compiti](../../benchmark/ud_live_tasks.py) può ripetere una preparazione fallita prima della richiesta del primo processo o riprendere un pilot sospeso. Ricontrolla le tracce GPQA, la selezione, la versione dell’esecutore e il piano originali. Il [controllo in tempo reale](../../benchmark/transfer_sandbox_live.py) legge la pressione della memoria prima di ogni macchina isolata. Se la lettura manca o segnala pressione critica, l’avvio si ferma. Prima della valutazione devono riuscire le prove su tre macchine con dati sintetici e il controllo del contesto da 6.144 token.

`python3.12 -B benchmark/ud_live_tasks.py --deadline UNIX_SECONDS` verifica le ricevute private senza avviare inferenze. Solo dopo l’autorizzazione dell’operatore, ripeti con la stessa scadenza assoluta e `--approve DIGEST` usando l’impronta restituita. Il supervisore ottiene il blocco esclusivo e salva la sessione precedente e le impronte dei due sorgenti in una ricevuta privata separata. Chiede la pausa 20 secondi prima della scadenza per consentire l’arresto del processo. Una nuova autorizzazione conserva i risultati valutati e può far ripartire un tentativo interrotto. Una pausa non assegna alcun punteggio.

## Confronti Compact

Le istruzioni di configurazione e avvio che seguono riguardano l’[editor Compact](http://127.0.0.1:5173/#home/plans/it). Le sue righe Q8 richiedono il motore originale. Per il confronto Q6_K su Unsloth segui la [guida ai gruppi GPQA](gruppi-gpqa.md).

**Ipotesi incluse** indica le modifiche previste nella revisione corrente. **Solo Originale** significa che il piano misura il riferimento. Usa **Scegli ipotesi** e **Salva piano** per creare una revisione di confronto. Ogni ipotesi inclusa riceve le stesse prove e gli stessi budget di Originale.

In **Configura piano** scegli prove, budget e versioni. Il browser conserva separatamente le revisioni. Esporta il piano in JSON per trasferirlo su un altro browser. L’importazione controlla l’impronta del piano, il catalogo delle prove e il registro delle versioni. L’impronta identifica il contenuto. L’avvio richiede un’autorizzazione separata.

## Aggiungere un’ipotesi registrata

In **Scegli ipotesi** apri **Aggiungi dal registro**, cerca un codice o un nome e seleziona la modifica. Puoi anche scegliere **Aggiungi alla bozza** dalla scheda di un’ipotesi compatibile, per esempio [H29](http://127.0.0.1:5173/#hypotheses/H29/it). Controlla il numero di prove e salva. Con i tre compiti del pilota, Originale, H29 e H31.4 danno nove prove. Aprire il link lascia invariato il piano salvato.

H37 e H16.3 sono le candidate iniziali. H29, H31.4, H16.1, H16.2, H25.3-E, H25.3-L, H31 e H31.1 sono opzioni sperimentali. Ciascuna ha una riga Q8 statica registrata. H33.1 è visibile per il solo confronto GPQA. Verifica due risposte A–D in entrambi gli ordini. I compiti che richiedono file hanno bisogno di un protocollo diverso.

Le nuove revisioni Compact usano il [registro v3](../../benchmark/bench-registry-v1.json). Quelle v2 conservano selezioni e impronte originali. La disponibilità è indipendente dai risultati sui nuovi compiti. Il salvataggio lascia le prove ferme.

**Nuova proposta** salva localmente un’ipotesi o un nuovo benchmark. Indica il meccanismo, il riferimento, il controllo e il risultato che smentirebbe l’idea. Conserva revisione e riferimenti alle proposte precedenti nello scambio JSON. Per ammettere una proposta nel registro eseguibile servono revisione, implementazione supportata, dati locali e valutazione isolata. Evita credenziali o testi privati nelle proposte.

Scegli una [vista del Lab](ipotesi.md#contratto-del-lab) per ogni nuova ipotesi. Dopo il salvataggio, **Apri nel Lab** mostra lo schema o permette di variare le stime. Il contratto della vista resta separato dal piano eseguibile.

## Da uno studio a una proposta

1. Apri **Idee e prove** in **Piani locali**. Scegli due metodi da affiancare a Originale e seleziona Breve o Esteso. La tabella affianca alle descrizioni dell’[edizione pubblica](../../public/docs/catalog.json) i risultati GPQA in archivio, inclusi i supplementi successivi. Ogni confronto considera le stesse domande del gruppo. Un trattino indica un dato assente o non applicabile.
2. Nella scheda [H37](http://127.0.0.1:5173/#hypotheses/H37/it) confronta GPQA Esteso con Originale. Le sei corrette in più vengono da risposte incomplete o non valide. Nessuna risposta esplicitamente errata è diventata corretta. Sono comparse anche dieci nuove errate. Leggi questi conteggi prima di valutare il risparmio di token.
3. In [Ricerca e fonti](http://127.0.0.1:5173/#hypotheses/research/stratedit/it) cerca per titolo, autore o codice esatto. [StratEdit](https://arxiv.org/abs/2612.04220) suggerisce di studiare come modificare la chiusura del ragionamento. Qwentum misura separatamente l’intervento su una singola riga. **Esporta elenco** scarica in Markdown le note filtrate. L’anno indica la prima versione su arXiv.
4. **Proposta da questa fonte** riporta il link dello studio nella nuova idea. **Crea proposta locale** sulla scheda di catalogo riprende anche l’origine e i campi disponibili. Per esempio, [P103](http://127.0.0.1:5173/#home/propose/P103/it) eredita da P103.v1 il riferimento H37, il controllo e la previsione. Prima di salvare, verifica la modifica proposta, fissa una soglia misurabile e indica cosa smentirebbe l’ipotesi.
5. Ritrovi le bozze in **Proposte** nella stessa scheda del browser. Le revisioni salvate restano nel profilo del browser. Esporta il JSON per condividerle. Per modificare il piano usa la configurazione. L’avvio richiede una conferma separata dell’operatore.

Le [note bibliografiche](../../src/science/sources.js) collegano le fonti primarie agli ID esatti del catalogo. Si aggiornano separatamente dall’edizione congelata. Verifica le nuove fonti con `node --test src/science/*.test.js`.

## Leggere il budget

La tabella seguente descrive il **pilota storico Compact** [night-01](../../benchmark/bench-tonight-v2.json). Per le impostazioni attuali da 128K consulta il [budget di Originale](#budget-di-originale). Ogni prova riparte da un ambiente pulito. I limiti sono esplorativi per il nostro agente con High e decodifica greedy. Il campione e il metodo di valutazione differiscono dai benchmark pubblicati.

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
