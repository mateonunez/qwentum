# Quanto è stabile una risposta sbagliata?

[Confronta le coppie](http://127.0.0.1:5173/#lab/future/P109/it) · [Escludi D1](http://127.0.0.1:5173/#lab/future/P110/it) · [Metodo e riproduzione](../../research/screen/ANSWER-STABILITY.md) · [Dati](../../research/screen/answer-stability-v1.json)

**P109.v1 e P110.v1 scartate. P111.v1 in attesa.** Abbiamo riutilizzato dati già osservati. Nessun nuovo punteggio, nessun intervento sulle generazioni.

## P109 · La stabilità a parità di sicurezza

Usiamo le scelte A–D con ragionamento disattivato. Per ogni domanda misuriamo quanto si spostano i quattro punteggi dopo la modifica a 294°, tolto lo spostamento comune. Accoppiamo una scelta corretta con una errata, imponendo stessa lettera e probabilità distanti al massimo due punti percentuali. Prendiamo prima le coppie più vicine, senza riutilizzare domande. Ricostruiamo poi le coppie imponendo anche la stessa seconda scelta.

| Gruppo | Si muove meno la corretta | Anche la stessa seconda scelta |
| --- | ---: | ---: |
| Diamond, 198 domande | 24/42 | 14/34 |
| Main fuori da Diamond, 250 domande | 37/64 | 21/43 |

I quattro intervalli descrittivi al 95% comprendono il 50%. Cambiano anche le domande selezionate. La fase era stata scelta su Diamond. Per misurare lo spostamento dal vivo servirebbe una seconda esecuzione. La distanza dal confine ricavata con le sole righe Q8 dà quasi lo stesso ordinamento del semplice margine.

Con ragionamento High usiamo a parte le due finestre di H36 prima della chiusura. Lo spostamento minore favorisce la scelta corretta in 4/12 confronti in Breve e 24/52 in Esteso. Le finestre sono disponibili per 8 e 17 domande. Qui le domande si ripetono e manca il controllo sulla sicurezza finale.

## P110 · La direzione

Usiamo i 32 stati prima di ogni checkpoint e i 32 precedenti. Proiettiamo il movimento sull’asse della prima e della seconda scelta fornite dalla chiusura forzata. Ai passi 64, 128, 256 e 512 solo tre delle sei domande presentano sia scelte corrette sia errate. La direzione favorisce il momento corretto in 8/11 confronti, il margine finale in 6/11. Togliendo D1 rimangono 4/7 contro 6/7. Nascondendo la seconda scelta, la direzione ritrova il rivale storico in 8/24 casi contro 10/24 della media nativa. Senza nessuna delle due lettere ritrova il vincitore in 6/24 casi.

## [P111 · La parte invisibile](http://127.0.0.1:5173/#lab/future/P111/it)

Quattro punteggi a cui togliamo la media hanno al massimo tre componenti indipendenti. Nello stato di 2.048 dimensioni restano quindi almeno 2.045 direzioni lungo cui lo stato può cambiare senza alterare le probabilità relative A–D. Nelle righe Q8 osservate il rango è tre. Usando cinque domande per volta abbiamo stimato sui soli punteggi la media storica prima di ogni checkpoint. Poi abbiamo corretto la previsione con il residuo dello stato. Escludendo la lettera vincente della chiusura forzata ritroviamo il rivale in 13 casi su 24 contro 12 dei soli punteggi, 11 della media per istante e 11,34 in media con 44 permutazioni di controllo per gruppo. L’errore quadratico medio sale da 5,529 a 5,629. Togliendo D1 dal conteggio entrambe le letture arrivano a 12/20. Le altre stime hanno ancora D1 tra i dati di sviluppo. Servono nuove domande e una verifica separata della correttezza. Nessuna promozione a Matematica o Coding.
