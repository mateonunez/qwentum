# Future-Weight Programming

[Apri il laboratorio](http://127.0.0.1:5173/#lab/future/P102/it) · [Metodo e formule in inglese](../../research/screen/FUTURE-WEIGHTS.md)

È il nome di lavoro che usiamo per una domanda. Possiamo osservare come prosegue un ragionamento già registrato e scrivere nei pesi una regola utile mentre il modello sta ancora ragionando? Al momento della decisione la regola può usare solo ciò che è già disponibile.

## Tre prove su Qwen4 Compact

1. **[P102 · La soglia](http://127.0.0.1:5173/#lab/future/P102/it)**. Scegli D2. A sinistra H16.3 chiude al passo 256, a destra H37 al passo 80. Al 50% il ragionamento resta aperto fino a 512. Al 48% la conversione in Q8 cambia la chiusura da 256 ad aperta. Il primo attraversamento dello zero può spostarsi di colpo anche se ogni singolo margine varia con continuità. Correggere solo due punti riproduce 1 chiusura su 6. Versione scartata.
2. **[P103 · Le protezioni](http://127.0.0.1:5173/#lab/future/P103/it)**. Con 1.830 vincoli sui prefissi ritroviamo 6 chiusure su 6 per tutte le 11 intensità dal 95% al 105%. Escludendo una traccia alla volta dalla correzione ne ritroviamo 2 su 6. Ricalcolando anche i pesi di partenza, 0 su 6. In D4 e D6 il controllo di intensità fallisce già per H37 ricalcolata. La regola resta in attesa. Una chiusura diversa potrebbe comunque dare una risposta corretta.
3. **[P101 · Il costo](http://127.0.0.1:5173/#lab/future/P101/it)**. Una riga ausiliaria di 64 pesi valuta una continuazione proposta dal testo. Pensala come una previsione di quanti token converrà controllare insieme. Con un costo aggiuntivo di un passo per blocco, il risparmio simulato è 4,36% contro 5,37% del solo testo. Sono 56 token anticipati in più e 87 verifiche in più. Anche gratis il guadagno relativo sul testo si ferma al 2,15%, sotto il 10% richiesto. Versione scartata.

Le sei tracce sono già state usate per lo sviluppo. I risultati riguardano il momento della chiusura e una stima del costo. Nessuna nuova risposta è stata valutata e nessun peso è stato installato. Il prossimo controllo utile è cercare intervalli di chiusura in cui la risposta rimanga corretta su altre domande, includendo il costo delle prove.

Per riprodurre le verifiche con gli input locali consulta [i comandi e le impronte](../../research/screen/FUTURE-WEIGHTS.md#evidence-boundary-and-reproduction). I dati aggregati sono in [v1](../../research/screen/future-weights-v1.json) e [v2](../../research/screen/future-refit-v2.json).
