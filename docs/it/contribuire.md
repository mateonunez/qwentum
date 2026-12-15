# Come contribuire

[English](../../CONTRIBUTING.md) · **Italiano** · [Documentazione](../it.md)

Parti da una domanda che un’altra persona possa verificare. Anche un risultato negativo è utile quando chiarisce in quali condizioni scartare una soluzione.

## Verifiche

Segui la [guida all’ambiente locale](ambiente.md) in una copia pulita. Con Node 26 esegui `npm ci` e `npm run verify`. Per le prove Python usa un ambiente separato con Python 3.12 e NumPy 2.5.5, poi esegui `sh scripts/check-python.sh`. Lascia intatti il resoconto attivo, la coda, il blocco di inferenza e i limiti impostati dall’operatore.

## Cosa includere

- **Interfaccia**. Verifica entrambe le lingue, la tastiera, gli schermi stretti e l’assenza di dati privati. Usa schermate con dati pubblici o sintetici.
- **Guide visive**. Allinea i passaggi in [italiano](guida-visiva.md) e [inglese](../walkthrough.md) ai comandi del portale. Usa la versione statica per lo storico. Registra gli orari in una copia isolata con avvio disabilitato, indica in video i dati simulati e controlla tutta la registrazione prima di condividerla.
- **Documentazione**. Mantieni il README in inglese e aggiorna le guide nelle due lingue. Conserva comandi, valori, identificativi e riferimenti alle fonti.
- **Ipotesi**. Indica previsione, meccanismo, informazioni disponibili al momento della scelta, controllo e risultato che la smentirebbe. Usa il [modello per le proposte](../../.github/ISSUE_TEMPLATE/hypothesis.md).
- **Esperimento**. Separa sviluppo e verifica. Registra piano, modello, ambiente, gruppi di domande, riferimenti, controlli e budget. Riporta anche le perdite e contabilizza il costo delle verifiche. La durata reale richiede una misura sul sistema di destinazione.
- **Risultati**. Conserva identificativi ed evidenze precedenti. Cambiamenti di configurazione richiedono una nuova revisione. Consulta le [fonti e attribuzioni](../../NOTICE.md).

## Cronologia Git

Un commit raccoglie una modifica coerente e le relative verifiche. Firma GPG, solo oggetto in inglese e verbo all’imperativo secondo `type(scope): imperative summary`. Per esempio `fix(benchmark): keep unfinished answers in the denominator`. Lascia vuoti corpo e firme aggiuntive.

| Ambito | Quando usarlo |
| --- | --- |
| `repo` | Regole, metadati e configurazione del progetto |
| `benchmark` | Protocolli, valutazioni e risultati pubblici |
| `server` | Anteprima locale, telemetria e dati privati |
| `research` | Proposte, selezione, replay ed esperimenti |
| `web` | Laboratorio, navigazione e interfaccia |
| `ci` | Verifiche riproducibili e automazione |
| `docs` | Guide, esempi e riferimenti |

Controlla `git diff --cached --stat` e `git diff --cached --check` prima di firmare. Verifica la firma con `git verify-commit HEAD`. Nel [modello di pull request](../../.github/pull_request_template.md) riporta i risultati, i limiti e le prove mancanti.

## Sicurezza e comportamento

Usa il [modello per i difetti](../../.github/ISSUE_TEMPLATE/bug_report.md) per problemi riproducibili. Invia segnalazioni riservate direttamente a [Mateo Nunez](mailto:me@mateonunez.co) con revisione, componente, esempio sintetico e impatto. Ometti credenziali, tracce, cache, domande e chiavi. Mantieni il server in locale e separa gli ambienti di esecuzione e valutazione del codice generato. Segui la [politica di sicurezza](../../SECURITY.md) e il [codice di condotta](../../CODE_OF_CONDUCT.md).

I contributi al codice e alla documentazione originale seguono la [licenza MIT](../../LICENSE). I materiali esterni conservano le condizioni dei rispettivi autori.
