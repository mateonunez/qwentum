# P116.v1 · Suscettibilità al primo passaggio

[English](../../research/screen/FIRST-PASSAGE.md) · [Ipotesi](../../public/docs/cards/proposal/P116.it.md) · [Laboratorio](http://127.0.0.1:5173/#lab/view/P116/it) · [Piano](../../benchmark/first-passage-v1.json) · [Misure native](../../research/screen/first-passage-susceptibility-v1.json)

## Domanda

Possiamo capire dal prefisso se un altro token di ragionamento cambierà la correttezza? H37 e H16.3 modificano soltanto la riga di uscita di CLOSE. Con lo stesso prefisso e la scelta greedy, il miglior token diverso da CLOSE coincide. First Passage chiuderebbe appena una delle due righe vince, mantenendola per il resto della risposta. P116 isola l’effetto dell’istante di chiusura usando sempre lo stesso decodificatore per la risposta. La prova non installa un peso combinato e non misura la velocità di una nuova politica.

Lo [studio sulle interruzioni anticipate](https://arxiv.org/abs/2611.00166) motiva il controllo dei cambi di correttezza e del lavoro dopo la chiusura. Il valore predittivo di χ richiede una verifica propria.

## Protocollo di sviluppo

Usiamo sei domande GPQA in inglese già osservate, con chiusure archiviate valide distanti da uno a tre token nel confronto selezionato. Al passo t, prima di forzare CLOSE, leggiamo i quattro punteggi delle lettere A–D. Calcoliamo la lunghezza euclidea del cambiamento rispetto a t−1, sottraendo lo spostamento medio delle quattro componenti. Dividiamo questo movimento per il margine fra i due punteggi attuali più alti più 0,000001. χ(t) usa solo il prefisso disponibile.

Il modello locale è Qwen4 Compact, Original, con reasoning High, scelta greedy e limiti originali dei gruppi. Per ogni punto ricostruiamo il prefisso un token alla volta escludendo CLOSE e lo confrontiamo con l’estremo archiviato più lungo. Al passo t imponiamo una chiusura unica, poi escludiamo ulteriori CLOSE fino al termine o al limite. Usiamo il valutatore originale a lettera singola. Prima dei sei punti interni devono coincidere la distribuzione iniziale degli altri token, le impronte delle 13 sequenze note e i rispettivi giudizi. I dati pubblici contengono solo misure numeriche e metadati.

Per ogni coppia consecutiva valida osserviamo se cambia la correttezza. Formati non validi e risposte incomplete escludono le coppie coinvolte. Non saltiamo i punti mancanti. Nella stessa domanda confrontiamo ciascun cambio con ciascun passo stabile usando il segnale di **partenza**. Un segnale maggiore sul cambio vale uno, un pareggio vale metà. Facciamo la media prima per domanda, poi tra le domande informative dello stesso gruppo. Confrontiamo χ con il solo movimento, l’inverso del margine e una costante. Servono almeno tre domande informative in un gruppo. χ deve superare ogni controllo sia in media sia togliendo una domanda per volta. Altrimenti scartiamo la revisione se il campione basta, oppure la lasciamo in attesa. Un eventuale segnale positivo giustifica solo una prova nuova.

## Come leggere il risultato

**P116.v1 resta in attesa.** Tutte le 13 repliche coincidono. Solo E49 ed E94 contengono sia un cambio sia un passo stabile, sotto la soglia di tre domande informative. Su queste due, χ ordina i cambi sopra i passi stabili nel 75% dei confronti in media, l’inverso del margine nel 75%, il movimento nel 100% e la costante nel 50%. Sono misure di ordinamento entro la domanda. Non misurano la percentuale di risposte giuste o la capacità di generalizzare.

| Domanda | Posizioni nel ragionamento | Esiti in ordine | Cambi / coppie valide |
|---|---|---|---:|
| Breve E30 | 237–238 | corretta, corretta | 0/1 |
| Esteso E44 | 789–792 | errata, formato invalido, errata, corretta | 1/1 |
| Esteso E49 | 241–244 | corretta, corretta, errata, errata | 1/3 |
| Esteso E70 | 590–593 | errata, errata, errata, errata | 0/3 |
| Esteso E91 | 113–114 | corretta, corretta | 0/1 |
| Esteso E94 | 408–410 | corretta, errata, errata | 1/2 |

In Esteso ci sono 3 cambi su 10 coppie valide. E44 a 790 termina naturalmente con un formato non valido, escludendo due coppie. Su E49 il cambio 242 → 243 parte con movimento 1,833 e margine 0,514. Il passo stabile successivo ha movimento 0,765 e un margine più piccolo di 0,187. La divisione inverte l’ordine, portando χ da 3,569 a 4,093. Il solo movimento è il controllo più semplice da sfidare su domande nuove.

I 19 rami hanno ricalcolato 8.427 token di ragionamento in 8.578 richieste a passo singolo, incluse chiusure ed estremi finali. La sessione ha richiesto 571,115 s dalla preparazione della copia di lavoro alla chiusura del motore, compresi 55,817 s per l’avvio del motore e 271,117 s di pause programmate. I tempi attivi dei rami sommano 241,602 s. I controlli preliminari dei file e l’analisi offline successiva sono esclusi. La prova non misura un’accelerazione in produzione.

Le finestre sono state scelte dopo aver visto gli esiti storici. I sei punti nuovi condividono domande e traiettorie con gli altri. I 19 punti e le 13 coppie adiacenti non sono prove indipendenti. Nessuna promozione o variazione della classifica GPQA. Per verificare la generalizzazione occorre fissare le finestre prima di conoscere i risultati e conteggiare anche la lettura dei punteggi, i prefissi, la generazione e le verifiche.

## Riproduzione

Il Lab ricalcola i confronti dai dati pubblici con [questo codice](../../research/screen/firstPassage.js). Per verificarli usa `node --test research/screen/firstPassage.test.js`. Il [programma locale](../../benchmark/first_passage.py) richiede il Mac preparato per Home, le stesse dipendenze Python, il modello, il motore e gli archivi privati. In quell’ambiente `python -B benchmark/first_passage.py` controlla i prerequisiti. Solo `--run`, con autorizzazione separata, esegue inferenza. Il programma acquisisce il lock condiviso senza attendere e usa un solo processo di inferenza al 50%. Ogni tentativo ha una cartella privata distinta. I risultati parziali restano separati dal rapporto finale. La prova lascia intatti l’edizione storica, la coda e i confronti riservati.
