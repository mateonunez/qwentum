# Distillare il rivale storico

[Laboratorio](http://127.0.0.1:5173/#lab/future/P104/it) · [P106](http://127.0.0.1:5173/#lab/future/P106/it) · [P108](http://127.0.0.1:5173/#lab/future/P108/it) · [Metodo e riproduzione](../../research/screen/HISTORICAL-RIVAL.md) · [Dati e impronte](../../research/screen/historical-rival-v1.json)

**Decisione di sviluppo.** Scartiamo P104, P105 e P107 nella versione v1. Teniamo P106 in osservazione e P108 in attesa di dati. Nessuna delle cinque proposte giustifica una nuova prova prima di Matematica e Coding. Nessuna richiesta al modello, nessun peso installato, nessun nuovo punteggio.

## Trovare una seconda risposta

H33.1 legge cosa risponderebbe il modello se chiudesse prima. Fra le alternative alla risposta finale prende quella più forte nella media storica. Confronta le due risposte presentandole in entrambi gli ordini. Su E32 ha corretto un errore, pagando otto richieste extra. Su tutto l’Esteso ha pagato 125 richieste e 80.251 token di ingresso aggiuntivi.

Abbiamo ricostruito i punteggi relativi e usato le quattro righe Q8 originali di Qwen4 Compact. Per ogni prova di distillazione una domanda resta interamente fuori dalla stima. I cinque stati sono ai passi 0, 64, 128, 256 e 512. La chiave serve a ripristinare l’ordine dei punteggi e a valutare la coppia. La previsione non la riceve. La risposta di riferimento è quella della chiusura forzata archiviata. Quattro tracce su sei raggiungono il limite. Non abbiamo una verifica token per token tra le due registrazioni.

| Metodo | Stesso rivale su 6 | Soluzione nella coppia su 6 |
| --- | ---: | ---: |
| Secondo finale | 5 | 5 |
| Righe originali sulla media | 3 | 4 |
| Righe originali al passo 512 | 2 | 5 |
| P104, correzione Q8 sulla media | 2 | 4 |
| P105, correzione Q8 su un solo stato | 1 | 4 |
| P106, quarta alternativa con secondo forzato | 4 | 5 |
| P107, quarta alternativa con passo 512 | 1 | 4 |
| Rivale storico | 6 | 6 |

Spostando gli obiettivi tra domande otteniamo 2/6 per entrambi i modelli distillati. P106 recupera D6 e perde D1 nella copertura della soluzione. Una lettura richiede 8.704 byte e 8.192 moltiplicazioni con accumulo. P107 ne usa due. Accedere agli stati e trasferire i dati costa tempo. Il vantaggio reale resta da misurare.

## P106 · La quarta alternativa

Se risposta, secondo finale e rivale nativo sono diversi, resta una sola alternativa. Se i due rivali concordano, teniamo quello comune. Questa regola è nata dopo aver visto E32. I dati storici usano il secondo di una chiusura forzata. Servono i punteggi naturali già disponibili durante la generazione per poter eliminare quella richiesta.

| Gruppo | Idonee | Confrontabili | Secondo | Nativo | P106 | P106 fuori dai primi due |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Breve | 10/11 | 10 | 7 | 6 | 4 | 0/3 |
| Esteso | 18/20 | 16 | 10 | 6 | 9 | 4/6 |

Tra le idonee richiediamo lo stesso percorso e lo stesso vincitore naturale e forzato. Il filtro dei rivali scartati richiede di conoscere già il risultato. Sui dieci disaccordi osservabili in Esteso vince cinque volte il secondo, quattro il complemento e una il rivale nativo. Una scelta casuale tra secondo e complemento ne troverebbe in media 4,5. Cambiare sempre al disaccordo perderebbe E39, E27 ed E30.

## P108 · Quando cambiare

Il margine più debole è la media dei due vantaggi meno metà della loro distanza. E32 supera zero di appena 0,01477. E39 scende a −1,05183. E88 si ferma a −0,00339. E52 passa con +0,05050 e resta errata. La sola media farebbe perdere E41 ed E49. Sono margini del verificatore storico.

Vogliamo stimare dai pesi due quantità, il vantaggio medio e la sensibilità all’ordine. La prima cambia segno invertendo la coppia, la seconda resta uguale. Cambieremmo risposta solo se la differenza superasse un errore calibrato a parte. Mancano stati e margini per le stesse coppie di sviluppo. Nessun peso P108 è stato stimato.

Per riaprire la pista servono gruppi nuovi, con i punteggi naturali già osservabili e il costo delle etichette separato. Tutti i gruppi già visti e le loro varianti restano esclusi dalla conferma. Confronto con H16.3, Original e il controllo senza penalità. Servono almeno due correzioni esplicite, nessuna perdita di risposte corrette, nessun aumento netto di errori, risultati non validi o incompleti, zero richieste extra e al massimo il 10% di tempo attivo aggiuntivo. Restano necessarie una verifica indipendente, una ripetizione e una valutazione distinta per le prove a risposta aperta.
