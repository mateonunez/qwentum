# Dalla proposta al benchmark

[English](../decisions.md) · [Home → Decisioni](http://127.0.0.1:5173/#home/decisions/it) · [Flusso attuale](gruppi-gpqa.md) · [Contratto per gli agenti](../../research/SCOUT.md)

**Puoi esaminare una proposta senza eseguire il modello.** Apri [P118](http://127.0.0.1:5173/#home/decisions/P118/it) nell’[app locale](../it.md#avvio-rapido). Leggi **Prossimo passo**, poi espandi **Metodo e fonti**. Il pilota ha verificato se una risposta stabile permette di concludere prima. Anche una risposta sbagliata può rimanere stabile.

| Per capire… | Guarda… |
| --- | --- |
| Cosa prevede la proposta | La revisione esatta, il confronto e il risultato che smentirebbe l’idea |
| Cosa è stato misurato | Le prove collegate, il modello e le domande completate da entrambe le versioni |
| Cosa fare dopo | Il prossimo passo e le condizioni per riaprire la valutazione. [Conferma](http://127.0.0.1:5173/#home/decisions/confirmation/it) riguarda uno studio distinto su domande nuove. |

## Come leggere Decisioni

**Ricerca e prove** riunisce le note in attesa di revisione, i contratti GPQA e i loro sviluppi. **Da valutare** comprende anche le proposte aperte del catalogo e le bozze locali. **Agente** mostra le proposte ricevute nella casella privata. **Esiti** mostra le proposte con misure collegate, inclusa la diagnostica di sviluppo. Verifica origine e revisione prima di interpretare lo stato.

Sul Mac di sviluppo, una [valutazione privata](../../research/SCOUT.md) può chiudere una proposta del catalogo o personale ancora da valutare. Decisioni controlla nel browser sia la revisione sia l’impronta dell’intera proposta. L’originale resta intatto. Una modifica richiede una nuova valutazione. Il sito pubblico non legge le decisioni private.

- Sul Mac, a pagina visibile, i risultati GPQA si aggiornano ogni cinque secondi e le note ogni quindici. L’orario indica l’ultima lettura comune delle fonti. Il pulsante di aggiornamento le ricontrolla entrambe. Una conversazione da sola non crea una scheda. Segui il [passaggio di consegne](../../research/SCOUT.md) per depositare e valutare una nota.
- Apri [P119](http://127.0.0.1:5173/#home/decisions/P119/it) o [P112](http://127.0.0.1:5173/#home/decisions/P112/it) per vedere l’ultimo confronto completo e abbinato per versione. Una candidata nel piano Esteso può ancora essere in attesa di misura. La selezione manuale conserva l’esito dello screening. **Metodo e fonti** conserva la valutazione iniziale. Le revisioni collegate puntano alla versione esatta di partenza.
- P106.v2 misura soltanto letture aggiuntive. P117 e P118 mostrano lo [studio nativo di sviluppo](studio-nativo.md). Queste osservazioni non qualificano una variante. Il sito pubblico usa dati inclusi nel progetto e bozze del browser, senza accesso alla casella privata o agli esiti del Mac.

## Ricerca e screening

1. **Ricerca.** Cerca per codice, nome, meccanismo o fonte. Filtra per origine e stato. Un agente propone una scheda bilingue con previsione, costo, controllo e criterio di scarto. Chi la esamina lega una decisione a quella revisione. Solo il passaggio a sviluppo permette di aprire una bozza precompilata. Tieni distinti proposta, simulazione su tracce e ipotesi registrata. [Istruzioni locali](../../research/SCOUT.md).
2. **Screening.** Scegli **Aggiungi al Breve** su un contratto GPQA. P119.v1 aggiunge una versione. P112.v1 corrisponde a H39 e H39.1 con i loro controlli. Sul Mac dell’operatore verifica la selezione e salva la bozza. Da [Panoramica](http://127.0.0.1:5173/#home/live/it) puoi [gestire l’avvio](gruppi-gpqa.md#programmare-un-giro). Se modifichi una lista già programmata crei una bozza separata.
3. **Selezione.** Confronta le coppie complete su Breve, poi rivedi la lista per Esteso e le eventuali eccezioni manuali. I punteggi precedenti restano legati al proprio giro. Le candidature e le prenotazioni per gli ufficiali restano in revisione. Ogni avvio richiede un’autorizzazione separata.

## Confronti precedenti in Archivio

1. **Esiti GPQA.** Esamina il [confronto abbinato](http://127.0.0.1:5173/#home/decisions/gpqa/it) per entrambi i gruppi. La [selezione precedente](../../benchmark/ud-selection-v2.json) copre Originale e sette varianti. Nessuna ha superato tutti i [criteri di trasferimento](../../benchmark/bench-ud-transfer-v1.json) in entrambi i gruppi. H16.2 ha conservato le corrette, ma ha introdotto tre nuove errate su Breve e cinque su Esteso. Il totale può nascondere regressioni.
2. **Protocollo P112.** [P112](future-gpqa.md) confronta H39 e H39.1 con le rispettive varianti di partenza H37 e H29, il blocco della seconda chiusura e Originale. Sette configurazioni su 11 domande di Breve e 20 di Esteso danno 217 prove. L’analisi originale di P112 richiede tutte le 217 prove. Le prove in attesa lasciano libero il passaggio a un gruppo approvato separatamente. Confronta il recupero del formato sulle **stesse risposte inizialmente invalide**. Servono almeno due recuperi, un vantaggio sul semplice blocco e zero corrette perse rispetto alla variante di partenza. Un’errata leggibile resta errata.
3. **Valutazione per la replica.** Cerca almeno due errori espliciti corretti rispetto alla variante di partenza e al massimo il 10% di tempo attivo aggiuntivo per gruppo. Home controlla anche cicli, corrette perse e nuove risposte errate, invalide o incomplete in tutti e tre i confronti. Un miglioramento limitato al formato resta isolato. Questa [lettura](../../src/home/screenReview.js) conserva esecuzione e valutazioni originali.

## Conferma indipendente

Le 31 domande sono già note. Il pilota da 12 e lo studio da 84 hanno utilizzato tutte le 96 domande ammissibili di GPQA Extended esterne a Main. Cambiare il seme o l’ordine delle opzioni lascia invariato il gruppo di appartenenza.

**Riparti da zero nel punteggio e conserva le prove.** Le 465 valutazioni di Giorno zero restano in archivio. Il [comando di avvio](../../benchmark/ud_clocks.py) controlla le ricevute e usa le lunghezze registrate per ricostruire le soglie fisse. Il [controllo delle esposizioni](../../research/screen/clock_pool.py) usa le domande precedenti per escludere quelle simili. Conserva questi dati nelle loro posizioni. Se li cancelli, perdi la possibilità di verificare quali domande erano già state viste.

### Scegli le versioni da confermare · 500 domande

Apri [Decisioni → Conferma](http://127.0.0.1:5173/#home/decisions/confirmation/it). Cerca per codice, nome o proposta come in GPQA. Filtra per obiettivo, spunta le candidate e controlla i riferimenti inclusi, le prove e i tempi. Sul Mac configurato **Salva nuovo giro** crea una revisione senza avviare il modello. La pagina pubblica permette la sola anteprima. I risultati GPQA descrivono lo [screening precedente](../results/2026-12-17.json). Nessuna candidata ha ancora superato la conferma indipendente.

Il [registro](../../benchmark/redux-clock-v2.json) confronta ciascuna candidata con Originale e un controllo fissato in anticipo. Il giro suggerito verifica quattro domande.

| Candidata | Obiettivo | Secondo controllo | Che cosa vogliamo capire? |
| --- | --- | --- | --- |
| H16.3 | Velocità | Fixed Clock a 336 / 896 token di ragionamento | Scegliere quando concludere batte una soglia fissa a consumi comparabili? |
| H16.5 | Qualità | Deadline | Il vantaggio su Esteso include correzioni esplicite anche rispetto a una semplice riserva per la risposta? |
| H29 | Qualità | H16.3 | Il margine modificato aiuta a intensità standard? Questa prova lascia aperta la robustezza a intensità diverse. |
| H3 | Qualità | Deadline | La miscela corregge anche errori? La sola conservazione delle corrette è insufficiente. |

Originale termina liberamente. Deadline riserva 32 token per chiusura e risposta, a 992 / 4.064. Ogni controllo si conta una volta. Se togli H16.3 e mantieni H29, H16.3 resta solo come controllo. H1, H2, H16.1, H16.2 e H37 aggiungono ciascuna una soglia tarata per la velocità. P119, H39 e H39.1 richiedono un decodificatore dedicato. Il [piano a quattro versioni](../../benchmark/redux-clock-v1.json) resta conservato a parte.

Solo l’ultima revisione può partire. Il salvataggio da una scheda con una selezione superata viene respinto. Dal primo utilizzo il gruppo si blocca. Per le idee successive servono altre domande e un nuovo piano fissato in anticipo. Tutte le versioni usano Qwen4 UD-IQ3_XXS, llama.cpp b13267, 37 strati Metal, contesto di 6.144 token e ragionamento alto.

Se alla posizione indicata il modello sta ancora ragionando, il [decodificatore](../../benchmark/ud_clock.cpp) estrae un token come di consueto. Conserva una chiusura o una fine naturale. Altrimenti inserisce CLOSE una sola volta e prosegue dall’estrazione successiva. Chiusura, risposta e fine rientrano nel budget. Il prefisso e il token sostituito devono coincidere con Originale. Se la chiusura avviene prima dell’intervento, l’intera sequenza deve essere identica. Ogni domanda usa lo stesso seme per tutte le versioni e i due budget. L’ordine delle versioni ruota.

**Selezione.** Il [selettore](../../research/screen/clock_pool.py) usa dieci altre materie di [MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0), Edinburgh DAWG, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tiene i quesiti testuali privi di errori segnalati con quattro opzioni distinte ed esclude le domande GPQA, inglesi, di matematica e di trasferimento già archiviate e le due materie Redux precedenti. Confronta i testi normalizzati a prescindere dall’ordine delle opzioni. Esclude insiemi di parole o sequenze di cinque caratteri simili (Jaccard ≥0,60 o ≥0,50 rispettivamente). L’elenco di esclusione per la calibrazione comprende per prudenza tutti i gruppi storici e riservati. L’ordine per impronta assegna 25 domande per materia alla validazione e altre 25 alla replica. La preparazione lascia chiusa la colonna delle nuove risposte. Le fasi restano separate. Ogni fase usa le stesse 250 domande ai due budget. Il giro suggerito comprende **500 × 2 budget × 7 versioni = 7.000 generazioni**. La stima di **114 ore** usa i tempi totali delle 31 domande GPQA precedenti. Stimiamo Deadline come Originale e ogni soglia fissa come la sua candidata. Pause e difficoltà possono allungare i tempi.

**Calibrazione delle soglie.** Si usano solo le lunghezze storiche. Quando Originale ragionava oltre una soglia, stimiamo i token emessi con la soglia più la mediana delle code di risposta non vuote della candidata, entro il budget. Altrimenti conserviamo la lunghezza effettiva. Si parte da 32 a passi di 16 prima di Deadline, minimizzando la distanza dal totale della candidata. A parità vince la prima soglia. Resta fissa. Uno scarto reale superiore al 10% in un pannello lascia aperto il confronto a parità di costo.

**Decisione.** Applichiamo la correzione di Holm all’insieme delle candidate, considerando entrambe le fasi e i budget. La velocità richiede almeno il 10% di tempo in meno e il 15% in meno di token emessi e di ragionamento rispetto a Originale, oltre a un vantaggio sulla soglia fissa. Includiamo caricamento e valutazione, controlliamo il tempo attivo a parte e richiediamo risparmio sulle corrette mantenute. La qualità richiede almeno due correzioni esplicite rispetto a Originale con al massimo il 10% di tempo aggiuntivo. Separiamo i recuperi da esiti non validi o incompleti. Applichiamo i criteri completi sotto indicati contro entrambi i riferimenti, escludendo perdite o nuovi errori. Home mostra i risultati solo alla fine delle due fasi. La sola scelta multipla è insufficiente per promuovere una candidata ai compiti aperti.

### Leggere i risultati

L’[analisi secondaria](../../research/screen/confirmationEndpoints.js) spiega il risultato a completamento dei quattro pannelli. La decisione primaria resta invariata. Con quattro ipotesi, anche nel caso migliore servono sette segni favorevoli senza perdite per superare la prima soglia di Holm. È un minimo teorico. Per stimare la potenza statistica serve un’analisi distinta. I due budget usano le stesse domande.

| Candidata | Cosa verificare sulle stesse domande |
| --- | --- |
| H16.3 | Tempo risparmiato sulle corrette mantenute e differenza di token emessi rispetto alla soglia fissa per ciascun budget. |
| H16.5 | Sulle risposte non valide e incomplete di Originale, confronta i recuperi con Deadline. Verifica il vantaggio anche senza il miglior guadagno. I recuperi da soli non sostituiscono le correzioni esplicite. |
| H29 | Sugli errori espliciti di Originale, confronta le correzioni con H16.3 all’intensità nominale. |
| H3 | Conta le corrette mantenute e le perdite. Con zero perdite su `n > 0` risposte corrette del riferimento, il limite superiore simultaneo unilaterale al 95% per il rischio di perdita è `1 − (0,05 / (8 × ipotesi))^(1/n)`. Presuppone domande indipendenti con lo stesso rischio condizionato. |

### Provare su 12 domande distinte

Il [pilot tecnico Redux](../../benchmark/ud_clock_pilot.py) usa la domanda successiva in ordine di hash per ogni materia e altre due dalla posizione seguente. Domande e semi sono distinti dai 500 della conferma. Il vecchio pilot GPQA resta separato. La selezione proposta richiede **12 × 2 × 7 = 168 prove**, circa 2 h 44 min ai ritmi storici. Prima di valutare la conferma verifica memoria, parità dei prefissi dei controlli, cicli, durata e differenze di token emessi. Home mostra i controlli solo a completamento del pilot. I punteggi del pilot restano esclusi dalla selezione e dalla conferma.

Apri il [pilot locale](http://127.0.0.1:5173/#home/decisions/pilot/it) per seguire la generazione o consultare una prova conclusa. Il processo salva la traccia ogni 128 token e alla fine della risposta. **Classifica** confronta le domande valutate per tutte le versioni al budget selezionato. **Performance** include tutte le prove valutate, quindi i conteggi possono differire durante una rotazione. La pagina mantiene riservate le chiavi e non legge le 500 risposte della conferma.

### Verificare la nuova soglia su 32 domande

[Segui il pilot v2 sul Mac](http://127.0.0.1:5173/#home/decisions/pilot/it) o [consulta il pilot v1](http://127.0.0.1:5173/#home/decisions/pilot-v1/it). Nel primo pilot la soglia di 896 token a 4K non è mai intervenuta. La nuova soglia di 352 deriva dalle sole lunghezze osservate sulle 12 domande. L’operatore conosceva gli esiti precedenti quando ha richiesto la revisione separata. Sul Breve resta la soglia di 336.

La [revisione](../../benchmark/redux-pilot-v2.json) confronta Originale, Deadline, Fixed Clock, H16.3, H16.5 e H29 a 1K e 4K. H3 resta nello storico. Il [programma del solo pilot](../../benchmark/ud_clock_recheck.py) riserva tre gruppi per materia e altri due in ordine di hash. Esclude entrambi i pannelli di conferma, usi precedenti, riserve ritirate o esaminate e pilot v1. Controlla anche somiglianze con numeri mascherati e collisioni tra semi. I filtri automatici non escludono ogni possibile parafrasi.

In **Performance** leggi lo scarto per ciascun budget. Si calcola dividendo la differenza di token generati (Fixed Clock meno H16.3) per i token di H16.3, sulle domande completate da tutte le versioni. Uno scarto finale oltre ±10% lascia irrisolta la comparabilità dei costi. Nessun adeguamento, promozione o trasferimento automatico. La proposta di conferma a sei versioni prevede 6.000 prove e resta disabilitata. L’impronta del piano non ne autorizza l’avvio. Serviranno una nuova revisione indipendente e il via esplicito. Il sigillo precedente a sette versioni non copre la modifica.

**Esito della calibrazione · 18 dicembre 2026.** Tutte le 384 prove sono terminate. I prefissi dei controlli coincidono e nessun ciclo ha causato una pausa. Fixed Clock è intervenuto solo su 3 domande su 32 per ciascun budget. Le altre 29 risposte coincidono con Originale token per token.

| Budget | Scarto pilot v1 (12 domande) | Token emessi nel pilot v2, Fixed Clock / H16.3 | Scarto pilot v2 (32 domande) |
| --- | ---: | ---: | ---: |
| 1K | −2,47% | 4.204 / 2.891 | +45,42% |
| 4K | +34,16% | 4.071 / 4.306 | −5,46% |

I due pilot usano domande diverse. A 4K, escludendo una sola domanda con 355 contro 2.439 token, lo scarto sale a +99,04%. I totali riportati includono tutte le domande. Questa sensibilità e lo scarto a 1K lasciano irrisolta la comparabilità dei costi. Le 500 domande restano riservate.

### Verifica delle somiglianze numeriche · 17 dicembre 2026

Il [controllo della riserva](../../benchmark/ud_clock_audit.py) ha riprodotto 826 domande idonee su 1.000, con 2.117 gruppi esclusi. Oscurando i numeri sono emerse 5 domande di validazione, 3 di replica e 0 del pilot. Due domande somigliavano ciascuna a più quesiti. **Nelle nove coppie distinte non abbiamo trovato duplicati.** Abbiamo confrontato i dati, l’operazione necessaria e il risultato richiesto, tenendo conto di parafrasi e opzioni riordinate. Non abbiamo consultato soluzioni o risposte del modello.

| Provenienza delle domande | Coppie | Esito |
| --- | ---: | --- |
| Validazione e replica | 1 | Formulazione simile su Python, tipi e operazioni differenti. |
| Entrambe in validazione | 1 | Stessa struttura di sistema lineare. Cambiando i coefficienti cambiano la soluzione e il risultato richiesto. |
| Selezione e archivio storico | 2 | In una coppia si calcola il massimo comune divisore con dati e risultati differenti. L’altra confronta la valutazione di una funzione con un problema di ottimizzazione. |
| Selezione e domande esterne alle 512 riservate | 5 | Due confronti di programmazione, un problema di divisori con dati di struttura diversa, grandezze fisiche diverse e due proprietà distinte di matrici. La coppia sulle matrici condivide tutte e quattro le opzioni. |

Il primo controllo ha mantenuto tutte le 500 domande. Riguardava soltanto la somiglianza numerica. I casi più vicini sono i sistemi lineari e il confronto storico sul massimo comune divisore. Verifichiamo anche quanto cambiano i risultati escludendo le tre domande di validazione coinvolte, tenendo questa analisi separata dal punteggio primario.

Per riprodurre la verifica in locale, `reviewPairsOneBased` riporta ogni coppia una sola volta. Le posizioni partono da uno e si riferiscono a una fase sigillata, a una materia nell’ordine del file o allo storico complessivo nell’[ordine di archivio](../../research/screen/clock_pool.py). La verifica vale per `reviewPairsDigest` = `a4b4b882035fbd5d8cb322c9d40ff6a763b9d4cd05f943da8d916b72098648b3`, lo SHA-256 delle coppie ordinate di impronte dei testi, ordinate anche al loro interno. Se cambia, ripeti la verifica.

#### Campione r2 · revisione interna completa

La revisione completa di r1 ha segnalato 26 problemi sostanziali, 24 casi ambigui e una domanda da separare per ciascuna di quattro coppie. Il [controllo delle sostituzioni](../../benchmark/ud_clock_panel.py) vincola il cambio a queste 54 esclusioni. Le altre 446 domande mantengono posizione e seme. Ogni materia conserva 25 domande di validazione e 25 di replica.

Due agenti hanno letto separatamente ogni alternativa senza consultare le soluzioni o le risposte del modello. Un controllo incrociato ha cercato duplicati e indizi fra quesiti. Per ogni materia abbiamo riempito le posizioni libere nell’ordine delle impronte, prima in validazione e poi in replica. Il pilot conserva le sue 12 domande distinte e il sigillo originale delle versioni. Il nuovo campione è preparato a parte in `r1/reviewed/`. La revisione delle versioni e quella delle domande sono distinte.

**Per l’operatore.** Sul Mac configurato usa l’ambiente Python 3.12.13 nativo per Apple Silicon con NumPy 2.5.5, tokenizers 0.23.3 e pyarrow 25.0.1. La [preparazione](../../benchmark/ud_clocks.py) richiede le ricevute locali storiche, l’archivio GPQA e la password privata, i file del modello approvato e le intestazioni corrispondenti. Scarica i file mancanti della revisione fissata ed esegue un controllo sintetico del campionatore. Per un giro già sigillato salta il primo comando di preparazione. Questi comandi lasciano fermo il modello.

```sh
clock_python() {
  uv run --offline --no-project --python cpython-3.12.13-macos-aarch64-none \
    --index-url https://pypi.org/simple --with numpy==2.5.5 --with tokenizers==0.23.3 \
    --with pyarrow==25.0.1 python -B "$@"
}
clock_python benchmark/ud_clocks.py --prepare "$headers"
clock_python benchmark/ud_clocks.py --inspect
clock_python benchmark/ud_clock_pilot.py --prepare
clock_python benchmark/ud_clock_pilot.py --inspect
clock_python benchmark/ud_clock_audit.py
# Solo se il campione sostitutivo è già preparato
clock_python benchmark/ud_clock_panel.py --inspect
```

Solo dopo il via al pilot, passa `--approve-pilot PILOT_SEAL --deadline UNIX_SECONDS` al relativo script. Per una ripresa autorizzata aggiungi `--resume-session SESSION` dall’ultimo tentativo in pausa. Mantieni la stessa selezione. La pausa conserva le ricevute. La conferma richiede sempre un avvio separato.

### Autorizzare la conferma su 500 domande

Il [comando di avvio](../../benchmark/ud_clocks.py) verifica ora il campione r2. Per questa selezione rifiuta il sigillo ritirato, una sostituzione mancante o un campione diverso. Il pilot resta associato alla selezione r1. Il [registro di compatibilità](../../benchmark/redux-clock-release-v1.json) identifica separatamente il comando precedente e quello attuale. Solo questo piano di origine può ricostruire l’identità del protocollo congelato con l’impronta precedente. Il [codice di ammissione](../../benchmark/ud_clock_release.py) attuale viene verificato a parte e vincolato alla firma. Una modifica al decoder o alla valutazione continua a invalidare il sigillo.

#### Verifica esterna prima della conferma

1. **Operatore.** Mantieni privati entrambi gli studi. Usa una nuova cartella riservata al proprietario, fuori dall’esperimento. Controlla r2 e crea un modulo vuoto senza domande, soluzioni o punteggi. Questi comandi lasciano fermo il modello.

```sh
umask 077
audit_dir=$(mktemp -d "$PWD/.bench-cache/redux-external-r2.XXXXXXXX")
clock_python benchmark/ud_clocks.py --preflight
clock_python benchmark/ud_clocks.py --review-request "$audit_dir/request.json"
```

2. **Revisore.** Scegli una persona esterna alla progettazione delle candidate, alla selezione delle domande, alla revisione interna e all’esecuzione. Registra il ruolo ed eventuali conflitti. Prima di vedere gli esiti, confronta le 500 domande fra loro, con le 12 del pilot, gli usi precedenti, le riserve e le parafrasi. Usa un accesso supervisionato in sola lettura sul Mac predisposto. Abbina gli identificativi di `r1/reviewed/plan.json` alle [fonti](../../research/screen/clock_pool.py) con `subject(..., grade=False)` e `archive()`. Cerca problemi equivalenti anche quando cambiano opzioni, numeri o formulazione. Verifica le 54 sostituzioni, le 446 posizioni invariate e le 25 + 25 domande per materia. Confronta i sigilli con il modulo. Se manca una prova o emerge un conflitto, lascia la conferma in sospeso. Registra il dubbio in privato e rivedi il campione se necessario.
3. **Revisore.** Solo a verifica positiva, copia il modulo in `review.json`, inserisci la tua identità in `reviewer` e imposta tutte e quattro le dichiarazioni a `true` in JSON. Conserva ogni impronta. Firma il file con la tua chiave tramite `gpg --armor --detach-sign review.json`. Restituisci solo quel file e `review.json.asc`. La chiave privata rimane sul tuo dispositivo.
4. **Operatore.** Verifica l’indipendenza e l’impronta completa della chiave primaria tramite un altro canale fidato. Rendi disponibile la chiave pubblica verificata nel portachiavi locale GnuPG. Riserva entrambi i file ricevuti al proprietario. Verifica la firma prima dell’avvio. Il controllo usa GnuPG con `--assert-signer`, rifiuta la chiave di firma configurata nel repository e non recupera chiavi automaticamente.

```sh
chmod 600 "$audit_dir/review.json" "$audit_dir/review.json.asc"
clock_python benchmark/ud_clocks.py --preflight --attestation "$audit_dir/review.json" --reviewer-key "$fingerprint"
```

La firma autentica il documento. L’indipendenza, la completezza dello storico e la data della verifica richiedono un controllo umano. Anche una verifica esterna non può escludere ogni esposizione nel preaddestramento. Il pilot tecnico può ricevere il suo via mentre la verifica è in corso.

**Avvio separato.** Dopo autorizzazione esplicita, passa `--approve R2_SEAL --attestation FILE --reviewer-key FINGERPRINT --deadline UNIX_SECONDS` al comando di avvio. Il sistema ricontrolla tutte le ricevute del pilot completato e la parità dei prefissi prima di leggere le soluzioni della conferma. Mantiene il blocco comune per l’inferenza e i limiti sulle risorse. Alla ripresa usa lo stesso documento firmato, la stessa impronta e aggiungi `--resume-session SESSION` dallo stato in pausa. Conserva la firma ed entrambe le cartelle private. Valuta `r1/reviewed/plan.json` con `run/trials.json` solo al termine di entrambe le fasi. Il browser verifica la coerenza delle ricevute. L’autenticazione della firma avviene nel percorso dell’operatore.

### Riserva precedente di 40 domande

La fonte proposta è [MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0) di Edinburgh DAWG, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Lo [script di selezione](../../research/screen/fresh_pool.py) usa la revisione `372ea425445d51e1ba1188c56e5e893f8138621f`, verifica le impronte delle fonti e confronta i testi con tutte le 546 domande GPQA archiviate. Esclude duplicati e quasi duplicati con similarità di Jaccard di almeno 0,70 su sequenze normalizzate di cinque caratteri. Ordina per impronta i gruppi idonei e riserva 10 domande di matematica universitaria e 10 di fisica per validare, poi altre 10 + 10 per replicare. Servono l’archivio GPQA privato e pyarrow 25.0.1. Usa `python3 -B research/screen/fresh_pool.py --sources DIR` con i file previsti oppure scegli esplicitamente di scaricarli con `--fetch`. La selezione salva solo identità, impronte e metadati.

**Controlli preliminari.** Verifica parafrasi, esempi usati per addestrare o suggerire risposte, usi precedenti e permessi sui dati. Assegna lo stesso gruppo alle varianti dello stesso problema. Registra tutte le esposizioni e fai attestare il piano da un revisore indipendente prima di osservare gli esiti. Le impronte da sole non provano la cronologia, la difficoltà equivalente o l’assenza di contaminazione nel preaddestramento. L’eventuale replica riguarderebbe la scelta multipla con questo protocollo.

### Riprodurre una decisione

In [Conferma](http://127.0.0.1:5173/#home/decisions/confirmation/it) puoi leggere due file nel browser. In sviluppo, **Leggi dal Mac** ricalcola l’esito da `.bench-cache/confirmation-review-v3/plan.json` e `trials.json`, con cartella e file riservati al proprietario. In questo caso il browser riceve solo il rapporto aggregato. Mantieni private le misure grezze. La [CLI](../../scripts/confirm.mjs) usa lo stesso [valutatore](../../research/screen/confirmation.js).

```sh
node scripts/confirm.mjs freeze "$private/plan.json"
node scripts/confirm.mjs score "$private/plan.json" "$private/trials.json"
```

- **Piano v3.** Fissa registro, esposizioni, tutte le ipotesi collegate, implementazione, ambiente, previsione, criterio di scarto e protocolli distinti per 1.024 e 4.096 token. Usa almeno 20 gruppi nuovi per fase. Riutilizza le domande ai due budget nella stessa fase. Validazione e replica devono essere disgiunte. Con una candidata, Originale e un controllo servono almeno 240 generazioni prima di eventuali riusi.
- **Evidenza.** Fornisci l’impronta esatta del piano, l’attestazione e ricevute native distinte. Per ogni gruppo servono riferimento, controllo e candidata con esito rigoroso, token di ragionamento ed emessi, millisecondi attivi, chiusura anticipata e cicli. Includi letture, strumenti, verifiche e ripristini. Ripartisci il costo iniziale su 1.000 richieste. Gli [esempi sintetici](../../research/screen/confirmation.test.js) mostrano i due file. Le celle mancanti restano ignote.
- **Decisione.** Ogni domanda contribuisce con un segno per confronto. Per la qualità confronta errori espliciti corretti e corrette perse. Per la latenza conta prove più rapide e più lente. Prendi il maggiore dei valori p unilaterali sui due confronti, i due budget e le due fasi. Applica la [correzione di Holm](https://stat.ethz.ch/R-manual/R-devel/library/stats/help/p.adjust.html) a 0,05 sull’intera famiglia congelata, fino a 300 ipotesi. Le ipotesi senza misure restano nel denominatore. Evita di azzerare il conto per pagina o lotto. Per un’aggiunta successiva servono una nuova preregistrazione, dati nuovi e un limite di errore dichiarato. La stima del lavoro indica il minimo di vittorie nel caso migliore. Non misura la potenza del test.

| Obiettivo | Requisito aggiuntivo rispetto a Originale |
| --- | --- |
| Qualità | Almeno due errori espliciti corretti e al massimo il 10% di tempo in più. |
| Velocità | Risparmio di almeno il 10% di tempo attivo e del 15% sia sui token di ragionamento sia su quelli emessi. Risparmio di tempo anche sulle corrette mantenute. |
| Decodifica esatta | Risparmio di almeno il 10% di tempo attivo con impronte dell’intera sequenza, arresto, esiti, scelte e conteggi identici. |

Scarta regressioni, cicli e chiusure premature errate. Verifica il vantaggio sul controllo e la sensibilità togliendo il gruppo migliore. Isola un pareggio col controllo o un metodo limitato alla scelta multipla. Un’evidenza incompleta, concentrata o statisticamente incerta resta inconcludente. La revisione indica solo le destinazioni ammissibili.

## Confronto finale

Misura prima Originale su compiti dedicati al budget. Riserva altri compiti per la valutazione. Fissa per ogni suite il budget minimo utilizzabile, il profilo hardware, il contesto, gli strumenti, i limiti di tempo, la valutazione e le candidate. Autorizza un confronto abbinato per destinazione solo dopo replica, revisione di compatibilità e controllo dell’ambiente. Riporta esiti rigorosi e costi totali inclusi i tentativi falliti. Un solo compito Coq non permette di stimare il punteggio di Terminal-Bench. Consulta i [controlli attuali per il profilo 128K](gruppi-gpqa.md#3-valuta-il-passaggio-agli-ufficiali) e il [piano serale archiviato](serata.md).
