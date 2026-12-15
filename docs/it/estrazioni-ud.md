# Sviluppo UD · Estrazioni dopo una chiusura forzata

> Questa pagina conserva l’analisi iniziale. Lo [studio nativo successivo](studio-nativo.md) riporta i risultati misurati e le decisioni aggiornate.

[English](../../research/screen/UD-DRAW-AUDIT.md) · [Aggregati e impronte](../../research/screen/ud-draw-audit-v1.json) · [Calcolo](../../research/screen/ud_draw_audit.py) · [Studio separato sui segni](memoria-interferenza.md)

**Conserviamo la calibrazione r1.** A ogni chiusura forzata riparte la stessa sequenza casuale. Il confronto a numeri casuali comuni mantiene costante un quantile fra prefissi. Dice poco sulla risposta campionata naturalmente e non stima la correttezza media. Risultati e pesi restano invariati.

## Effetto della sequenza casuale

La [sonda di sviluppo](../../benchmark/ud_probe.cpp#L152-L180) estrae x[t], poi inserisce CLOSE in quella posizione su una copia temporanea. Inizializza un nuovo campionatore per il ramo. I 42 checkpoint di ogni domanda condividono la storia dei prefissi e la prima estrazione del ramo. Il [motore seriale](../../benchmark/metal_decode.cpp) prosegue con lo stesso campionatore anche dopo una chiusura naturale.

Sonda, sorgente e libreria collegata corrispondono alle impronte registrate. Il [campionatore b13267](https://github.com/ggml-org/llama.cpp/blob/b13267/src/llama-sampler.cpp#L1157-L1218) consuma un’estrazione uniforme per campione, anche con un solo candidato. Sul Mac la replica con la libreria standard ha coinciso per tutte le 513 estrazioni controllate. Con MT19937, seme 74112 e due parole successive da 32 bit, u = (lo + 2³² hi) / 2⁶⁴. La prima estrazione ricostruita è **0,970733688597**. Manca la telemetria storica del generatore. Si assumono la versione registrata, il campionatore scalare, top-k 20 in ordine decrescente, [top-p 0,95](https://github.com/ggml-org/llama.cpp/blob/b13267/src/llama-sampler.cpp#L1556-L1608) inclusivo, temperatura 1 e punteggi invariati.

Contiamo solo i rami che iniziano direttamente con una lettera. Escludiamo le posizioni successive alla prima sostituzione. Al punto t il prefisso x[:t] esclude il token corrente, quindi è ancora originale al momento della sostituzione. Se CLOSE consuma l’estrazione t, il token successivo usa u[t+1]. Inserire CLOSE senza consumare un’estrazione porterebbe invece a u[t]. La tabella confronta la prima convenzione con il riavvio di r1.

| Checkpoint | Prefisso originale | Lettera diretta | Posizioni 1 / 2 / 3 / 4 tra le lettere | Primo token diverso nelle condizioni indicate | Di questi, già corretti |
| --- | ---: | ---: | --- | ---: | ---: |
| Tutti | 250 / 252 | 191 | 53 / 70 / 34 / 34 | ≥114 | 35 |
| Sottoinsieme fisso | 35 / 36 | 28 | 11 / 9 / 4 / 4 | ≥14 | 7 |

Il sottoinsieme fisso usa 80, 128, 192, 256, 384 e 512. I 14 casi segnalati comprendono sette risposte corrette, sei errate e una non valida. **Il numero di voti che cambierebbero è ignoto.** I punteggi delle lettere non bastano a ricostruire il vocabolario filtrato o i token successivi. Un nuovo primo token può dare lo stesso esito.

Indichiamo con m l’esponenziale del punteggio della lettera emessa, con S la massa delle lettere con punteggio strettamente superiore, con A tutta la massa ammessa che precede la lettera e con Z il totale ammesso. La selezione della lettera implica che le lettere con punteggio maggiore sono state ammesse, dunque A ≥ S. Da u₀ ≤ (A + m)/Z segue

```text
A/Z ≥ u₀ A/(A + m) ≥ u₀ S/(S + m)
```

Un’estrazione inferiore all’ultimo termine meno 0,0001 cade prima. La tolleranza copre piccoli arrotondamenti. Non è possibile identificare il token che verrebbe scelto.

## Dipendenze delle ipotesi

La [selezione delle etichette](../../benchmark/ud_screen.py#L114-L115) fornisce i sei checkpoint alla [scelta dei tempi](../../benchmark/ud_schedules.py#L73-L169). H16.2 e H16.3 dipendono dai vincoli di H16. H29 dipende da H16.3. H37 usa H16.3, il limite sulla norma di H29 e sei checkpoint corretti per riconoscere una domanda stabile. Anche H31 usa tempi candidati e limite sulla norma.

Su D3 la sostituzione avviene a 454. Lo stato precedente all’estrazione a 454 è utilizzabile. I 58 stati successivi entrano nella media tardiva di H16.3 in r1. Il punto 512 è l’unico checkpoint fisso fuori dal percorso naturale. L’unica traiettoria con sei successi su sei ha dunque solo cinque osservazioni supportate. Se si richiedono sei risposte corrette sul prefisso originale, nessuna domanda si qualifica e la regola di H37 non trova un tempo da anticipare. Il sesto dato resta mancante. Questa analisi non ricalibra le righe e lascia invariati i punteggi delle versioni provate. Originale e H1–H3 algebriche sono indipendenti da queste etichette. P117 esclude la sostituzione e i token successivi e ignora le risposte forzate.

## Proposta r2, soggetta ad autorizzazione separata

1. Fissare i 35 prefissi supportati, modello, motore, campionatore, identità, gruppi, costi e regola di arresto. Conservare r1 per il confronto appaiato. Escludere stati fuori dal prefisso naturale anche dalle medie e mantenere i dati mancanti separati.
2. Su copie temporanee confrontare il riavvio r1, un clone dello stato del campionatore subito dopo l’estrazione t e più semi indipendenti prestabiliti, appaiati tra i metodi. Verificare che clone e ripristino della cache riproducano il percorso ininterrotto prima di intervenire. Conservare il limite di otto token e distinguere troncamenti e fine naturale.
3. Registrare localmente identità della distribuzione, probabilità filtrate, ordine, stato o indice casuale, ordine delle lettere prima dell’estrazione, risposta e latenza. Valutare dopo aver fissato le previsioni. Separare errori, formati invalidi e risposte incomplete. Prima di ogni promozione rifare la calibrazione, verificare impronte, prime chiusure e trasferibilità su gruppi separati.

I test pubblici sono sintetici. Per ricalcolare il limite servono la cartella privata autenticata, Python 3.12 e NumPy 2.5.5.

```sh
python3.12 -B -m unittest research.screen.test_ud_draw_audit
python3.12 -B -m research.screen.ud_draw_audit "$UD_DEVELOPMENT" | cmp - research/screen/ud-draw-audit-v1.json
```
