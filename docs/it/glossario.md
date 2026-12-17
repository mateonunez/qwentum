# Glossario di Qwentum

[English](../../CONTEXT.md) · **Italiano** · [Documentazione](../it.md)

| Termine | Uso nel progetto |
| --- | --- |
| Originale | Il modello di riferimento senza modifiche, nella configurazione di quella prova. Confrontalo con le varianti dello stesso protocollo. |
| GPQA | Domande scientifiche di livello specialistico con quattro opzioni. Breve ed Esteso sono i due gruppi scelti da Qwentum per lo screening. |
| Token | Una porzione di testo o un simbolo speciale che il modello elabora. Una parola può occupare più token. |
| Laboratorio | Esperimenti nel browser su una porzione fissa di pesi BF16. Proiezione e inversione sono misure numeriche. |
| Ultima | Il confronto su Qwen4 Compact, con piani, diagnostica e risultati. |
| Giro | Selezione salvata per una fase, con controlli, evidenze, budget e ordine delle prove. Una nuova selezione conserva i giri precedenti. |
| Avvio programmato | Autorizzazione locale per un solo avvio del giro GPQA nel minuto scelto. L’ora di pausa ne limita la durata. La sessione live mostra i progressi effettivi. |
| Prenotazione | Finestra proposta per esaminare un benchmark ufficiale. Salvarla non autorizza l’esecuzione di una prova. |
| Proposta · P | Idea con un meccanismo, un controllo e una condizione che la smentirebbe. Il costo previsto dipende dalle ipotesi dichiarate. |
| Studio · R | Esperimento di ricerca archiviato. Il numero di esecuzione distingue un programma e il suo risultato. |
| Metodo · H | Intervento o regola di decisione. Controlla nella scheda su quali prove è stato misurato. Anche i riferimenti come Original hanno una scheda. |
| Revisione | Modifica di una proposta con una previsione e un riferimento alla versione precedente. Una bozza può esistere solo nel browser che l’ha creata. |
| Pannello | Domande ordinate con lo stesso protocollo e limite di uscita. Breve ed Esteso usano domande diverse. |
| Variante | Una configurazione sul pannello. I suffissi sono significativi. H16 e H16.1 sono varianti distinte. |
| Coppia | Variante e riferimento sulla stessa domanda in condizioni confrontabili. Una riga mancante rimane assente. |
| Supplemento | Estensione con versione, criteri di ammissione, controlli e avanzamento propri. |
| Replay | Riutilizzo di segnali registrati. Per sapere cosa succede dopo un cambio del token scelto occorre generare di nuovo il seguito. |
| Ricevuta | Evidenza di un’esecuzione. L’impronta identifica il contenuto. La data della decisione richiede una prova separata. |
| Trasferimento | Valutazione su un nuovo compito. Una strategia per domande a scelta multipla può richiedere modifiche per risposte aperte. |

## Leggere un confronto

Un esito **corretto** o **errato** richiede una risposta valutabile. **Formato non valido** indica una violazione delle regole di risposta. **Incompleta** indica che la generazione si è interrotta. **In attesa** indica che manca ancora la valutazione.

La [**revisione semantica**](gruppi-gpqa.md#interpretare-le-scelte-fuori-formato) aggiunge una seconda lettura della scelta finale. Conserva il voto originale sul formato e lo stesso denominatore.

Una **correzione** porta un errore a una risposta corretta. Un **recupero** risolve una prova non valida o incompleta. Una **perdita** trasforma una risposta corretta in qualsiasi altro esito valutato. Un pareggio in classifica può quindi nascondere sia guadagni sia perdite.

I **token di ragionamento** sono inclusi nei token generati. Il **tempo attivo** misura il lavoro conteggiato nel confronto. Il **tempo trascorso** comprende anche pause e monitoraggio. Home divide i token generati per i secondi attivi. Per confrontare le velocità verifica le [condizioni di esecuzione](../../benchmark/ULTIMA.md#resource-envelope).

[Metodi e misure](metodi.md) · [Catalogo](ipotesi.md) · [Selezione delle ipotesi](../../benchmark/HYPOTHESIS-PIPELINE.md)
