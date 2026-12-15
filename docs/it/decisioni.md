# Dalla proposta al benchmark

[Flusso attuale](gruppi-gpqa.md) · Breve, Esteso con selezione e pilota da 128K. I piani precedenti restano consultabili.

[English](../decisions.md) · [Home → Decisioni](http://127.0.0.1:5173/#home/decisions/it) · [Piano serale archiviato](serata.md) · [Contratto per gli agenti](../../research/SCOUT.md)

**Parti dalla decisione che cambierebbe la prossima prova.** Il metodo corregge una risposta errata, evita un formato invalido, riduce il lavoro o riproduce la stessa sequenza più velocemente? Ogni obiettivo richiede un controllo adatto. Quando arriva una nuova idea il piano in corso resta invariato.

## Ricerca e screening

1. **Ricerca.** Cerca per codice, nome, meccanismo o fonte. Filtra per origine e stato. Un agente propone una scheda bilingue con previsione, costo, controllo e criterio di scarto. Chi la esamina lega una decisione a quella revisione. Solo il passaggio a sviluppo permette di aprire una bozza precompilata. Tieni distinti proposta, simulazione su tracce e ipotesi registrata. [Istruzioni locali](../../research/SCOUT.md).
2. Scegli **Aggiungi al Breve** su un contratto ammesso. Nei [piani di Breve, Esteso e ufficiali](gruppi-gpqa.md) puoi consultare l’ultimo confronto per versione, cambiare la lista e salvare un nuovo giro. Le aggiunte manuali restano visibili. Selezione, conferma scientifica e avvio sono decisioni separate.

## Confronti precedenti in Archivio

1. **Esiti GPQA.** Esamina il [confronto abbinato](http://127.0.0.1:5173/#home/decisions/gpqa/it) per entrambi i gruppi. La [selezione precedente](../../benchmark/ud-selection-v2.json) copre Originale e sette varianti. Nessuna ha superato tutti i [criteri di trasferimento](../../benchmark/bench-ud-transfer-v1.json) in entrambi i gruppi. H16.2 ha conservato le corrette, ma ha introdotto tre nuove errate su Breve e cinque su Esteso. Il totale può nascondere regressioni.
2. **Protocollo P112.** [P112](future-gpqa.md) confronta H39 e H39.1 con le rispettive varianti di partenza H37 e H29, il blocco della seconda chiusura e Originale. Sette configurazioni su 11 domande di Breve e 20 di Esteso danno 217 prove. L’analisi originale di P112 richiede tutte le 217 prove. Le prove in attesa lasciano libero il passaggio a un gruppo approvato separatamente. Confronta il recupero del formato sulle **stesse risposte inizialmente invalide**. Servono almeno due recuperi, un vantaggio sul semplice blocco e zero corrette perse rispetto alla variante di partenza. Un’errata leggibile resta errata.
3. **Valutazione per la replica.** Cerca almeno due errori espliciti corretti rispetto alla variante di partenza e al massimo il 10% di tempo attivo aggiuntivo per gruppo. Home controlla anche cicli, corrette perse e nuove risposte errate, invalide o incomplete in tutti e tre i confronti. Un miglioramento limitato al formato resta isolato. Questa [lettura](../../src/home/screenReview.js) conserva esecuzione e valutazioni originali.

## Conferma indipendente

Le 31 domande sono già note. Il pilota da 12 e lo studio da 84 hanno utilizzato tutte le 96 domande ammissibili di GPQA Extended esterne a Main. Cambiare il seme o l’ordine delle opzioni lascia invariato il gruppo di appartenenza.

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

Misura prima Originale su compiti dedicati al budget. Riserva altri compiti per la valutazione. Fissa per ogni suite il budget minimo utilizzabile, il profilo hardware, il contesto, gli strumenti, i limiti di tempo, la valutazione e le candidate. Autorizza un confronto abbinato per destinazione solo dopo replica, revisione di compatibilità e controllo dell’ambiente. Riporta esiti rigorosi e costi totali inclusi i tentativi falliti. Un solo compito Coq non permette di stimare il punteggio di Terminal-Bench. [Controlli e condizioni di arresto](serata.md).
