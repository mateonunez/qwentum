# P119.v1 · Prima divergenza

[English](../../research/screen/FIRST-DIVERGENCE.md) · [Ipotesi](http://127.0.0.1:5173/#hypotheses/P119/it) · [Apri il Lab](http://127.0.0.1:5173/#lab/view/P119/it)

**In attesa.** La regola è nata dopo aver esaminato le stesse 31 domande GPQA. È un replay per coppie del [confronto UD](../../benchmark/bench-ud-series-v2.json). Solo i percorsi di partenza sono stati eseguiti su Qwen4 Unsloth UD-IQ3_XXS. Mancano i tempi nativi della nuova regola e una verifica indipendente.

## Come leggere la biforcazione

Sullo stesso prefisso confronta le righe di uscita di Originale e H16.3 con lo stesso stato del campionatore e la stessa estrazione. Alla prima differenza scegli H16.3 se emette CLOSE mentre Originale continua. Negli altri casi, inclusi chiusura comune, fine della sequenza o percorsi identici, mantieni Originale. Segui il decodificatore scelto fino alla risposta. Basta il prefisso per decidere. Il replay riusa per intero il seguito registrato del percorso scelto.

La modifica cambia il punteggio di CLOSE. Anche se CLOSE non viene estratto, inserirlo tra i primi 20 può portare la probabilità cumulata dei token in testa sotto la soglia 0,95. Un altro token ordinario entra così tra quelli ammessi. La stessa estrazione può scegliere un token diverso. Su 18 delle 31 coppie con H16.3 la prima differenza riguarda due token ordinari. Nelle altre 13 la variante chiude prima.

| Percorso | Corrette | Errate | Invalide | Incompiute | Emessi | Ragionamento | Corrette perse rispetto a Originale |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Originale | 10 | 4 | 4 | 13 | 64.058 | 63.441 | 0 |
| H16.3 | 14 | 12 | 5 | 0 | 14.143 | 13.444 | 3 |
| H16.2 | 14 | 11 | 5 | 1 | 22.216 | 21.552 | 0 |
| Replay P119 | 15 | 4 | 3 | 9 | 45.286 | 44.809 | 0 |

Una risposta errata viene corretta. Tre incompiute e una invalida diventano corrette. Un’altra incompiuta diventa errata. Su Breve si guadagnano due corrette (6/11) con il 13,1% di token emessi in meno. Su Esteso si guadagnano tre corrette (9/20) con il 31,1% in meno. Il risparmio complessivo del 29,3% esclude il costo della selezione. H16.2 usa 23.070 token emessi in meno con una corretta in meno nel totale. Il Lab applica la regola anche a H37, H16.2 e H29 come controlli esplorativi.

## Quanto spiega il momento della scelta?

Seleziona esattamente cinque percorsi modificati su Breve e otto su Esteso. Tra le selezioni che costano al massimo 45.286 token emessi, 1.151.620 su 38.898.015 (2,96%) guadagnano almeno cinque corrette senza perderne nessuna. Ora mantieni anche il numero di selezioni per fascia temporale. Usa l’indice della prima differenza contando da zero e inizia una nuova fascia a 80, 128, 192, 256, 384 e 512. La quota sale a 2.662 su 12.941 (20,57%). Tutte le 19.200 selezioni abbinate per tempo evitano perdite ancora prima del filtro sul costo. Le perdite cadono nelle fasce dove la regola sceglie sempre Originale. Questi conteggi descrittivi lasciano aperta la capacità predittiva della regola.

Congela una regola prima di valutare domande e semi nuovi. Verifica la parità dei prefissi in esecuzione nativa, confronta H16.2 e un controllo a parità di tempo, riporta ogni categoria di errore e includi il costo delle letture. Ripeti in modo indipendente. La [teoria dell’accoppiamento](https://arxiv.org/abs/2408.07978) suggerisce un controllo separato del campionatore. Cambiare accoppiamento può modificare i percorsi appaiati a parità di distribuzioni marginali.

## Quando CLOSE ha probabilità zero

Il Lab mostra un esempio sintetico di [campionamento top-p](https://arxiv.org/abs/1904.09751) dopo il filtro top-k. Portando solo il peso di CLOSE prima del filtro da 0,01 a 2 entra un quarto token ordinario. La probabilità del primo scende dal 62,50% al 60,61%. L’estrazione 0,61 ora sceglie il secondo. Dopo il filtro CLOSE ha probabilità zero in entrambi i casi.

Ecco il [calcolo](../../research/screen/nucleusWindow.js). Ordina K pesi ordinari dal maggiore al minore. Indica con Sⱼ la somma fino a j, con n il primo indice per cui Sₙ ≥ p Sₖ, con a il peso successivo (zero alla fine) e con c il peso di CLOSE sulla stessa scala. A parità di peso precedono i token ordinari. Entra esattamente un token ordinario in più mentre CLOSE resta escluso quando

```text
Sₙ / p − Sₖ₋₁ < c ≤ a
```

La disuguaglianza a sinistra porta i primi n token sotto la nuova soglia p(Sₖ₋₁ + c). Quella a destra garantisce che il token ordinario successivo preceda CLOSE e basti a raggiungerla. Con la stessa estrazione sulla cumulata, la probabilità di scegliere token diversi attraversando questa soglia vale a/(Sₙ + a) per la somma dei rapporti Sⱼ/Sₙ da 1 a n. Ogni termine conta un intervallo distinto percorso da un confine mobile. Nell’esempio il risultato è 7,61% sulle estrazioni uniformi. Un accoppiamento massimale lo riduce al 3,03% mantenendo entrambe le distribuzioni. Questo calcolo è indipendente dai voti GPQA.

## Riproduzione

Il Lab ricalcola ogni selezione dall’[aggregato pubblico](../../research/screen/first-divergence-v1.json). Per ogni gruppo è presente una matrice 4 × 4 ordinata per righe, Originale per variante, più due totali per ciascuna misura di token. L’ordine è corrette, errate, invalide e incompiute. In caso di dati mancanti la vista si disattiva. Con l’archivio locale originale sigillato, confronta byte per byte l’[esportazione in sola lettura](../../research/screen/first_divergence.py) dalla radice del progetto.

```sh
python3 -IB research/screen/first_divergence.py | cmp - research/screen/first-divergence-v1.json
```

L’esportazione legge una sola volta 248 sequenze registrate, inclusi 124 riferimenti riutilizzati. Esclude prompt, soluzioni, sequenze di token e risultati per singola domanda. Sia il Lab sia l’esportazione funzionano senza avviare il modello.
