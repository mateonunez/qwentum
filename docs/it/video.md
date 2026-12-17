# Le ipotesi raccontate in video

[English](../films.md) · [Ipotesi](ipotesi.md) · [Apri il catalogo](http://127.0.0.1:5173/#hypotheses/it)

**Cerchi una guida al portale?** La [simulazione](guida-visiva.md#trascrizione-e-comandi) usa dati sintetici per mostrare come programmare un giro. Non presenta risultati sperimentali.

I tre video di ricerca qui sotto sono inclusi nel repository. Dopo aver [avviato l’app locale](../it.md#avvio-rapido), sceglili dal catalogo, da una scheda collegata o dal Lab. Puoi guardarli e leggere le trascrizioni senza modello o risultati privati. Il lettore offre capitoli, sottotitoli italiani e inglesi, trascrizione con tempi selezionabili e collegamento all’esperimento. Se il file MP4 non è riproducibile, la trascrizione si apre automaticamente.

| Episodio | Cosa osservare | Limiti delle prove |
| --- | --- | --- |
| [Residual Horizon](http://127.0.0.1:5173/#hypotheses/video-residual-horizon/it) · 2:11 · [MP4](../../src/films/media/residual-horizon/film.mp4) · [Trascrizione](../../src/films/media/residual-horizon/it.vtt) | Possiamo indovinare il secondo token anche se sbagliamo il primo? | Analisi successiva a [P117.v1](../../public/docs/cards/proposal/P117.it.md). Il video valuta due posizioni dopo un token obbligato. P117 propone blocchi di quattro token. |
| [Tre risposte. Un errore?](http://127.0.0.1:5173/#hypotheses/video-first-agreement/it) · 1:08 · [MP4](../../src/films/media/first-agreement/film.mp4) · [Trascrizione](../../src/films/media/first-agreement/it.vtt) | Quando rischiamo di fermarci su una risposta sbagliata? | Analisi successiva a [P118.v1](../../public/docs/cards/proposal/P118.it.md). L’accordo fra tre risposte è una regola diversa da quella basata sui punteggi e sul movimento. Vedi lo [studio nativo](studio-nativo.md). |
| [Il prezzo di un punto](http://127.0.0.1:5173/#hypotheses/video-one-point/it) · 1:18 · [MP4](../../src/films/media/one-point/film.mp4) · [Trascrizione](../../src/films/media/one-point/it.vtt) | Una correzione, un recupero e una perdita danno una risposta corretta in più. | [H37 e H16.3 su E33](http://127.0.0.1:5173/#lab/view/H37/long/H16.3/reasoning/E33/it). Il confronto include tutte le 20 domande dell’Esteso su Compact. |

## Come leggere i numeri

I due video sulle proposte presentano analisi esplorative su sei domande di sviluppo. Le schede pubbliche e il Lab spiegano i metodi di partenza. Gli stati interni e le continuazioni rimangono privati. Il lettore pubblico non può ricalcolare le due analisi successive.

- In Residual Horizon lo stato completo indovina 16 coppie contro 9 del testo su 657 posizioni. Con altri due semi sulle stesse domande otteniamo 7 contro 0 su 554 posizioni. Nel confronto a un passo su 861 posizioni, tolta la direzione del token attuale restano 120 corrispondenze contro 121 dello stato completo. Il limite a posteriori di 102 / 3.020 (3,38%) esclude il costo di verifica. Il risparmio di tempo resta da misurare.
- Dopo la chiusura forzata in ciascuno dei 35 punti riavviamo il campionatore con gli stessi tre semi (74115–74117). Ogni ramo ha un limite di otto token. Dei 20 accordi unanimi, 10 sono sbagliati. Fermarsi al primo accordo porterebbe le corrette da 3/6 a 2/6. Le barre di D5 delimitano la probabilità nell’albero finito. Vanno distinte dagli intervalli di confidenza e dagli esiti delle risposte naturali.
- Il [replay per domanda](../../src/lab/replay.js) controlla ordine e impronte delle righe. H37 usa 13.049 token di ragionamento contro 10.575 di H16.3. E33 ne aggiunge 3.202 e le altre 19 ne risparmiano 728. Il totale resta +2.474. Il calcolo separato mostra quanto il confronto dipenda da una domanda.

## Quando preparare un altro video

Scegli un caso in cui il movimento o un controesempio concreto cambiano la conclusione che il lettore trarrebbe dalla scheda. Anche una previsione smentita può meritare un episodio. Se bastano una frase e un grafico, usa quelli. Il video non pesa nelle decisioni di screening.

1. Parti da una domanda e da un riferimento esplicito. Identifica la scheda, la revisione, i dati, il denominatore e l’osservazione che potrebbe smentire l’idea.
2. Mostra il meccanismo, un esempio e il controllo. Indica quali disegni sono schematici. Distingui previsioni, replay, misure native e repliche indipendenti. Mostra perdite ed esiti incompleti insieme ai guadagni. Chiudi con la prossima domanda verificabile.
3. Crea scene modificabili in Remotion. Conserva voce, musica, tempi, testi e originali nel progetto di produzione. Usa dati aggregati verificati. Escludi dai file web domande private, risposte, soluzioni, tracce, modelli e percorsi locali.
4. Registra l’episodio in [films.js](../../src/films/films.js) con un identificatore stabile, riferimenti esatti, testi italiani e inglesi, capitoli a 30 fps e l’eventuale confronto nel Lab. Per un’analisi sostanzialmente diversa usa un nuovo identificatore. Conserva schede e rapporti originali.
5. In `src/films/media/<slug>/` inserisci `film.mp4` in H.264/AAC con avvio rapido, `poster.jpg`, `it.vtt` e `en.vtt`. Allinea i tempi dei sottotitoli. Catalogo, ricerca e collegamenti leggono lo stesso elenco. L’episodio lascia invariati i piani e il motore di esecuzione.
6. Esegui `npm run verify` in una copia isolata. Prova il lettore statico in entrambe le lingue e su schermo stretto. Controlla tastiera, salti dalla trascrizione, comportamento senza MP4 e collegamento al Lab. Verifica le cifre della narrazione sulla fonte e conserva tutte le domande originali.
