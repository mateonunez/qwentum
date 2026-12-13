# Calcolo quantistico e simulazione classica

[English](../../QUANTUM-COMPUTING.md) · **Italiano** · [Documentazione](../it.md) · [Pesi del modello](pesi.md)

**Quale informazione possiamo estrarre da una misura e quanto costa ottenerla?** Un circuito cambia molte ampiezze contemporaneamente. Ogni esecuzione restituisce di solito una sola stringa di bit. Un algoritmo utile organizza l’interferenza per rivelare la proprietà che ci interessa. Anche nella simulazione classica, stimare una sola osservabile può costare molto meno che ricostruire lo stato intero.

## Vedere un segno

Un qubit puro ha stato `α|0⟩ + β|1⟩` con ampiezze complesse e `|α|² + |β|² = 1`. In base Z le due probabilità sono i moduli al quadrato. Una fase comune lascia invariate le probabilità in qualsiasi base. Una fase relativa può cambiare ciò che osserviamo dopo una trasformazione.

Applica una porta Hadamard H a `|0⟩`. Ottieni `(|0⟩ + |1⟩)/√2`. La porta Z inverte il segno della seconda ampiezza. Entrambi gli stati danno 0 e 1 con probabilità ½ in base Z. Una seconda H li distingue perfettamente. Il primo produce 0, il secondo 1. Una miscela classica equiprobabile resta casuale. Vedi gli appunti di Preskill sugli [stati](https://www.preskill.caltech.edu/ph219/chap2_15.pdf) e sulle [misure](https://www.preskill.caltech.edu/ph219/chap3_15.pdf).

Aggiungi un secondo qubit a zero e una X controllata dal primo qubit in sovrapposizione. La coppia di Bell `(|00⟩ + |11⟩)/√2` è uno stato puro che non si scompone in due stati indipendenti. Ciascun qubit preso da solo ha matrice densità `I/2`. Con una matrice densità `ρ` il valore atteso dell’osservabile `A` è `Tr(ρ A)`.

## Cosa estrae un algoritmo

| Tecnica | Esempio verificabile | Costo da considerare |
| --- | --- | --- |
| Trasformata di Fourier quantistica e stima di fase | Se `U` ha fase propria 3/8, tre qubit di controllo e una trasformata inversa ideale restituiscono 3 sul corrispondente autovettore. | Preparazione dell’ingresso e potenze controllate di `U`. Per leggere tutti i coefficienti occorrono altre misure. |
| [Shor](https://arxiv.org/abs/quant-ph/9508027) | Le potenze di 2 modulo 15 percorrono 1, 2, 4, 8. L’ordine è 4. I massimi comuni divisori di 15 con 2² ± 1 danno 3 e 5. | Aritmetica modulare, ricostruzione delle frazioni e verifica dei candidati. |
| [Grover](https://arxiv.org/abs/quant-ph/9605043) | Tra quattro ampiezze, cambia segno alla prima. Riflettendo `(−½,½,½,½)` rispetto alla media ¼ ottieni `(1,0,0,0)`. | La ricerca ideale di un elemento richiede un numero di interrogazioni dell’ordine di √N. Il costo di riconoscere una soluzione e di accedere ai dati resta da pagare. |

In Qwentum, se per marcare una modifica promettente dobbiamo prima valutare il modello su ogni candidato, abbiamo già sostenuto quel costo. Per parlare di vantaggio occorre includere la preparazione, la verifica e la lettura del risultato.

## Come scegliere una rappresentazione

Un vettore di stato denso contiene `2ⁿ` numeri complessi. A 30 qubit in complex128 occupa 16 GiB prima delle aree di lavoro. Una matrice densità densa contiene `4ⁿ` valori. Per circuiti Clifford si possono usare gli stabilizzatori. Per sistemi aperti e dissipazione si può integrare l’equazione maestra. La [guida tecnica](../../QUANTUM-COMPUTING.md#pick-a-classical-representation) raccoglie i riferimenti ad Aer, Cirq, QuTiP e alle reti tensoriali.

Una rappresentazione MPS dispone i tensori in una catena. A ogni taglio il rango di Schmidt determina la dimensione minima del legame per una rappresentazione esatta. Lo stato GHZ richiede due termini per ogni taglio non banale. Per molte coppie di Bell indipendenti, ogni coppia divisa dal taglio raddoppia il numero di termini.

### Quando 100 qubit sono più semplici di 16

Le [misure registrate l’11 dicembre](../../QUANTUM-COMPUTING.md#why-100-qubits-can-be-easier-than-16) usano Qiskit 2.6.3 e Aer 0.18.4 su M4 Pro. Si contano solo gli array MPS restituiti alla fine, escludendo memoria temporanea e costi del simulatore.

| Qubit | Ordine delle coppie | Massimo legame | Array finali |
| ---: | --- | ---: | ---: |
| 16 | Partner adiacenti | 2 | 1.208 byte |
| 16 | Prime metà poi seconde metà | 256 | 2.802.272 byte |
| 100 | Partner adiacenti | 2 | 7.592 byte |
| 100 | Prime metà poi seconde metà | 2⁵⁰ teorico | Nessuna allocazione MPS |

Con 100 qubit entrambe le disposizioni hanno superato 256 verifiche di concordanza delle coppie. Per i partner separati è stato usato un simulatore a stabilizzatori. Il costo dipende quindi anche dall’ordine dei qubit e dalla rappresentazione scelta.

La concordanza in base Z può provenire anche da una miscela classica di 00 e 11. In base X una coppia di Bell ha dato 4.096 concordanze su 4.096. Misurando prima il primo qubit in Z e ignorando l’esito, le concordanze in X sono scese a 2.049 su 4.096. In Z rimanevano perfette.

Nel [programma GHZ a 12 qubit](../../QUANTUM-COMPUTING.md#test-the-sign-on-12-qubits) ogni risultato in X ha un numero pari di bit a uno. Invertendo il segno di un ramo con `ghz.z(0)` la parità diventa dispari. In Z i due risultati possibili restano gli stessi. Il codice e le versioni esatte sono nell’esempio collegato.

## Dal simulatore a un vantaggio misurato

Un codice a ripetizione su tre qubit può rilevare un singolo errore di bit dalle parità senza leggere le ampiezze logiche. Un errore di fase può ancora sfuggire. Un codice di distanza `d` corregge fino a `floor((d−1)/2)` errori arbitrari con recupero ideale. Un calcolo tollerante ai guasti deve proteggere anche porte, misure e recupero.

In chimica, VQE ottimizza classicamente un circuito per ridurre l’energia attesa. In ottimizzazione, QAOA alterna fasi legate al costo e operazioni di mescolamento. Per confrontarli con strumenti classici, fissa istanza, precisione, probabilità di successo, budget e metodo di riferimento. Misura il costo complessivo. Distingui sempre una stima teorica, una simulazione e un’esecuzione su hardware reale.

[Preskill](https://www.preskill.caltech.edu/ph229/) · [Nielsen e Chuang](https://assets.cambridge.org/97811070/02173/toc/9781107002173_toc.pdf) · [de Wolf](https://arxiv.org/abs/1907.09415) · [Ulteriori fonti e risultati](../../QUANTUM-COMPUTING.md#what-would-count-as-an-advantage)
