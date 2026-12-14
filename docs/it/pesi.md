# Programmare i pesi di un modello

[English](../../WEIGHT-SPACE-PROGRAMMING.md) · **Italiano** · [Documentazione](../it.md) · [Laboratorio](http://127.0.0.1:5173/#lab/weights/it)

Nel *weight-space programming* si leggono i parametri di una rete per capire quale calcolo eseguano, poi si costruisce una modifica esplicita. In Qwentum possiamo seguire la stessa idea in tre passaggi. Prima osserviamo i pesi, poi misuriamo l’effetto locale della modifica, infine confrontiamo le risposte del modello.

## Quale parte del calcolo cambia?

Una proiezione calcola `W a`. La colonna `j` contribuisce con il vettore `W[:, j]` moltiplicato per l’attivazione `a[j]`. Sottrarre `u` a quella colonna cambia l’uscita di `−u a[j]`.

```text
W  = [[2, 1],     W' = [[2, 0],
      [0, 3]]           [0, 3]]

a = (4, 2)   →   W a = (10, 6)   →   W' a = (8, 6)
a = (4, 0)   →   W a = ( 8, 0)   →   W' a = (8, 0)
```

Il secondo ingresso non cambia perché la seconda componente è zero. Qualunque altro ingresso che attivi la stessa colonna può risentirne. Per questo una modifica a pochi pesi richiede anche prove su domande che vogliamo preservare.

## Riprodurre l’interferenza

Apri il [Laboratorio](http://127.0.0.1:5173/#lab/weights/it) seguendo la [guida locale](ambiente.md). L’[estratto](../../public/qwen4.bf16) contiene la proiezione di uscita dell’esperto condiviso allo strato 39 di Qwen4, con 2.048 righe e 512 colonne, più 13 righe della matrice di uscita. Il [codice](../../src/physics.js) espone l’impronta e la provenienza.

1. Seleziona le colonne 233 e 466. Gli indici partono da zero. Ogni coppia di righe adiacenti diventa la parte reale e quella immaginaria di un numero complesso.
2. Fissa l’angolo di mescolamento a 45°. Con fase relativa di 90°, il primo valore della riga 8 diventa `(W[8,233] − W[9,466]) / √2`, circa −0,023651 prima dell’arrotondamento.
3. Porta la fase a 347°. Osserva la proiezione lungo la direzione scelta e confronta i valori dopo la conversione in BF16.

```text
A′ = cos θ A + exp(iφ) sin θ B
B′ = cos θ B − exp(−iφ) sin θ A
```

Le due uscite conservano tutte e quattro le componenti reali. Lo stesso calcolo si può eseguire come rotazione reale in quattro dimensioni. La scelta delle coppie è parte dell’esperimento.

| Fase | Valori BF16 cambiati su 4.096 | Proiezione della prima colonna | Errore relativo dopo l’inversione |
| --- | ---: | ---: | ---: |
| 90° | 4.086 | −0,106120 | 0,1630% |
| 347° | 4.086 | −0,012737 | 0,1612% |

Per verificare le quantità locali usa `node --test src/physics.test.js`. L’arrotondamento può rendere imperfetta l’inversione. Per ripristinare il modello esattamente conserva sempre i byte originali.

### Perché 347°?

La direzione `u` deriva dalla differenza normalizzata tra due medie di vettori lessicali, una associata a parole come *Wait* e *However*, l’altra a parole come *Therefore* e *Thus*. La sua relazione con la qualità del ragionamento è un’ipotesi. Prima dell’arrotondamento, fissato l’angolo di mescolamento, la fase che massimizza la proiezione della prima colonna è `atan2(uᵀJB, uᵀB)` modulo 360°. Qui `J` ruota ogni coppia di 90° e il risultato è 346,9737°.

Con ingresso `h` fisso, la variazione proiettata a 347° vale circa `0,1130298 h[233] + 0,0351035 h[466]`. Anche il segno dipende dalle attivazioni. Per confrontare le prestazioni occorre lasciare generare il modello.

### Il controllo sulle risposte

Il [confronto accoppiato](../../benchmark/README.md) ha usato Qwen4 Compact ripristinando in entrambi i file la proiezione BF16 dello strato 39. Il motore la serviva in Q8_0. Le altre matrici restavano quantizzate. Il pannello locale è distinto da GPQA.

- In inglese, entrambe le configurazioni danno 39 risposte corrette su 48. Le probabilità del primo token cambiano su ogni domanda, le sequenze generate coincidono tutte.
- In italiano, le corrette passano da 33 a 32 su 48. Ripristinando la matrice originale in un processo nuovo si torna a 33.

## Riflessione, misura e quantizzazione

Per una direzione unitaria `u` la riflessione di Householder è `w′ = w − 2u(uᵀw)`. Con `w = (4, 3)` e `u = (0, 1)` ottieni `(4, −3)`. La lunghezza resta 5. Se interpreti i vettori normalizzati come ampiezze, le probabilità sui due assi restano identiche. Lungo la diagonale `(1,1)/√2` passano invece da 49/50 a 1/50. La [scelta della base](quantistica.md) rende visibile il segno. Il modello linguistico calcola le probabilità dei token con un procedimento diverso.

Nel [controllo sui 40 strati](../../WEIGHT-SPACE-PROGRAMMING.md#qwen4-experiment--11-december-2026), modificare 64 colonne per strato e riquantizzare in Q8_0 ha toccato anche valori fuori selezione. Una scala è condivisa da un blocco di 32 pesi. Scegliere due blocchi allineati elimina quelle modifiche collaterali, ma intercetta una quota mediana della proiezione al quadrato del 18,40% contro 53,25% con le colonne più intense.

Per una verifica seria, fissa la modifica prima del test, confrontala con una direzione casuale di pari norma, misura i pesi decodificati e separa le domande di sviluppo da quelle indipendenti. Consulta i [metodi](metodi.md) per capire come trattare errori e recuperi e le [prove sui pesi futuri](pesi-futuri.md) per vedere cosa accade quando si esclude una traccia.
