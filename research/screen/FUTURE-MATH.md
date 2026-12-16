# Does one block of states decide the answer?

[Italiano](#italiano) · [P118.v1](NATIVE-STUDY.md) · [Previous change diagnostic](REPAIR-DIRECTION.md)

**Development replay.** Before forcing CLOSE, can we predict which prefix will yield a strictly correct answer under the cloned sampler? The [block sensitivity control](PREFIX-STUDIES.md) scores 7.5/18 vs 6.5/18 for win frequency with ties at half credit. Dropping the strongest question erases the difference. A wrong answer can be stable. No exit rule follows.

The [14 December 2026 update][release], [merged on 15 December][merge], concerns number theory. Two earlier OpenAI preprints motivate a test.

| Source | What transfers and what to check |
| --- | --- |
| [Binary information contraction][binary] · 24 September 2026 | One coordinate can retain maximal information under independent symmetric noise on uniform bits. We flip exactly one mask bit. Neither the noise model nor the objective describes correctness. Compare worst and average blocks. |
| [Average sensitivity][influence] · 25 September 2026 | Count decision changes per bit flip. Winning requires three affine comparisons. Even for one, the theoretical bound exceeds the eight available bits. Compare against simple win frequency. |

**Score.** At [pilot checkpoints](repair_direction.py) `t ∈ {32, 64, 128, 256}`, split pre-draw states `t−31…t` into eight consecutive blocks of four. Project each two-state half's mean onto the four Q6_K option rows to obtain `z[i,b]`. Let `m` uniquely maximize the sum over all 16 halves. Each of 256 masks selects one half per block.

```text
f(x) = 1[m wins outright on Σᵢ z[i,xᵢ]]
μ    = meanₓ f(x)
Iᵢ   = meanₓ |f(x) − f(x xor 2ⁱ)|              i = 0,…,7
S    = μ − maxᵢ Iᵢ / 2 = minᵢ meanₓ f(x) f(x xor 2ⁱ)
Savg = μ − Σᵢ Iᵢ / 16
```

`S` measures how often the leader wins with both halves of the most influential block. Full-window ties abstain with score zero. Missing windows stay unknown. Synthetic check at `μ = 1/2` — one decisive bit gives `S = 0`, majority of three gives `S = 1/4`.

**Test.** Within question and checkpoint, rank seed pairs with exactly one correct forced answer. Give ties half credit and questions equal weight. Compare with `Savg` on identical 1,024 edges, `μ` and the full-window top-two gap. Report projected-letter accuracy, natural completions, wrong, invalid and unfinished answers separately. Six exposed questions × three seeds allow exploration only. Require gains over chance and every control on fresh groups, after dropping the best group and on independent repeat. Sparse pairs remain inconclusive.

The 16 projections require `16 × 4 × 2,048 = 131,072` multiply-adds from paired means. Prediction needs no model branch. Capture, transfer and native latency remain unmeasured.

## Italiano

[Studio P118.v1](../../docs/it/studio-nativo.md) · [Diagnostica precedente](REPAIR-DIRECTION.md#italiano)

**Analisi sui dati di sviluppo.** Prima di forzare CLOSE, quale prefisso darà una risposta corretta secondo il criterio rigoroso con il campionatore clonato? Il [controllo di sensibilità ai blocchi](PREFIX-STUDIES.md#italiano) ottiene 7,5/18 contro 6,5/18 per la frequenza di vittoria, con mezzo punto per le parità. Tolta la domanda più favorevole il vantaggio scompare. Anche un errore può essere stabile. Nessuna regola di uscita.

L’[aggiornamento del 14 dicembre 2026][release], [integrato il 15][merge], riguarda la teoria dei numeri. La prova prende spunto da due preprint precedenti di OpenAI.

| Fonte | Idea e controllo |
| --- | --- |
| [Contrazione dell’informazione binaria][binary] · 24 settembre 2026 | Una coordinata può conservare il massimo d’informazione sotto rumore simmetrico indipendente su bit uniformi. Qui invertiamo un solo bit della maschera. Il teorema non riguarda la correttezza. Confrontare blocco peggiore e medio. |
| [Sensibilità media][influence] · 25 settembre 2026 | Contare i cambi di decisione invertendo un bit. Vincere richiede tre confronti affini. Già per uno il limite teorico supera gli otto bit disponibili. Confrontare con la semplice quota di vittorie. |

**Calcolo.** Ai [punti del pilota](repair_direction.py) `t ∈ {32, 64, 128, 256}`, dividere gli stati prima dell’estrazione `t−31…t` in otto blocchi consecutivi di quattro. Proiettare la media di ogni metà sulle quattro righe Q6_K per ottenere `z[i,b]`. La favorita `m` massimizza la somma sulle 16 metà. Ogni maschera sceglie una metà per blocco. Nella formula sopra `μ` misura la quota di vittorie nette su 256 maschere e `Iᵢ` la quota di cambi invertendo il bit `i`.

`S` misura quanto spesso la favorita vince con entrambe le metà del blocco più influente. In caso di pareggio sull’intera finestra ci si astiene con punteggio zero. Le finestre mancanti restano ignote. Controllo sintetico con `μ = 1/2` — un bit decisivo dà `S = 0`, la maggioranza di tre dà `S = 1/4`.

**Prova.** A parità di domanda e istante, ordinare coppie di semi con una sola risposta forzata corretta. Mezzo punto ai pareggi e pari peso alle domande. Confrontare con `Savg` sugli stessi 1.024 spigoli, `μ` e il margine fra le prime due opzioni sull’intera finestra. Separare accuratezza della lettera prevista, completamenti naturali, errori, invalidi e incompiuti. Sei domande già viste × tre semi consentono solo esplorazione. Richiedere un vantaggio sul caso e su ogni controllo in gruppi nuovi, anche togliendo il gruppo migliore e in una replica indipendente. Poche coppie lasciano aperta la domanda.

Le 16 proiezioni dalle medie di coppia richiedono `16 × 4 × 2.048 = 131.072` moltiplicazioni con accumulo. La previsione non richiede diramazioni del modello. Restano da misurare acquisizione, trasferimento e latenza nativa.

[release]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/history.md#december-14-2026
[merge]: https://github.com/openai/math/commit/d8a83e95f2784780115951f4e26343f0de305676
[binary]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Sharp-binary-information-contraction-on-the-discrete-cube-September-24-2026/build/main.tex#L65-L90
[influence]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Average-Sensitivity-of-Polynomial-Threshold-Functions-September-25-2026/build/sections/01-introduction.tex#L6-L28
