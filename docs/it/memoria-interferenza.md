# P117.v1 · Memoria per interferenza

> Questa pagina conserva l’analisi iniziale. Lo [studio nativo successivo](studio-nativo.md) riporta i risultati misurati e le decisioni aggiornate.

[English](../../research/screen/INTERFERENCE-MEMORY.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P117/it) · [Scheda](../../public/docs/cards/proposal/P117.it.md) · [Conteggi e impronte](../../research/screen/interference-memory-v1.json)

**Decisione · in attesa di replica indipendente.** Se lo stesso testo precede continuazioni diverse, i segni dello stato aiutano a scegliere. Il saldo su sei domande di sviluppo è di 26 blocchi esatti in più. Cinque domande migliorano e una peggiora. Restano da verificare la velocità reale, la qualità delle risposte e l’effetto sulle ripetizioni. P117 non cambia i pesi del modello e non entra nella coda.

## Come si sceglie

Qwen4 Unsloth UD-IQ3_XXS, llama.cpp su Metal, temperatura 1, top-k 20, top-p 0,95 e seme 74112. La [sonda](../../benchmark/ud_probe.cpp) registra le 2.048 componenti in ingresso alla proiezione finale **prima** dell’estrazione del token x[t]. Consultiamo il passato solo dopo aver confermato x[t]. Leggiamo esclusivamente h, seq e sample. L’[analisi delle chiusure forzate](estrazioni-ud.md) è separata. Il replay ignora le etichette delle risposte.

1. Ci fermiamo prima della prima sostituzione di un token campionato. Gli estremi esclusi sono 513, 513, 454, 513, 513 e 513. Con indici da zero valutiamo t da 8 a fine − 5. La fine limita il conteggio e resta invisibile alla selezione.
2. Cerchiamo s con x[s] = x[t] e s ≤ t − 4 nella stessa domanda. I quattro token dopo s devono essere già disponibili. Conserviamo le occorrenze con il suffisso comune più lungo. Se mancano candidati ci asteniamo.
3. **Testo** usa l’occorrenza più recente. **Segni** comprime b[t] = 1[h[t] ≥ 0] in 256 byte, minimizza popcount(b[t] XOR b[s]) e risolve i pareggi per recenza. Copiamo da x[s+1] a x[s+4]. Solo a questo punto confrontiamo i quattro token successivi reali e smettiamo di contare al primo errore.
4. Su D5, al token 149 (da uno), il suffisso di 13 token terminava anche a 44, 59 e 105. I segni coincidenti sono 1.488, 1.848 e 1.520 su 2.048. Solo 59 centra i quattro token. La somiglianza non è una probabilità di successo.

## Risultati riprodotti

| Posizioni sovrapposte | Numero | Testo | Segni | Guadagni | Perdite |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tutte, incluse le astensioni | 2.947 | 219 | 245 | 40 | 14 |
| Stesso suffisso e seguiti diversi | 889 | 41 | 67 | 40 | 14 |
| t + 128 < fine | 2.203 | 153 | 172 | 25 | 6 |
| Rimanenti | 744 | 66 | 73 | 15 | 8 |

1.919 posizioni hanno candidati. La somma dei token consecutivi indovinati sale da 1.669 a 1.810. Il saldo in blocchi esatti è +5, +4, +2, +6, +10 e −1. Le finestre si sovrappongono. Le suddivisioni temporali e le implementazioni indipendenti riusano le stesse domande. Tutte le varianti esplorate appartengono alla stessa famiglia di ricerca.

- Tra gli 889 casi ambigui, il seguito giusto è disponibile in 98. Il voto sul primo token o sul blocco centra 41 casi, l’insieme dei token precedenti 38, il confronto di 32 posizioni prima del suffisso 44 e la norma 40. Segni e coseno arrivano entrambi a 67 con tre successi esclusivi a testa. Su 32 sottoinsiemi da 256 bit si ottengono 56–71 successi, media 64,03. Serve fissare la compressione prima della replica.
- Imponendo s ≥ 8 prima di scegliere il suffisso, restano 879 casi ambigui. Spostando indietro entrambe le chiavi di 0, 1, 2, 4 e 8 posizioni, i successi sono 67, 53, 45, 41 e 40. La recenza ne ottiene 40. Prima della prima ripetizione di otto token, i segni centrano 11 casi su 225, il contesto allineato 8 e la recenza 6.
- Su 128 permutazioni locali la media è 33,88, massimo 44. Permutando solo entro fasce di distanza di 32 token sale a 57,73, massimo 66. Solo 351 posizioni cambiano scelta in almeno una permutazione vincolata. La distanza potrebbe ancora spiegare parte del segnale.

## Pesi temporanei e composizione

Ogni scrittura avviene quando tutti e quattro i token sono confermati. Usiamo k = 2b − 1 e un indicatore e(y) per ogni blocco completo. Si riparte da zero a ogni domanda.

```text
s = t − 4
M[t] = M[t−1] + e(x[s+1..t]) k[s]ᵀ
punteggi = M[t] k[t]
```

[La lettura](../../research/screen/interference_readout.py) calcola il prodotto fattorizzato esatto. La media divide per il numero di scritture. La versione per suffisso filtra durante la lettura e richiede un indice. In parità vince l’ultima scrittura.

| Lettura su tutte le posizioni | Blocchi esatti |
| --- | ---: |
| Somma / media globale | 143 / 214 |
| Chiave globale più vicina | 229 |
| Somma / media sul suffisso | 240 / 240 |
| Singola chiave sul suffisso | 245 |
| Media globale soltanto in caso di astensione | 250 |

