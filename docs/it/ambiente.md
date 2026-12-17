# Ambiente locale

[English](../local-development.md) · **Italiano** · [Documentazione](../it.md)

Usa una copia pulita, separata da eventuali benchmark in corso. Per leggere le misure e provare il laboratorio bastano i dati e l’estratto BF16 inclusi. Nessuno dei comandi qui sotto avvia il modello.

| Obiettivo | Da dove partire |
| --- | --- |
| Leggere un risultato senza installare nulla | [Catalogo e misure](#leggere-il-catalogo) o [guida visiva](guida-visiva.md) |
| Esplorare il sito pubblico | [Anteprima statica](#aprire-la-versione-pubblica) sulla porta 4173 |
| Modificare l’app o seguire i collegamenti nelle guide | [Server di sviluppo](#modificare-lapp) sulla porta 5173 |
| Gestire un giro GPQA autorizzato | [Guida per l’operatore](gruppi-gpqa.md#programmare-un-giro) sul Mac configurato con materiali e ricevute privati |

## Leggere il catalogo

Puoi consultare le [schede](../../public/docs/index.it.md) direttamente. Se hai Node.js 26, dalla radice del progetto puoi cercare e verificare i risultati anche senza installare pacchetti.

```sh
node scripts/docs.mjs list method
node scripts/docs.mjs show H16.1
node scripts/docs.mjs verify
```

Nel risultato di H16.1 cerca `panels.short.paired.Original`. I valori attesi sono `corrections: 0`, `recovered: 2` e `lost: 0`. I due recuperi spiegano il [guadagno di due risposte corrette](../it.md#prima-visita) sulle stesse 11 domande.

Il comando `verify` confronta le schede dell’edizione datata con i resoconti pubblici. In caso di errore, identifica prima la fonte e la revisione. Creare un’altra edizione cambierebbe i dati da controllare.

## Aprire la versione pubblica

La versione di Node è in [`.nvmrc`](../../.nvmrc). Con nvm, esegui `nvm install` nella cartella del progetto. Poi usa gli stessi controlli JavaScript della CI.

```sh
npm ci
npm run verify
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Apri il [Laboratorio](http://127.0.0.1:4173/#lab/it) e poi [H16.1 sulla domanda E30](http://127.0.0.1:4173/#home/short/E30/H16.1/it). Dovresti leggere 237 token di ragionamento. Cambia il suffisso `/it` in `/en` per mantenere la selezione in inglese. Chiudi il server con Ctrl+C.

L’anteprima serve `dist/`. Lo stato «in esecuzione» può riferirsi al momento in cui è stato salvato il resoconto. Qui mancano lo storico privato, il flusso di token e le chiavi delle risposte. Il browser salva le bozze per origine, porta compresa. Esportale prima di cancellare i dati del sito.

Dal pulsante del tema accanto alla lingua puoi scegliere Chiaro, Scuro (predefinito) o Sistema. Il browser ricorda la scelta in locale. Il grafico 3D mantiene uno sfondo scuro per il contrasto.

## Modificare l’app

Da una copia pulita esegui questi comandi per seguire le guide interattive e aggiornare l’app mentre modifichi i file.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Parti da [Panoramica](http://127.0.0.1:5173/#home/live/it). Una copia pulita mostra [come seguire una proposta dallo screening alla conferma e ai benchmark ufficiali](gruppi-gpqa.md). Apri [Decisioni](http://127.0.0.1:5173/#home/decisions/it) per le proposte o [Archivio](http://127.0.0.1:5173/#archivio/it) per le prove precedenti. Il [gestore dei percorsi](../../src/routes.js) conserva i vecchi collegamenti.

### Sul Mac dell’operatore

Il [server di sviluppo](../../vite.config.js) accetta richieste locali dalla stessa origine. [Home](../../server/benchDashboard.js) legge i piani e i risultati verificati. Il [servizio di programmazione](../../server/runSchedules.js) conserva orari e autorizzazione di ogni revisione GPQA sul Mac. Una volta confermato, l’avvio resta programmato nella sessione macOS anche se chiudi la scheda. Usa **Gestisci** in Home per spostarlo o annullarlo. Il piano ufficiale da 128K accetta solo prenotazioni.

Il [ricevitore Compact](../../server/reasoning.js) sulla porta 5173 usa il vecchio tokenizer di Strata per il proprio flusso. I giri attuali su Unsloth usano un motore separato. Gli identificativi dei token nello [storico privato](../../server/history.js) permettono di ricostruire il testo. Evita tunnel, allegati con la cartella `.bench-cache/` e un secondo ricevitore nella copia attiva.

## Verificare la ricerca

Prepara un ambiente Python 3.12 separato. I test portabili verificano le impronte dei programmi archiviati senza eseguirli e usano dati registrati o sintetici.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python3 -m pip install numpy==2.5.5
sh scripts/check-python.sh
```

Il test dei contatori del kernel richiede macOS. Alcuni test esclusi da questa serie, fra cui `research.test_future_compile` e `research.screen.test_replay`, caricano un tokenizer locale già all’importazione. I controlli portabili coprono il progetto pubblico. Per riprodurre le prestazioni del Mac servono modello, ambiente e dati privati.

## Risolvere problemi comuni

| Sintomo | Verifica |
| --- | --- |
| Porta occupata | Lascia attivo il server esistente e scegli un’altra porta per l’anteprima. Aggiorna anche l’indirizzo nel browser. |
| Comandi di programmazione assenti | Controlla porta, ambiente privato e revisione salvata. Una copia pulita consente di vedere il piano in anteprima. |
| Ora di avvio superata | Verifica sessione, alimentazione e risorse disponibili. [Rivedi il giro](gruppi-gpqa.md#programmare-un-giro) prima di autorizzare un nuovo orario. |
| Metriche presenti ma domanda assente | Controlla se stai leggendo la versione pubblica. Lo storico e i testi originali sono privati. |
| Home mostra risultati più recenti di una scheda | Confronta la data del resoconto con `capturedAt` nel [catalogo](../../public/docs/catalog.json). |
| Catalogo incoerente | Leggi `git diff` e controlla l’[edizione](../edition.json) prima di rigenerare file. |
| Esperimento attivo | Usa una copia separata e consulta le [regole per contribuire](contribuire.md). |
