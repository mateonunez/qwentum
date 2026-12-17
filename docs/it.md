# Qwentum in italiano

[English](index.md) · **Italiano** · [README](../README.md)

Qwentum è un’app locale per confrontare due versioni di un modello linguistico, domanda per domanda. Puoi capire quali risposte cambiano dopo una modifica ai pesi o alla scelta dei token, quanto costa la modifica e come metterla alla prova. Gli esempi usano Qwen4.

## Prima visita

**Prova direttamente su GitHub.** Apri [H16.1 · Protezione iniziale](../public/docs/cards/method/H16.1.it.md) e cerca GPQA Breve. La variante passa da 5 a 7 risposte corrette su 11. Ha corretto due errori? Nella riga **Original** del confronto trovi due recuperi. In entrambi i casi il modello di partenza aveva esaurito i token. [Segui una delle due domande nella guida visiva](it/guida-visiva.md#leggere-un-risultato-in-archivio).

| Vorrei… | Da dove parto | Cosa mi serve |
| --- | --- | --- |
| Esaminare i risultati più recenti | [Giorno zero e il pilota di Originale](it/calibrazione.md) · [JSON aggregato](results/2026-12-17.json) | Solo questo repository |
| Valutare il prossimo studio | [Piano su 500 domande](it/decisioni.md#conferma-indipendente) · [Verifica esterna](it/decisioni.md#verifica-esterna-prima-della-conferma) | Il piano è pubblico. Per esaminare le domande serve un accesso locale supervisionato. |
| Capire i punteggi | [Esempi commentati](it/metodi.md) · [Glossario](it/glossario.md) | Solo questo repository |
| Trovare un metodo, uno studio o una proposta | [Catalogo](../public/docs/index.it.md) · [Video di ricerca](it/video.md) | Schede, video e trascrizioni sono inclusi |
| Usare l’app interattiva | [Avvio rapido](#avvio-rapido) · [Configurazione e problemi comuni](it/ambiente.md) | Node.js 26 e npm |
| Verificare un risultato dal codice | [Esempio da terminale e JSON](it/ipotesi.md#leggere-i-dati-senza-browser) · [Guida per agenti](../public/llms.txt) | Node.js 26, senza installare pacchetti |
| Proporre un esperimento | [Decisioni](it/decisioni.md) · [Istruzioni per la ricerca](../research/SCOUT.md) | Una previsione, un controllo e un risultato che smentirebbe l’idea |

### Avvio rapido

```sh
git clone https://github.com/mateonunez/qwentum.git
cd qwentum
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Apri [E30 con H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/it). Seleziona **Originale** nella stessa colonna e poi **Classifica** per i totali. I link a `127.0.0.1:5173` funzionano finché il server è attivo. Mantienilo accessibile solo sul tuo computer. Per esplorare i risultati inclusi non servono GPU, chiavi API o il modello completo. Le tracce private, le prove in diretta e la programmazione richiedono l’ambiente dell’operatore.

## Il prossimo giro in Home

In [Panoramica](http://127.0.0.1:5173/#home/live/it), apri **Storico screening GPQA** per ritrovare i giri conclusi. Il pilot tecnico e la conferma indipendente contano ciascuno le proprie prove. I risultati GPQA precedenti servono a stimare i tempi e restano fuori da entrambi i conteggi. Per riprendere il pilot in pausa serve un via esplicito.

1. **Verifica l’idea.** In [Decisioni](http://127.0.0.1:5173/#home/decisions/P118/it) confronta la previsione con i risultati. Una proposta può avere più implementazioni. Per entrare in un giro servono [versioni registrate con i relativi controlli](it/screening-gpqa.md#scegliere-il-confronto).
2. **Fai una prima selezione su GPQA.** [Breve](http://127.0.0.1:5173/#home/ud-round-short/plan/it) usa 11 domande. [Esteso](http://127.0.0.1:5173/#home/ud-round-long/plan/it) ne usa 20 diverse. Verifica il [piano Giorno zero](it/gruppi-gpqa.md#giorno-zero) e [programma il giro](it/gruppi-gpqa.md#programmare-un-giro) sul Mac configurato.
3. **Valuta l’esito.** Confronta guadagni, perdite e tempi sulle [domande in comune](it/benchmark.md#interpretare-i-risultati). Un risultato promettente richiede [conferma indipendente](it/decisioni.md#conferma-indipendente).
4. **Controlla il budget dei compiti.** Il [pilota dei benchmark ufficiali](it/benchmark.md#budget-di-originale) parte da Originale su tre compiti selezionati. La prenotazione salva gli orari. L’avvio richiede un’autorizzazione separata.

[Guarda la simulazione](it/guida-visiva.md#trascrizione-e-comandi) · [Guida operativa](it/benchmark.md) · [Contratti di esecuzione](../benchmark/CONTRACTS.md)

## Laboratorio e ricerca

<details>
<summary>Sfoglia gli esperimenti per domanda, dalle modifiche ai pesi alla chiusura anticipata</summary>

| Voglio… | Da dove parto |
| --- | --- |
| Cercare un esperimento o una proposta | [Schede in italiano](../public/docs/index.it.md) · [Guida al catalogo](it/ipotesi.md) · [Interfaccia](http://127.0.0.1:5173/#hypotheses/it) |
| Ricostruire un risultato | [Esempi su H37, R104 e P001](it/metodi.md) e [dati bilingui](../public/docs/catalog.json) |
| Capire cosa indicano token, tempi e recuperi | [Glossario](it/glossario.md) e [metodi](it/metodi.md) |
| Riprodurre il grafico di un’ipotesi | [Laboratorio](http://127.0.0.1:5173/#lab/it) · [Leggere un grafico e salvare una revisione](it/ipotesi.md#contratto-del-lab) |
| Passare da uno studio a una proposta | [Ricerca e fonti](http://127.0.0.1:5173/#hypotheses/research/it) · [Esempio](it/benchmark.md#da-uno-studio-a-una-proposta) |
| Vedere come un peso può anticipare una decisione | [Future-Weight Programming](it/pesi-futuri.md) · [Laboratorio interattivo](http://127.0.0.1:5173/#lab/future/P102/it) |
| Esaminare i rivali recuperati e i margini di cambio | [Distillare il rivale storico](it/rivale-storico.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P106/it) |
| Confrontare sicurezza, movimento e residuo | [Stabilità](it/stabilita.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P111/it) |
| Verificare cambio di fase e memoria dell’attenzione | [P112–P115](it/fase-memoria.md) · [Laboratorio](http://127.0.0.1:5173/#lab/future/P115/it) |
| Capire quando un token cambia la risposta | [P116 · Protocollo e risultati](it/primo-passaggio.md) · [Laboratorio](http://127.0.0.1:5173/#lab/view/P116/it) |
| Scegliere come proseguire quando il testo si ripete | [P117 · Memoria per interferenza](it/memoria-interferenza.md) · [Lab](http://127.0.0.1:5173/#lab/future/P117/it) · [Analisi separata delle risposte forzate](it/estrazioni-ud.md) |
| Capire quando conviene concludere il ragionamento | [P118 · Convergenza semantica](it/convergenza.md) · [Prime decisioni, H2 e calibrazione](http://127.0.0.1:5173/#lab/future/P118/it) |
| Distinguere una correzione da un cambio di risposta | [Analisi sui dati di sviluppo e controlli](../research/screen/REPAIR-DIRECTION.md#italiano) · [Fonti](../research/screen/REPAIR-REFERENCES.md#italiano) |
| Capire quando conviene continuare a ragionare | [Geometria dei prefissi, chiusura e campionamento di P119](../research/screen/PREFIX-STUDIES.md#italiano) · [Sensibilità ai blocchi](../research/screen/FUTURE-MATH.md#italiano) |
| Confrontare il primo token diverso | [P119 · Prima divergenza](it/prima-divergenza.md) · [Replay interattivo](http://127.0.0.1:5173/#lab/view/P119/it) |
| Leggere i risultati nativi | [Sensibilità al campionamento, uscite P118 e sequenze P117](it/studio-nativo.md) |
| Controllare una proposta con i dati già disponibili | [Screening](../research/screen/README.md) e [archivio delle analisi](../research/README.md) |

</details>

## Confronti precedenti

<details>
<summary>Consulta Ultima, Future, l’editor Compact e i budget precedenti</summary>

In [Archivio](http://127.0.0.1:5173/#archivio/it) trovi i confronti precedenti, tra cui Ultima e Future. Il [vecchio piano serale](it/serata.md) documenta il pilota iniziale. Il suo stato si riferisce alla raccolta dei dati. Le 11 domande di Breve e le 20 di Esteso sono diverse. Per isolare l’effetto del budget servirebbero le stesse domande a entrambi i limiti.

| Voglio… | Da dove parto |
| --- | --- |
| Esaminare il confronto Future su GPQA | [P112 su H37 e H29, controlli e P106](it/future-gpqa.md) · [Archivio](http://127.0.0.1:5173/#home/ud-future/it) |
| Preparare un confronto senza avviare un modello | [Piani locali](http://127.0.0.1:5173/#home/plans/it) · [Scegliere le ipotesi](it/benchmark.md) |
| Preparare una bozza Compact | [Screening Compact](it/screening-gpqa.md) · [Nuova ipotesi](http://127.0.0.1:5173/#home/gpqa/create/it) · [Nuova variante](http://127.0.0.1:5173/#home/gpqa/new/it) |
| Stimare il costo di un budget maggiore | [Originale a 64K, 128K e 256K](it/benchmark.md#budget-di-originale) |
| Riprodurre la modifica a 347° | [Programmare i pesi di un modello](it/pesi.md) · [Risultati locali](http://127.0.0.1:5173/#archivio/local/it) |
| Capire cosa mostra l’interferenza | [Calcolo quantistico e simulazione classica](it/quantistica.md) |

</details>

## Riprodurre un confronto

Per l’esempio pubblico esegui `node scripts/docs.mjs verify` e controlla i [conteggi per domanda](it/ipotesi.md#leggere-i-dati-senza-browser). In questo modo verifichi i risultati registrati. Per raccogliere nuove risposte parti dalla [prova di riferimento su Apple Silicon](it/benchmark.md#prima-prova-su-originale) in un giro separato.

Registra revisione Git, impronta del piano, modello, motore, ID del compito, versione, budget e riferimento. Distingui il motivo dell’arresto dal voto. Un file salvato prima della scadenza può superare i test. Se manca la verifica, l’esito resta sconosciuto. Condividi solo sintesi controllate e [dati autorizzati](../NOTICE.md).

## Da dove arrivano i dati

Il catalogo riporta un [confronto datato su Compact](edition.json). Home può mostrare risultati locali più recenti. Quando citi un risultato indica gruppo, riferimento ed edizione usati. [Come citare un risultato](it/ipotesi.md#aggiornare-e-citare).

```mermaid
flowchart TD
  Plan["Piano approvato e dati privati"] --> Run["Inferenza locale"]
  Run --> Local["Risultati privati in Home"]
  Local --> Review["Revisione per la pubblicazione"]
  Review --> Reports["Resoconti pubblici e archivio"]
  Reports --> Edition["Edizione datata del catalogo"]
  Studies["Studi e proposte"] --> Edition
  Edition --> Cards["Schede bilingui e JSON"]
```

## Strumenti e contributi

[Versione statica](it/ambiente.md#aprire-la-versione-pubblica) · [Come contribuire](it/contribuire.md) · [Regole per gli agenti](../AGENTS.md) · [Dati e licenze](../NOTICE.md) · [Sicurezza](../SECURITY.md)
