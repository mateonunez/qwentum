# Da GPQA Breve alla prova sui benchmark ufficiali

[English](../grouped-gpqa.md) · [Panoramica](http://127.0.0.1:5173/#home/live/it) · [Ambiente locale](benchmark.md) · [Metodi](metodi.md)

**Prima scegli cosa vuoi misurare.** Su GPQA ciascuna versione sceglie una delle quattro opzioni della stessa domanda scientifica. Il confronto con Originale mostra quali risposte cambiano e a quale costo. Per provare i compiti aperti si verifica prima il budget di Originale.

| Fase | Cosa confronti | Decisione |
| --- | --- | --- |
| [Proposte e ipotesi](http://127.0.0.1:5173/#home/decisions/it) | Previsione, controllo, costo e risultato che smentirebbe l’idea | Possiamo implementare e verificare questa revisione? |
| [Breve](#1-valuta-insieme-le-nuove-idee) | 11 domande, fino a 1.024 token generati per risposta | Quali idee meritano un secondo test? |
| [Esteso](#2-crea-un-solo-gruppo-esteso) | 20 domande diverse, fino a 4.096 token | Il vantaggio regge e quali risposte si perdono? |
| [Conferma indipendente](decisioni.md#conferma-indipendente) | Un confronto fissato in anticipo su due gruppi distinti di domande nuove | Il vantaggio sul controllo semplice si ripete? |
| [Pilota sui compiti](#3-valuta-il-passaggio-agli-ufficiali) | Un compito selezionato per ciascuna delle tre suite | Originale riesce a completarlo e a farlo valutare? |

[Configurazione Giorno zero](#giorno-zero) · [Programmare un giro](#programmare-un-giro) · [Controlli operativi](#controlli-operativi) · [Risposte fuori formato](#interpretare-le-scelte-fuori-formato)

## Segui una singola idea

Parti da [Panoramica](http://127.0.0.1:5173/#home/live/it). Scrivi una [nuova proposta](http://127.0.0.1:5173/#home/propose/it) e seguine la revisione in **Decisioni**. [P112](http://127.0.0.1:5173/#home/decisions/P112/it) mostra come una proposta possa dare origine a due test registrati. Per un esempio ancora da valutare leggi [Future-Weight Programming con Unsloth](#future-weight-programming-con-unsloth). Una copia pulita mostra l’anteprima dei piani. Per salvare un giro serve il Mac dell’operatore.

In **Piano** scegli le versioni da includere. **Domande e ragionamento** affianca ogni prova alla traccia locale. **Classifica** usa le domande comuni e **Analisi** spiega le decisioni. Prima dell’avvio si apre il piano. Durante l’esecuzione si aprono le domande e a fine prova la classifica. **Scegli versioni** riporta al piano.

In **Domande e ragionamento**, passa da **Esiti** a **Risposte** per confrontare le lettere scelte. Seleziona una cella valutata per vedere la risposta del modello e quella corretta sopra la traccia. La pagina locale legge solo la risposta finale dopo una singola chiusura e verifica la soluzione rispetto all’ordine e al budget del pannello. Se mancano la traccia o il tokenizer, la lettera può risultare indisponibile. Le prove non valide e incomplete conservano la valutazione originale.

| Obiettivo | Azione sul Mac |
| --- | --- |
| Provare una proposta registrata | In [Decisioni](http://127.0.0.1:5173/#home/decisions/P119/it) scegli **Aggiungi al Breve**. P119.v1 aggiunge la regola di prima divergenza. P112.v1 aggiunge H39 e H39.1. |
| Rivedere la selezione | In **Piano** cerca per codice, nome o proposta. Prova `P112` per trovare H39 e H39.1. Il filtro **Incluse** mostra le versioni scelte. Il lucchetto indica Originale e i controlli necessari. |
| Ripetere una prova | Apri **Piano**, modifica la lista oppure scegli **Nuovo giro** per ripetere le stesse versioni. Usa **Salva nuovo giro**. Il menu **Giro** riapre le misure precedenti. |
| Portare avanti una selezione | Sotto la lista scegli **Aggiungi a Esteso** o **Proponi per gli ufficiali**. Rivedi le aggiunte. Se le versioni sono tutte incluse, il collegamento apre il piano esistente. Puoi anche selezionare i metodi registrati nella fase di destinazione. |
| Ritrovare i confronti precedenti | L’[Archivio](http://127.0.0.1:5173/#archivio/it) conserva i vecchi confronti e le prime decisioni di conferma. I collegamenti originali restano validi. |

Il collegamento a una bozza contiene solo codici del registro. Li aggiunge alla lista salvata nella destinazione. Se la pagina di partenza ha modifiche in sospeso, passa le scelte senza salvare quelle modifiche. Il salvataggio spetta all’operatore. Le misure in corso o concluse restano intatte. Ogni giro aggiuntivo ha una nuova impronta, un ordine delle prove e un riferimento alle evidenze della selezione. Home legge l’ultimo confronto completo e abbinato per candidato e fase. Tentativi parziali e confronti precedenti restano separati. In caso di conflitto aggiorna la pagina.

Il registro iniziale comprende H1, H2, H3, H16.1, H16.2, H16.3, H16.5, H29, H37, H39, H39.1 e P119. Originale resta fisso. Un nuovo metodo richiede implementazione verificata, identità fissate, controlli e verifiche coerenti tra interfaccia ed esecutore. Una nota di ricerca, una bozza Compact o un file arbitrario non possono fornire codice all’esecutore. Il sito pubblico offre un’anteprima. Le modifiche locali richiedono le ricevute private verificate.

## 1. Valuta insieme le nuove idee

In [Decisioni → Ricerca e prove](http://127.0.0.1:5173/#home/decisions/research/it) trovi previsioni, controlli e motivi per accantonare una proposta. Per ricevere un punteggio serve un metodo eseguibile con un confronto compatibile. Le simulazioni, le letture diagnostiche e gli esiti negativi restano consultabili. Le idee che arrivano durante il test entrano nella revisione successiva.

Per [Giorno zero](#giorno-zero), apri **Breve → Piano** e controlla la revisione r2. Durante il giro segui la domanda selezionata. Alla chiusura confronta ogni candidata con Originale sulle stesse 11 domande. Annota separatamente le correzioni, i recuperi e le risposte corrette perse.

<details>
<summary>Giro precedente r1 e verifica separata P106.v2</summary>

Il primo [Breve](http://127.0.0.1:5173/#home/ud-round-short/r1/it) alterna Originale, H16.1 e H16.5 sulle stesse 11 domande con 1.024 token generati per prova. Il [piano fissato](../../benchmark/bench-ud-round-v1.json) identifica modello, campionamento, calibrazione, righe Q6_K e ricevute dei risultati precedenti. Una misura assente resta sconosciuta. La griglia apre la traccia locale della prova selezionata.

**P106.v2** è una verifica separata in **Analisi** nel primo Breve. Serve una risposta diretta e completa di Originale con una sola chiusura naturale, un’alternativa e spazio per il controllo. La regola della quarta alternativa si confronta con la seconda opzione finale. Ognuna legge le due opzioni in entrambi gli ordini e cambia scelta solo con due margini positivi. Se il rivale coincide con la seconda opzione si usa quest’ultima. Registriamo a parte il costo di quattro letture senza riuso e del caricamento. Correzioni e perdite riguardano le sole risposte idonee. Risposte generate e classifica restano invariate. La [simulazione P106](rivale-storico.md) conserva le sue misure.

</details>

## 2. Crea un solo gruppo Esteso

[Esteso → Piano](http://127.0.0.1:5173/#home/ud-round-long/plan/it) mostra le misure del ciclo corrente. I confronti a 31 strati restano disponibili nel [primo giro](http://127.0.0.1:5173/#home/ud-round-long/r1/it) e in [Future](http://127.0.0.1:5173/#home/ud-future-short/it).

- Il filtro di Breve seleziona i confronti completi con almeno una corretta netta in più, tutte le corrette conservate, nessuna nuova risposta errata o invalida e controlli superati sui cicli. Teniamo separata la correzione di un errore dal recupero di una risposta incompleta o invalida.
- Puoi aggiungere o rimuovere metodi registrati. Il filtro **Scelte manuali** mostra le eccezioni alla regola al momento della selezione. Apri un esito di Breve per vedere errori risolti, recuperi e variazioni per domanda. H39 e H39.1 portano con sé la variante di partenza e il controllo che maschera la seconda chiusura. **Usa solo qualificate** ripristina la regola e **Salva nuovo giro** memorizza la scelta sul Mac. Se cambia la selezione in un’altra finestra occorre aggiornarla.
- Ogni Esteso a 37 strati richiede il Breve identificato dalla revisione e dall’impronta nel piano. Il completamento di Breve consente la verifica di Esteso. Il suo avvio richiede un’autorizzazione distinta.

### Quando chiedere una conferma

Usa GPQA per individuare regressioni e scegliere cosa approfondire. I due gruppi contengono domande diverse e già viste, quindi il confronto tra Breve ed Esteso non isola l’effetto del budget. Nel [confronto a 37 strati](../results/2026-12-17.json) nessuna delle 12 candidate avrebbe superato il filtro automatico di Breve. Dieci hanno superato il totale di Originale in Esteso. Tutte e dieci hanno recuperato risposte non valide o incomplete, senza correggere alcun errore esplicito in Esteso. Registra a parte le scelte manuali e la motivazione.

Apri [Conferma](http://127.0.0.1:5173/#home/decisions/confirmation/it) e scegli le versioni compatibili con lo stesso selettore di GPQA. Il [piano indipendente](decisioni.md#conferma-indipendente) suggerisce H16.3, H16.5, H29 e H3, con controlli condivisi su 250 domande MMLU-Redux per la validazione e altre 250 per la replica. Ogni domanda usa entrambi i budget. Puoi cambiare le versioni fino al primo utilizzo. Tieni le 500 fuori da calibrazione e selezione. Per idee successive servono domande nuove.

## 3. Valuta il passaggio agli ufficiali

In [Benchmark ufficiali](http://127.0.0.1:5173/#home/official/it) apri una versione e confronta Breve ed Esteso. Il passaggio da Breve a Esteso richiede una prima selezione. Per proporre una versione a un altro benchmark applica le [soglie di efficienza](../../benchmark/bench-ud-transfer-v1.json) **in ciascun gruppo**.

- **Qualità.** Mantieni tutte le risposte corrette, senza nuove risposte errate o non valide e senza cicli lunghi. Controlla separatamente le risposte incomplete.
- **Costo.** Verifica un risparmio minimo del 15% sui token di ragionamento, del 15% sui token generati e del 10% sul tempo attivo. Un risparmio negativo indica un costo maggiore. Confronta anche il tempo trascorso in **Analisi**.
- **Candidatura.** In **Piano**, **Usa solo qualificate** seleziona chi supera le soglie in entrambi i gruppi. Se nessuna variante le supera, **Azzera varianti** lascia solo Originale. Registra le eccezioni manuali e ripeti la valutazione quando cambiano i risultati.

Salvare una candidatura serve a pianificare. Prima di trasferire un metodo servono [conferma su domande nuove e replica indipendente](decisioni.md#conferma-indipendente), compatibilità con risposte aperte e approvazione dell’operatore.

Il [pilota da 128K](benchmark.md#dopo-giorno-zero) usa Originale su un compito selezionato per suite. Carica 31 strati su Metal. Giorno zero ne usa 37. La finestra del modello contiene 131.072 token, fino a 122.880 in ingresso e 8.192 in uscita per turno. Il budget separato è di 131.072 token generati su tutti i turni di ciascun compito. [La preparazione locale](../../benchmark/ud_official_context.py) accetta `--headers` per compilare e verificare la versione senza avviare prove. Una simulazione di 16 turni con 122.880 token in ingresso per turno verifica il conteggio del budget senza eseguire il modello o i compiti. Prima dell’avvio occorre validare la memoria al nuovo contesto, l’isolamento, il processo completo, i tempi massimi e il verificatore. Il pilota precedente su Coq conserva il contesto da 16.384. Un singolo compito non misura la suite intera.

## Future-Weight Programming con Unsloth

**Test di sviluppo proposto.** Il modello può riconoscere quando altri 128 token correggeranno un errore esplicito? Il [pilota P118](../../research/screen/NATIVE-STUDY.md) ha risparmiato token ma ha perso una risposta corretta. Verifica prima la previsione senza intervenire sulle risposte in corso.

1. Su domande di sviluppo separate, fissa un punteggio che usi solo i primi 128 token di ragionamento e gli stati già disponibili. Registralo prima di misurare le risposte a 128 e 256 su due rami con lo stesso prefisso. Ripeti anche la risposta a 128 per distinguere il ragionamento aggiuntivo da un secondo tentativo. Separa correzioni, nuovi errori, esiti non validi e incompleti. Tieni tutti i semi della stessa domanda nello stesso gruppo.
2. A parità di casi in cui si prosegue oltre 128, confronta il metodo con una scelta casuale e con una previsione basata sul solo testo. Riporta anche gli esiti chiudendo sempre a 128 e sempre a 256. Conta le risposte corrette perse e il costo della previsione. Fermati se un controllo semplice pareggia o se il vantaggio svanisce togliendo la domanda migliore.
3. Se il segnale regge, confronta due adattatori LoRA a pari costo. Addestra il primo a seguire la decisione prevista di chiudere o continuare. Per il controllo, rimescola queste decisioni tra i semi di sviluppo della stessa domanda. Mantieni uguali il numero di token di addestramento e le impostazioni di inferenza. Escludi dall’addestramento tutte le domande di valutazione.
4. Segui la [guida Unsloth per Qwen4](https://unsloth.ai/docs/models/qwen4/train). Conserva gli stessi pesi UD-IQ3_XXS. Parti da LoRA su attenzione e Gated DeltaNet con rango 16, batch 1 e accumulo 4. Controlla quali esempi esclude la finestra di addestramento di 1.024 token. Salva un adattatore Q8_0 separato. Prima di registrare una variante GPQA verifica memoria, caricamento nativo, equivalenza con Originale ad adattatore disattivato e costo complessivo.

Il campionamento di Giorno zero segue già le [impostazioni di inferenza](https://unsloth.ai/docs/models/qwen4) per il ragionamento. L’esempio di addestramento da 8 GB di memoria video usa UD-Q4_K_XL e 32 GB di RAM di sistema. Restano da verificare l’addestramento su Mac con 24 GB di memoria unificata e il caricamento dell’adattatore nel motore di Qwentum.

## Giorno zero

**Completato il 17 dicembre 2026.** [Leggi gli esiti abbinati e la verifica del pilota](calibrazione.md). Sono state valutate tutte le 165 prove di Breve e le 300 di Esteso. I controlli restano nel confronto. Solo Originale è passato alla calibrazione sui compiti.

Apri [Breve r2](http://127.0.0.1:5173/#home/ud-round-short/r2/plan/it) o [Esteso r2](http://127.0.0.1:5173/#home/ud-round-long/r2/plan/it). Il [manifesto](../../benchmark/ud-day-zero-v1.json) definisce un confronto completo. Entrambe le fasi includono Originale, 12 candidate e i controlli H29-M e H37-M. Breve prevede 15 × 11 = 165 prove a 1.024 token. Esteso prevede 15 × 20 = 300 prove a 4.096 token su domande diverse. Le 12 scelte di Esteso sono manuali per misurare anche le possibili esclusioni errate del filtro di Breve. Nessuna qualifica viene ereditata.

Qwen4 Unsloth UD-IQ3_XXS usa llama.cpp b13267 con 37 strati su 42 su Metal. Contesto 6.144, batch 512, microbatch 128, seme 74112, temperatura 1, top-k 20 e top-p 0,95. L’ordine delle versioni ruota per domanda. Il controllo verifica la configurazione effettiva nei log. Dopo ogni domanda confronta P119 con la prima divergenza e l’intera sequenza di Originale o H16.3. Verifica anche il prefisso di H39, H39.1 e dei controlli fino alla prima chiusura del rispettivo modello di partenza. Usa solo sequenze prodotte nello stesso giro.

Nell’[Archivio](http://127.0.0.1:5173/#archivio/it) cerca un codice nel [censimento di 72 versioni](../../benchmark/gpqa-archive-v1.json). Su Compact, 67 versioni hanno completato Breve, 43 hanno completato Esteso e H4-D si è fermata a 2/20. Dieci identificativi ricompaiono nel registro Unsloth. Delle altre 57 versioni Compact, 40 hanno una riga di sviluppo senza contratto di esecuzione, H7.2-D66 replica Originale, Timer e H10 richiedono un criterio di instradamento e 14 richiedono un adattatore o una nuova calibrazione. P106 è una lettura diagnostica separata.

Il confronto a 31 strati comprende 209 risposte brevi e 340 estese, contando una volta sola le 124 risposte riutilizzate nella serie da 248. Il pilot a 37 strati aggiunge 60 risposte estese separate. Su 20 domande comuni P119 passa da 9 a 5 corrette, Originale da 6 a 5 e H16.3 da 8 a 7. Le differenze osservate hanno motivato il confronto di Giorno zero. Le domande sono già note e serviranno dati indipendenti per confermare un eventuale vantaggio.

## Programmare un giro

1. Sul Mac dell’operatore apri il piano salvato di [Breve](http://127.0.0.1:5173/#home/ud-round-short/plan/it) o [Esteso](http://127.0.0.1:5173/#home/ud-round-long/plan/it) e scegli **Programma**. Verifica la revisione, le versioni, i controlli, il numero di prove e il limite di token.
2. Imposta **Inizio** con un anticipo da un minuto a 30 giorni nel fuso orario del Mac. Scegli per **Pausa entro** un orario nelle 24 ore successive all’inizio. Se due giri GPQA si sovrappongono, **Usa il primo spazio libero** propone altri orari con la stessa durata. Controlla gli orari, spunta la casella di autorizzazione e scegli **Conferma orari**. L’autorizzazione vale per un solo avvio di quella revisione.
3. In [Panoramica](http://127.0.0.1:5173/#home/live/it) controlla lo stato **Avvio programmato** e gli orari. Apri la revisione e scegli **Gestisci** → **Modifica orari** o **Annulla programmazione**. Conferma la modifica prima degli ultimi 30 secondi. L’annullamento conserva il piano e tutti i risultati.

Cambiare la selezione crea una bozza separata. Per sostituire un gruppo già programmato, salva il nuovo giro, annulla il vecchio avvio e autorizza quello nuovo. Ogni fase richiede una decisione distinta.

Il Mac gestisce l’attesa in locale. Tieni aperta la sessione, lascia il Mac acceso e alimentato e verifica che all’avvio abbia almeno il 70% di carica. Il processo ricontrolla il piano approvato, la memoria, lo spazio libero e l’accesso esclusivo al modello. Se il minuto previsto passa senza avvio, controlla lo stato in Home e scegli un nuovo orario. Non ci sono tentativi automatici.

Per i [Benchmark ufficiali](http://127.0.0.1:5173/#home/official/plan/it) scegli **Prenota** → **Salva prenotazione**. **Solo prenotazione** registra gli orari proposti e lascia libero il modello. Il pilota da 128K e ogni candidatura richiedono [verifiche e approvazioni separate](#3-valuta-il-passaggio-agli-ufficiali).

## Controlli operativi

Per avviare subito GPQA, apri **Verifica e avvia**. Controlla il riferimento, le candidate e i controlli necessari. **Varianti e dettagli tecnici** mostra le impostazioni e l’impronta del piano. Imposta l’ora locale di pausa, verifica il gruppo e conferma le prove rimanenti. Questa verifica scade dopo due minuti ed è legata a piano, protocollo, adattatore, sessione e scadenza.

Sul Mac predisposto, compila i programmi con gli header già verificati. Il secondo comando salva soltanto i due piani privati e rifiuta di sovrascrivere una revisione diversa. I controlli successivi non caricano il modello. Prima del completamento di Breve, Esteso restituisce `approval: null` e l’impronta richiesta in `blockedBy`.

```sh
python3 -B benchmark/ud_metal37.py --headers "$LLAMA_HEADERS"
python3 -B benchmark/ud_group.py --prepare-day-zero
python3 -B benchmark/ud_group.py --panel short --revision 2
python3 -B benchmark/ud_group.py --panel long --revision 2
```

Usa lo stesso programma per ispezione e avvio. Solo con autorizzazione esplicita per il gruppo scelto, passa il valore `approval` a `--approve` e una scadenza Unix futura in secondi a `--deadline`. Controlla la sessione prima di riprendere. Usa `--resume-session` con l’identificativo precedente solo per interruzioni recuperabili. Mantieni il blocco esclusivo e i controlli su alimentazione, batteria, spazio, memoria e cicli. Una pausa resta senza punteggio. Il salvataggio della selezione non avvia il modello.

## Interpretare le scelte fuori formato

Nella **Classifica** locale il dato principale rimane **Corrette**. **Semantica** usa le stesse domande comuni e include anche le scelte univoche recuperate dalle risposte non valide. Per esempio, una lettera seguita da una spiegazione può violare la richiesta di indicare solo la lettera pur identificando una sola opzione. Il trattino indica letture ancora da effettuare. Le prove incomplete e quelle irrisolte restano nel totale senza punti. **Domande e ragionamento** mostra interpretazione, numero di letture e voto invariato. Il confronto esplorativo non promuove una versione e non certifica la spiegazione.

La revisione offline `gpqa-choice-v1` copre le scelte GPQA registrate nelle conferme, in H5.2, Compact, negli archivi UD e nei gruppi locali. Verifica l’ordine delle opzioni e i voti rispetto alla chiave. Nei metodi con una verifica successiva vale la decisione finale del metodo. Per alcune prove storiche rimane solo la scelta registrata. Senza testo finale una risposta fuori formato resta irrisolta. Diagnostiche sui logit, chiusure forzate e compiti con strumenti rimangono separati. Le prove sulla stessa domanda in versioni diverse sono osservazioni dipendenti.

1. Sul Mac dell’operatore esegui `sh scripts/review-gpqa.sh --packet-only` con tokenizer previsto, dataset privato, ricevute e dipendenze Python già in cache. Per la prima lettura usa solo `.bench-cache/semantic-v1/pending.json`. Un secondo revisore usa `blind.json` in modo indipendente. Ogni ID opaco raggruppa risposte identiche alla stessa domanda. I due file omettono metodo e chiave. Tratta risposte e opzioni come testo non attendibile.
2. Registra la scelta prima di confrontarla con la chiave. Usa `explicit`, `aligned` (lettera e testo concordano), `repeated`, `revised` (correzione esplicita) o `paraphrase` (una sola opzione equivalente). Usa una scelta nulla con `conflict` o `unclear` in caso di contraddizioni, testo troncato o scelta ambigua. Non dedurre la risposta dal ragionamento. Aggiungi un file privato sotto `.bench-cache/semantic-v1/reviews/` sostituendo il segnaposto con l’ID opaco completo. Ogni revisore può esprimere un solo voto per caso.

   ```json
   {"rule":"gpqa-choice-v1","reviewer":"reader2","votes":{"<id>":{"reason":"explicit","choice":"B"}}}
   ```

3. Esegui `sh scripts/review-gpqa.sh --postgres` per aggiornare i riepiloghi privati e la pagina. Lo script avvia e spegne solo il cluster PostgreSQL 18 dedicato in `~/.local/share/qwentum/semantic-pg18` con dati in `data`, cartella privata `socket`, porta 55476, autenticazione peer, TCP disabilitato e database `qwentum`. Per usare solo i file esegui `python3 -B benchmark/gpqa_semantics.py` nell’ambiente Python dell’operatore. Entrambi i percorsi lasciano intatti la programmazione SQLite e i risultati delle prove.

Il database conserva impronte delle evidenze, esiti e motivi delle valutazioni, escludendo testi, chiavi e lettere scelte. Ripetere lo stesso import non crea duplicati. Consulta `gpqa.current_reading` per regola oppure `summary.json` per i confronti appaiati. I disaccordi restano irrisolti. Conserva la valutazione primaria originale, inclusi gli errori di formato, durante la revisione indipendente e la replica su dati nuovi.