La media di riserva richiede 982 verifiche aggiuntive per risparmiare 46 turni nominali. Solo 405 blocchi desiderati erano già presenti nel prefisso, 276 dopo un suffisso idoneo. La sequenza recuperabile più lunga misura 22 token. Tra 2.542 blocchi nuovi, solo 13 erano concatenabili in due coppie con entrambe le transizioni presenti, 111 considerando la sola disponibilità delle coppie. Il voto posizione per posizione propone 260 blocchi nuovi e ne centra zero. Anche scegliendo perfettamente i token disponibili per ciascuna posizione se ne possono costruire solo quattro.

Un esperimento distinto potrebbe apprendere un piccolo operatore U nella lettura M[t] U k[t] su domande separate. Fissare rango e funzione di costo, confrontare con identità e chiavi permutate a memoria uguale, includere il costo di lettura. Anche così, una memoria di blocchi interi è limitata a quanto scritto. U resta una proposta.

## Confrontare lo stesso lavoro

Da t = 8 ogni turno avanza di uno più il numero di token consecutivi indovinati. L’ultimo turno può oltrepassare le posizioni ammissibili. Il primo conteggio dà 2.294 turni per il testo e 2.249 per i segni, 45 in meno (1,96%). Per i segni ci sono 1.028 passi singoli e 1.221 verifiche, 886 senza alcun token giusto. Senza costi extra il limite per battere il seriale è (2.947 − 1.028) / 1.221 ≈ 1,572 passi per verifica.

Contando a un passo le posizioni residue di ogni traccia, il confronto copre 2.971 posizioni, inclusa la prima di ciascuna traccia esaminata. Con il testo servono 2.315 turni e con i segni 2.271, per un risparmio di 44 (1,90%). La verifica nativa dovrà includere anche l’ultima estrazione e la fine della sequenza.

```text
costo = singoli + verifiche × c + verifiche incomplete × r + posizioni × k
```

Nel [Lab](http://127.0.0.1:5173/#lab/future/P117/it), c è il costo per blocco, r il ripristino se almeno un token differisce e k il costo aggiuntivo delle chiavi per posizione, zero per il testo. Con suffisso minimo di un token e nessun costo extra, i segni costano 1.050 + 1.221c e pareggiano il seriale vicino a c = 1,573. Con c = 1 rimane meno di 44 / 2.971 ≈ 1,48% di un passo per posizione rispetto alla recenza. Con c = 1,5, una soglia di due token riduce il costo dei segni da 2.881,5 a 2.708 contro 2.723 del testo. La migliore opzione testuale tra due regole e quattro soglie è un confronto retrospettivo. Fissarla prima di valutare dati nuovi.

## Prima della prova nativa

Il [motore seriale](../../benchmark/metal_decode.cpp) campiona un token alla volta. La sonda legge l’ultimo stato prima della proiezione e potrebbe trasferire 8.192 byte per conservarne 256. Per 4.096 posizioni le sole chiavi occupano 1 MiB. Resta da verificare la lettura di tutti gli stati confermati in un blocco. L’[API di llama.cpp](https://github.com/ggml-org/llama.cpp/blob/b13267/include/llama.h) prevede che la rimozione parziale possa fallire.

1. Con autorizzazione separata verificare tutti i punteggi e il ripristino su copie temporanee. Inviare l’ingresso confermato e i quattro token proposti. Campionare dal modello in ordine, mantenendo la sequenza casuale seriale fino alla prima differenza o all’estrazione aggiuntiva in caso di pieno successo. Eliminare lo stato provvisorio in eccesso e, se necessario, ripristinare e rieseguire la parte confermata. Memorizzare solo chiavi confermate. Provare fine sequenza, limiti di contesto e ogni posizione di errore. Scartare al primo token, arresto o hash divergente.
2. Su nuove domande e semi confrontare seriale, testo e segni a pari budget con riscaldamento ed esecuzioni alternate. Includere preparazione, lettura, compressione, indice, campionamento, verifica, ripristino e memoria di picco. Richiedere almeno il 10% di tempo attivo totale in meno del seriale e un vantaggio sul miglior controllo testuale fissato. Ripetere su gruppi indipendenti e conservare tutti gli insuccessi.
3. Distinguere correttezza, ripetizioni, identità della sequenza e latenza. Il replay non comporta ammissione.

## Riferimenti e replica

[Oilbird](https://arxiv.org/abs/2608.03839) combina ricerca testuale e stati condivisi tra richieste. P117 opera in una sola domanda con i bit di segno alla proiezione finale e una sola proposta. [DICE](https://arxiv.org/abs/2611.27891) condivide la casualità del campionamento. Qui il selettore ignora le estrazioni future. [The Budget Decides the Drafter](https://arxiv.org/abs/2612.04869) motiva il confronto a pari budget. [Linear Transformers Are Secretly Fast Weight Programmers](https://arxiv.org/abs/2102.11174) ispira la prova con prodotti esterni. Le misure provengono dal replay locale.

I controlli pubblici funzionano senza modello. Per riprodurre gli aggregati servono la cartella privata autenticata in UD_DEVELOPMENT, Python 3.12 e NumPy 2.5.5. Il comando emette solo dati aggregati.

```sh
node --test research/screen/interferenceMemory.test.js
python3.12 -B -m unittest research.screen.test_interference_memory research.screen.test_interference_controls research.screen.test_interference_readout research.screen.test_interference_study
python3.12 -B -m research.screen.interference_study "$UD_DEVELOPMENT" | cmp - research/screen/interference-memory-v1.json
```
