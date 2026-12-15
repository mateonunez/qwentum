# Future · GPQA su Unsloth

[English](../future-gpqa.md) · [Home](http://127.0.0.1:5173/#home/ud-future/it) · [Piano fissato](../../benchmark/bench-ud-future-v1.json) · [Osservazioni precedenti](../../benchmark/ud-future-screen-v1.json)

## Perché P112

Dopo la prima chiusura naturale del ragionamento, ripristinare il punteggio originale del token di chiusura migliora la risposta? Lo [studio precedente su Compact](fase-memoria.md) suggerisce una prova separata su Qwen4 UD-IQ3_XXS. Riprendiamo le 11 domande di Breve e le 20 di Esteso già viste nella selezione. I due gruppi hanno domande distinte. Entrambi sono esplorativi.

Nelle 248 prove storiche su Unsloth ci sono nove risposte con più chiusure su sette domande distinte, tutte in Esteso e tutte non valide. Solo H37 e H29 ripetono la chiusura su almeno due domande diverse ciascuna. Il fenomeno riguarda quattro delle sei risposte non valide di H37 e due delle tre di H29. Breve serve a individuare regressioni dove in precedenza non avevamo osservato il problema.

| Configurazione | Fino alla prima chiusura inclusa | Token successivi |
| --- | --- | --- |
| Originale, H37, H29 | Ciascuna usa i propri pesi | Regola invariata |
| H39, H39.1 | Rispettivamente H37 e H29 | Ripristino del punteggio originale di CLOSE a ogni passo |
| H37-M, H29-M | Rispettivamente H37 e H29 | Seconda chiusura vietata |

Le sette configurazioni ripartono da zero, ruotando l’ordine a ogni domanda. Prima Breve con 77 prove fino a 1.024 token generati ciascuna, poi Esteso con 140 fino a 4.096. La finestra di contesto è di 6.144 token. Il piano fissa llama.cpp b13267, 31 strati Metal, temperatura 1, top-k 20, top-p 0,95 e seed 74112. Il cambio di punteggio conserva lo stato del campionatore e la cache KV. Ogni sequenza deve coincidere con quella di riferimento fino alla prima chiusura. I controlli invariati e le sequenze senza chiusura richiedono corrispondenza completa.

## Come leggere i risultati

Per ogni gruppo si confronta il ripristino con la variante di partenza, il blocco corrispondente e Originale. Contano solo le domande valutate da entrambe le versioni. Le tabelle distinguono formato recuperato, correzioni di errori espliciti, recuperi da risposte non valide o incomplete, risposte corrette perse, nuovi errori, token di ragionamento, token totali e tempo attivo. Un formato recuperato può contenere una risposta sbagliata. I risparmi usano i totali delle coppie e includono il costo della lettura durante la generazione. Le misure mancanti restano sconosciute.

Per approfondire servono almeno due recuperi di formato rispetto alla variante di partenza e zero risposte corrette perse. Un blocco equivalente e meno costoso chiude l’ipotesi del ripristino. Per la qualità servono anche due passaggi da errata a corretta, al massimo il 10% di tempo attivo aggiuntivo e i [controlli di Home](screening-gpqa.md). Si esaminano entrambi i gruppi prima di scegliere per Matematica e Coding. La conferma richiede nuove domande e una replica indipendente. Il trasferimento automatico è disabilitato.

[P106](rivale-storico.md) osserva solo Originale. Per una lettera valida emessa direttamente, misuriamo quanto spesso la coppia contiene la risposta corretta. Abbiniamo alla lettera scelta il rivale finale, quello storico o la quarta opzione rimasta quando i due rivali differiscono. Lo storico usa i punteggi a 0, 64, 128, 256 e 512 prima della chiusura. Escludiamo dal conteggio confrontabile i casi senza storia, i pareggi e le risposte prive di una lettera diretta valida. La diagnosi lascia invariati risposta e punteggio.

## Controllo offline

Su un’installazione privata già predisposta, eseguire `python -B benchmark/ud_future.py` con le dipendenze dello studio. Aggiungere `--headers <directory>` per compilare prima il componente nativo con le intestazioni previste. Il controllo verifica i risultati storici, le righe iniziali e la proiezione su 3.019 stati registrati. Lascia libero il blocco di esecuzione e non inizializza il modello. La Home pubblica mostra il piano anche senza dati privati.

La generazione richiede un’autorizzazione separata per la versione verificata, una scadenza futura esplicita, il blocco esclusivo e i controlli sulle risorse. Una divergenza nel prefisso condiviso, nella proiezione o nella valutazione ferma il giro per la verifica. Le tracce rimangono private. Lo [studio nativo di sviluppo](studio-nativo.md) e i suoi esiti negativi restano separati.
