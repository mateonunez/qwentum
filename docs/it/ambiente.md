# Ambiente locale

[English](../local-development.md) · **Italiano** · [Documentazione](../it.md)

Usa una copia pulita, separata da eventuali benchmark in corso. Per leggere le misure e provare il laboratorio bastano i dati e l’estratto BF16 inclusi. Nessuno dei comandi qui sotto avvia il modello.

## Leggere il catalogo

Puoi consultare le [schede](ipotesi.md) direttamente. Se hai Node.js 26, dalla radice del progetto puoi cercare e verificare i risultati anche senza installare pacchetti.

```sh
node scripts/docs.mjs list method
node scripts/docs.mjs show H16.1
node scripts/docs.mjs verify
```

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

Con `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` l’app si aggiorna mentre modifichi i file. Parti dai [percorsi locali](../it.md#prima-visita). Puoi verificare separatamente i [calcoli](../../src/physics.js), i [confronti](../../src/home/model.js) e il [catalogo](../../scripts/docs.mjs).

Sul Mac dell’operatore, il [server di sviluppo](../../vite.config.js) può leggere telemetria, domande e risposte locali. Il [ricevitore](../../server/reasoning.js) sulla porta 5173 cerca il tokenizer di Strata e usa `.bench-cache/stream/out`. Gli identificativi dei token nello [storico](../../server/history.js) permettono di ricostruire il testo. Mantieni privata la cache. Evita tunnel, proxy condivisi e un secondo ricevitore nella copia attiva.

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
| Metriche presenti ma domanda assente | Controlla se stai leggendo la versione pubblica. Lo storico e i testi originali sono privati. |
| Home mostra risultati più recenti di una scheda | Confronta la data del resoconto con `capturedAt` nel [catalogo](../../public/docs/catalog.json). |
| Catalogo incoerente | Leggi `git diff` e controlla l’[edizione](../edition.json) prima di rigenerare file. |
| Esperimento attivo | Usa una copia separata e consulta le [regole per contribuire](contribuire.md). |
