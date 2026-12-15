# P118.v1 · Convergenza semantica

> Questa pagina conserva l’analisi iniziale. Lo [studio nativo successivo](studio-nativo.md) riporta i risultati misurati e le decisioni aggiornate.

[English](../../research/screen/SEMANTIC-CONVERGENCE.md) · [Laboratorio e decisioni](http://127.0.0.1:5173/#lab/future/P118/it) · [Protocollo](../../research/screen/convergence-plan-v1.json) · [Replay](../../research/screen/semantic-convergence-v1.json) · [Scheda](../../public/docs/cards/proposal/P118.it.md)

**Decisione · prove insufficienti per anticipare la chiusura.** Sulle sei domande già esaminate il termine ortogonale aggiuntivo cambia zero prime decisioni. Lo teniamo isolato e usiamo come riferimento la regola più semplice. Il movimento ridotto dei punteggi è un indizio di stabilità. Mancano ancora le risposte anticipate complete, la frequenza con cui proseguire risolve un errore e i tempi reali di P118.

## Ordine e registro delle decisioni

La chat principale coordina il calendario e le revisioni. Le decisioni riguardano la ricerca. La prima verifica aperta è l’integrità della calibrazione sul motore reale. La coda attiva resta invariata. Una nuova ricerca o un cambio di regola richiede una nuova revisione. Il [Laboratorio](http://127.0.0.1:5173/#lab/view/P118/it) mostra le stesse revisioni con i criteri per riaprire ciascuna prova.

| Voce | Decisione attuale | Cosa potrebbe cambiarla |
| --- | --- | --- |
| [UD r1](estrazioni-ud.md) | Conservare la prova con riavvio del campionatore. Escludere stati e obiettivi privi di supporto nella preparazione di r2. | Verificare il ripristino e confrontare le posizioni del campionatore sugli stessi prefissi. |
| [R108](../../research/evidence/R108.md) | Scartare la soglia comune di sicurezza. Nel primo replay perde tutte e quattro le risposte corrette. | Una regola causale diversa che preservi le corrette e conteggi il costo delle letture. |
| [P109](../../public/docs/cards/proposal/P109.it.md) · [P110](../../public/docs/cards/proposal/P110.it.md) | Scartare le due implementazioni. Stabilità e movimento dell’alternativa non superano i controlli. | Un vantaggio sui controlli più semplici anche senza la domanda migliore. |
| [P111](../../public/docs/cards/proposal/P111.it.md) | Isolare il movimento nello spazio nullo. Il vantaggio scompare senza D1. | Confrontare in P118 la regola con e senza questo termine su nuovi gruppi. |
| [P112](../../public/docs/cards/proposal/P112.it.md) · [P116](../../public/docs/cards/proposal/P116.it.md) | Osservazioni insufficienti dopo la chiusura e tra passi adiacenti. | Verificare a parte il ripristino e raccogliere più transizioni informative sulla stessa domanda. |
| [P113](../../public/docs/cards/proposal/P113.it.md) | Scartare la regola fissa a 64 coordinate. | Un selettore che superi il testo includendo il costo dei controlli. |
| [P114](../../public/docs/cards/proposal/P114.it.md) · [P115](../../public/docs/cards/proposal/P115.it.md) | Isolare la ricerca sulla cache. I limiti calcolati a posteriori non dimostrano un risparmio realizzabile. | Accesso agli stati, ripristino affidabile e confronto nativo con il testo. |
| [H2](http://127.0.0.1:5173/#home/ud-all/it) | Riferimento già osservato. Unsloth e l’edizione storica Compact usano motori diversi. | Prova indipendente per coppie che consideri tempi e tutte le categorie di esito. |
| **P118.v1** | Priorità per la velocità, in attesa. Una sola regola candidata, Semantic Freeze. | Prima verificare r2. Servono risposte complete e allineate e una prova indipendente. |
| [P117](memoria-interferenza.md) | Tenere separata la decodifica esatta. | Riprodurre ogni token, avanzamento del campionatore e arresto della versione seriale. Superare il testo e risparmiare almeno il 10% del tempo attivo in una replica. Qui i token emessi devono restare identici. |

## 1 · Integrità della calibrazione

Il [lettore delle proiezioni](../../research/screen/convergence.py) autentica l’archivio r1 e controlla tokenizer, dimensioni dei dati, protocollo, dimensione del file dei pesi, riga CLOSE e impronta delle righe A–D. Decodifica cinque righe Q6_K di Unsloth usando il [formato b13267](https://github.com/ggml-org/llama.cpp/blob/b13267/ggml/src/ggml-quants.c#L1829-L1860). Non ricalcola l’impronta dell’intero modello. L’errore massimo di ricostruzione di CLOSE sugli stati utilizzabili è circa 0,000002. Le quattro righe centrate hanno rango tre. Leggiamo i punteggi **prima di CLOSE**. I punteggi registrati dopo la chiusura forzata misurano altro.

Lo stato h[t] rimane utilizzabile quando il prefisso x[:t] è integro. La maschera esclude i 58 stati dopo la sostituzione di D3. Restano 3.020 stati e 35 punti fissi su 36, con 14 risposte corrette, 16 errate, cinque non valide e zero incomplete in r1. Un dato manca. Nessuna domanda ha sei risposte corrette supportate. Le medie tardive escludono la coda alterata. H16.2 dipende dagli obiettivi di H16. L’analisi documenta altre dipendenze per H16.3, H29, H37 e H31. Pesi e voti restano invariati.

**Servono l’autorizzazione e le registrazioni native.** Prima di valutare un ramo r2, confrontare la decodifica continua con quella ripristinata dallo stesso prefisso, includendo cache, arresto, token, distribuzione filtrata e campionatore. Una differenza blocca il confronto. Su ciascuno dei 35 prefissi confrontare il riavvio con seme 74112, un clone dopo l’estrazione t con prossima estrazione t+1 e i semi indipendenti 74115–74117. Verificare la distribuzione e registrare i troncamenti. Riutilizzare solo dati con identità e campi compatibili. I rami da otto token restano diagnostici. I [controlli del protocollo](../../research/screen/convergence_contract.py) richiedono dati autenticati a monte. In loro assenza gli esiti alternativi restano sconosciuti.

## 2 · Osservare una regola di uscita

Quanto spesso continuare a ragionare corregge una risposta anticipata sbagliata? Le ipotesi seguenti sono fissate per la prima prova di sviluppo. Le abbiamo scelte dopo studi precedenti sulle stesse domande. La prova è esplorativa.

A ogni t raggiunto tra 32, 64, 128 e 256, **prima** di estrarre x[t], usare solo gli ultimi 32 stati fino a h[t] incluso. Siano a e b le medie di due finestre consecutive di 16 stati, W la matrice centrata A–D, U una base ortonormale dello spazio delle sue righe e d = b − a. Prendere la prima uscita che soddisfa tutte le condizioni. In assenza di un’uscita, proseguire.

```text
stessa unica opzione in testa in Wa e Wb
RMS(Wd) ≤ 0,25
‖d − UUᵀd‖ / media(‖a‖, ‖b‖) ≥ 0,10
```

Tutti e sei i prefissi raggiungono i quattro punti. Due uscite scattano a 32 token e nessuna più avanti. Togliendo la terza condizione le prime decisioni restano identiche. Il piano casuale di pari rango preserva la matrice di Gram delle quattro righe e cambia 4 decisioni su 6. A pari copertura il tempo cambia 2 decisioni, la sicurezza 4 e il margine 4. La sicurezza è la massa softmax della prima opzione e il margine è il distacco tra le prime due su Wb. I controlli a posteriori selezionano a ogni passo lo stesso numero di prime uscite tra le domande ancora disponibili. Piano casuale e spareggi usano il seme 517350. Cambiare scelta non implica migliorare. A 32 token manca il ramo forzato e non si interpolano esiti.

Dopo l’autorizzazione, usare sei domande con i semi 74112–74114. Raccogliere 18 risposte naturali di Originale e fino a 72 rami completi su copie indipendenti. Ogni percorso ha un tetto di 4.096 token generati, inclusi prefisso condiviso, CLOSE e risposta. Preservare ordine degli ingressi, modello, motore, seme e allineamento del campionatore. I punti non raggiunti rimangono mancanti. La decisione non può usare etichetta, estrazioni future, lunghezza finale o risposta conclusiva. Prima osservare la regola senza applicarla. Tenere separato il massimo ottenibile scegliendo a posteriori il punto migliore.

## 3 · Quattro misure distinte

- **Accordo sulle corrette di Originale.** Associare ogni scelta esplicita e priva di contraddizioni all’opzione sottostante. Verificare identità della domanda e delle opzioni. Invertire prima eventuali rotazioni delle lettere. Per testo libero o contraddizioni, richiedere revisione in cieco o lasciare l’esito semantico sconosciuto. Mantenere gli sconosciuti nel denominatore. Le scelte errate identiche sono il controllo negativo.
- **Correttezza anticipata.** Dopo la selezione confrontare con la chiave tutti i casi raggiunti. Contare errori, esiti sconosciuti, punti non raggiunti, fallimenti formali e recuperi ottenuti proseguendo. Valutare anche la politica completa incluse le astensioni. Il testo può differire a parità di scelta.
- **Voto del benchmark.** Separare errate, non valide e incomplete anche quando si può inferire un’opzione. La lettura semantica lascia invariato il voto formale. Riportare guadagni e perdite per coppie.
- **Costo.** Separare token di ragionamento e token emessi complessivi. Registrare tutto il costo di raccolta. Confrontare i tempi nativi a pari carico con la versione seriale, includendo preparazione ammortizzata, calcoli, trasferimento dello stato, verifiche, tentativi falliti e ripristino. La raccolta dei rami non misura la latenza effettiva della politica.

La scheda H2 usa registrazioni appaiate e sigillate con impronte di domanda e sequenza verificate. Considera solo scelte esplicite formalmente valide. H2 modifica i pesi durante la generazione. Anche a parità di prefisso resta una generazione distinta da una chiusura forzata di Originale. Su 31 coppie H2 totalizza 12 corrette contro 10. Recupera due incomplete e una non valida, perdendo una corretta. Tutte e quattro le risposte esplicitamente errate mantengono la stessa scelta errata. E47, E70 ed E81 conservano la risposta corretta con 698, 129 e 847 token emessi in meno. E49 risparmia 65 token di ragionamento, ma emette 54 token in più e diventa non valida. Sono esempi già esaminati, esclusi dalla conferma.

## 4 · Fissare i criteri prima della conferma

Ogni domanda costituisce un gruppo con tutte le varianti vicine e i semi. Riportare l’incertezza del confronto per coppie e ripeterlo escludendo la domanda migliore. Registrare in un’unica famiglia tutte le varianti esplorate, le finestre e i controlli. Nessun test di conferma è stato eseguito. Prima di aprire dati indipendenti fissare l’intera famiglia e applicare Holm a 0,05 su tutte le affermazioni da confermare, incluse le varianti selezionate in lotti diversi. La prova attuale resta esplorativa. Il [controllo per lotto](../../research/screen/README.md) rimane separato. Dopo la validazione su dati nuovi serve una replica indipendente.

Scartare il meccanismo aggiuntivo se un controllo più semplice pareggia su prove indipendenti. Isolare i predittori del solo accordo. Segnalare le prove incomplete o instabili come insufficienti. Per la revisione servono zero corrette perse, zero uscite errate, nessun aumento in ciascuna categoria di errore, almeno il 15% di token emessi e il 10% di tempo netto risparmiati rispetto a Originale e un vantaggio sul controllo più semplice a pari copertura. La revisione non iscrive automaticamente il candidato. Lo [studio sulla chiusura anticipata](https://arxiv.org/abs/2611.00166) motiva la contabilità completa.

## Riproduzione

I controlli pubblici usano dati sintetici. Per riprodurre il risultato privato servono Python 3.12, NumPy 2.5.5, tokenizers 0.23.3, i dati archiviati e i pesi UD installati. Confrontare l’uscita con la fotografia fissata. Nuove coppie richiedono una nuova revisione.

```sh
node --test research/screen/convergence.test.js
python3.12 -B -m unittest research.screen.test_convergence
python3.12 -B -m research.screen.convergence "$QWENTUM_CACHE" | cmp - research/screen/semantic-convergence-v1.json
```
