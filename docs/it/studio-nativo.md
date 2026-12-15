# Future-Weight Programming · Studio nativo di sviluppo

[English](../../research/screen/NATIVE-STUDY.md) · [Dati aggregati](../../research/screen/native-study-v1.json) · [Protocollo fissato](../../research/screen/convergence-plan-v1.json) · [P118](http://127.0.0.1:5173/#lab/future/P118/it) · [P117](http://127.0.0.1:5173/#lab/future/P117/it)

**Solo sviluppo.** Abbiamo usato Qwen4 Unsloth UD-IQ3_XXS, llama.cpp b13267, 31 strati su Metal, temperatura 1, top-k 20 e top-p 0,95. Avevamo già esaminato tutte e sei le domande. Le repliche con semi diversi condividono la stessa domanda. Voti GPQA, pesi congelati e soglie di ammissione restano invariati.

## 1 · Il campionatore cambia gli obiettivi della calibrazione?

La [prima analisi](estrazioni-ud.md) prevedeva una sensibilità al riavvio del generatore casuale. In r2 l’esecuzione continua e quella ripristinata coincidono su prefissi naturali, impronte della cache, token campionati, distribuzioni filtrate e terminazione entro l’orizzonte di controllo. Su ciascuno dei 35 prefissi utilizzabili i cinque rami hanno la stessa distribuzione iniziale dopo CLOSE. Un punto dei 36 previsti resta escluso perché successivo a una sostituzione. Ogni ramo termina entro otto token. Il troncamento è una proprietà separata che può sovrapporsi a un esito.

| Campionamento dopo CLOSE | Corrette | Errate | Non valide | Incomplete | Troncate |
| --- | ---: | ---: | ---: | ---: | ---: |
| Riavvio 74112 | 14 | 16 | 5 | 0 | 2 |
| Clone dopo l’estrazione t | 18 | 12 | 5 | 0 | 2 |
| Indipendente 74115 | 13 | 20 | 2 | 0 | 2 |
| Indipendente 74116 | 14 | 19 | 2 | 0 | 2 |
| Indipendente 74117 | 15 | 14 | 6 | 0 | 3 |

Il clone usa l’estrazione t+1. Rispetto al riavvio cambia il primo token in 32/35 casi e l’esito in 22/35, con 11 corrette guadagnate e sette perse. Dei 28 inizi diretti con una lettera, 26 cambiano il primo token. I 14 cambi previsti sono confermati e dieci comportano un esito diverso. Solo 9/35 esiti restano costanti in tutte le condizioni. Sono misure diagnostiche appaiate su rami corti.

**Sensibilità dopo la selezione.** Manteniamo fissi i cinque punti di chiusura scelti. La sesta domanda non prevedeva un obiettivo. La prima colonna è corretta per costruzione. L’ultima richiede correttezza in tutte e cinque le condizioni nello stesso punto.

| Obiettivi originali | Riavvio | Allineato | 74115 | 74116 | 74117 | Tutte e cinque |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| H16, H16.2, H16.3, H29 | 5 | 2 | 1 | 1 | 2 | 1 |
| H37 | 5 | 1 | 1 | 1 | 2 | 0 |
| H31 | 5 | 1 | 1 | 1 | 1 | 0 |

**Decisione.** Conserviamo r1 come confronto a numeri casuali comuni. Prima di stimare nuovi pesi, escludiamo gli stati successivi alle sostituzioni e controlliamo gli obiettivi scelti con il campionatore allineato e con estrazioni indipendenti. Quattro punti su 35 erano corretti in tutte e cinque le condizioni. Una selezione a posteriori richiederebbe un nuovo protocollo e domande inedite. Questa diagnosi non identifica la causa di un singolo errore GPQA.

## 2 · P118.v1, Semantic Freeze

Il [replay](convergenza.md) precede la prova. Sei domande × semi 74112–74114 hanno prodotto 18 risposte naturali e 72/72 rami raggiunti. Ogni percorso condivide il limite di 4.096 token con il prefisso. Il ramo inserisce CLOSE e riprende dal campionatore clonato. La prima lettura utile a 32, 64, 128 o 256 token decide l’uscita. In assenza di segnali si mantiene Originale. La risposta di riferimento serve solo per valutare l’esito. Per confrontare le opzioni serve una scelta esplicita e univoca a parità di domanda. Le scelte ambigue restano indeterminate e incluse nel denominatore.

| Regola | Uscite | Corrette | Errate | Non valide | Incomplete | Guadagni | Perdite | Token risparmiati |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Originale | 0 | 6 | 3 | 0 | 9 | — | — | 0 |
| Semantic Freeze | 4 | 7 | 3 | 0 | 8 | 2 | 1 | 7.820 |
| Senza moto ortogonale | 4 | 7 | 3 | 0 | 8 | 2 | 1 | 7.820 |
| Piano casuale di pari rango | 5 | 5 | 5 | 2 | 6 | 1 | 2 | 14.719 |
| Tempo | 4 | 5 | 5 | 0 | 8 | 0 | 1 | 8.540 |
| Sicurezza | 4 | 6 | 4 | 0 | 8 | 1 | 1 | 5.712 |
| Margine | 4 | 6 | 4 | 0 | 8 | 1 | 1 | 5.712 |

Gli ultimi tre controlli pareggiano a posteriori il numero di uscite in ogni punto. Semantic Freeze interviene due volte a 32, una a 64 e una a 128. Nelle quattro uscite mantiene una scelta corretta, corregge una risposta errata, completa correttamente una risposta incompleta e sostituisce una risposta corretta con una errata. Proseguire corregge quell’errore. Se potessimo scegliere il ramo giusto dopo la valutazione ne troveremmo uno in 12/18 casi. Questo limite teorico non è una strategia applicabile durante la generazione.

**Decisione.** P118 resta fuori dal piano. Il totale appaiato passa da 44.401 a 36.581 token emessi (−17,6%). Escludendo la domanda con il risparmio maggiore, il vantaggio residuo è di 3.759 token. La regola perde una corretta e introduce un’uscita sbagliata. Senza il moto ortogonale cambiano zero decisioni su 18. Manteniamo il controllo più semplice per eventuali nuovi studi. I 2.432,631 secondi di raccolta comprendono tutti i rami e i percorsi naturali. Il tempo risparmiato in uso resta da misurare. Riaprire solo con una nuova regola causale su domande inedite, includendo tutti i costi e una replica separata. Il test di decodifica esatta ha un obiettivo diverso.

## 3 · P117.v1, Memoria per interferenza

Su una domanda di sviluppo con seme 74112 confrontiamo decodifica seriale, recupero testuale, recupero tramite segni e nuova esecuzione seriale. Questa prova di fattibilità comprende elaborazione del prompt, lettura dello stato quando prevista, ricerca, verifica, ripristino dei blocchi rifiutati, ricalcolo e campionamento. Il caricamento del modello è escluso. Il [replay su sei tracce](memoria-interferenza.md) resta separato.

| Percorso | Token emessi | Secondi | Verifiche | Zero accettati | Primo indice diverso |
| --- | ---: | ---: | ---: | ---: | ---: |
| Seriale | 2.904 | 158,121 | — | — | — |
| Testo | 3.861 | 597,030 | 2.149 | 1.564 | 43 |
| Segni | 4.096 | 635,971 | 2.157 | 1.418 | 43 |
| Replica seriale | 2.904 | 99,088 | — | — | Identica |

Le due sequenze seriali coincidono tra loro e con il corrispondente Originale di P118. Entrambe le sequenze speculative divergono al primo token del quinto blocco verificato, all’indice 43 partendo da zero. Ricostruendo solo il prefisso comune, tutti e cinque i suffissi più lunghi hanno una sola occorrenza precedente utile. La scelta tramite i segni non poteva ancora intervenire. Resta da isolare la causa numerica dello scarto. Percorsi diversi e variabilità dei tempi seriali impediscono di concludere che vi sia un’accelerazione.

**Decisione.** Escludiamo questo decodificatore dal percorso di generazione esatta. Teniamo separata la ricerca sul recupero delle continuazioni. Prima di altre valutazioni native, confrontare sullo stesso prefisso le distribuzioni filtrate passo per passo e in blocco, prima e dopo il ripristino della cache. Servono sequenza e terminazione identiche al riferimento, vantaggio sul controllo testuale e almeno il 10% di tempo netto risparmiato su gruppi nuovi e in una replica indipendente.

## Riproduzione e limiti

Il [ponte nativo](../../benchmark/ud_research.cpp) e il [programma di raccolta](../../benchmark/ud_research.py) salvano le osservazioni private sotto l’impronta dello studio. Il [lettore](../../benchmark/ud_research_summary.py) verifica il completamento e riproduce gli aggregati dai dati sigillati. Controlla separatamente gli obiettivi precedenti e il punto di prima divergenza. I file pubblici contengono solo misure aggregate e impronte. Aprire il Laboratorio non carica il modello.

I controlli pubblici usano i conteggi salvati e dati sintetici.

```sh
node --test research/screen/nativeStudy.test.js
python3.12 -B -m unittest research.screen.test_native_receipts
```

Per riprodurre le misure localmente servono l’ambiente privato originale, i dati, le registrazioni del campionamento e il binario. Entrambi i comandi operano in sola lettura senza avviare inferenze.

```sh
python3.12 -B benchmark/ud_research.py --replay
python3.12 -B benchmark/ud_research_summary.py | cmp - research/screen/native-study-v1.json
```
