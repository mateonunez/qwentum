# Which prefixes deserve more time?

[Italiano](#italiano) · [Local decisions](http://127.0.0.1:5173/#home/decisions/en) · [Reproduce](#reproduction)

**Development replay · 15 December 2026.** A text margin identified three early successes. All three came from one question, which a prompt-only control could already identify. Delaying a P119 routing decision opened four new chances to finish. We have no complete answers at those four positions. No rule cleared review for a new benchmark.

These ten local notes extend [P118.v1](../../public/docs/cards/proposal/P118.md) and [P119.v1](../../public/docs/cards/proposal/P119.md). See the [P118 Lab](http://127.0.0.1:5173/#lab/future/P118/en) and [P119 Lab](http://127.0.0.1:5173/#lab/view/P119/en) for the frozen parents. The [native study](NATIVE-STUDY.md) provided six previously inspected questions on Qwen4 UD-IQ3_XXS, Q6_K output, llama.cpp b13267, temperature 1, top-k 20 and top-p 0.95. No live GPQA outcome entered this study.

## 1. Predicting an answer and deciding to stop

Each of three seeds per question produced an unrestricted Original and four cloned CLOSE branches at 32, 64, 128 and 256. The 72 branches contain 28 correct, 34 wrong and 10 invalid completions. All reached the answer stage. These are **18 paths on six groups**. The first draw after the injected CLOSE follows the original draw at that position. Reset samples and eight-token probes play no part in these grade comparisons.

At clock `t`, use the 32 projection inputs through `h[t]`, before sampling token `t`. Keys, branch results and future tokens serve only to score locked choices or train the other groups. Compare seeds within the same question and clock. Award half credit for ties and give each informative question equal weight in the mean. An absent pair has no score.

| Local note | Measured result and decision |
| --- | --- |
| [answer-width.v1](answer-width-v1.json) | **Reject.** The 3D width rule never exits. In 18 pairs with exactly one correct branch, width, letter gap, 2D PCA, half or full residual and random plane all score 6.5/18. The [Boolean control](FUTURE-MATH.md) scores 7.5 vs 6.5 for a vote. Its advantage disappears without the strongest question. |
| [reflection-veto.v1](reflection-veto-v1.json) | **Reject.** A reflected amplitude and a linear trend give identical predictions on all 12 eligible paths. They identify 3/12 forced choices at 256. Two delayed exits add 262 emitted tokens and zero correct answers relative to fixed 128. |
| [option-correspondence.v1](option-correspondence-v1.json) | **Reject the choice rule.** Rank the two explicit destinations of distinct seeds using the difference between their scores for those options. Content gets 9/16, with a question mean of 51.25% vs 53.54% for unigram overlap. Thirteen of 24 assignments, including identity, tie or beat that mean. No two readable natural answers disagree within a question. |
| [continuation-option.v1](continuation-option-v1.json) | **Reject the exit rule.** A backward decision can gain one correct over a one-step model, yet loses two Original successes. Reassigning its exit times within each question leaves the same average correct count. |
| [time-allocation.v1](continuation-option-v1.json) | **Isolate.** At 128 give the smaller text gap natural continuation and close its partner. Relative to the reverse assignment, 18 overlapping pairs gain four correct at 354 additional emitted tokens. Letter gap also gains four. At equal immediate correctness, only three pairs on two questions distinguish waiting. The text advantage falls to one and disappears without the best group. |
| [unsafe-envelope.v1](continuation-option-v1.json) | **Isolate.** Fit a cutoff equal to the largest gap on any unsuccessful branch of the other five questions. Close at the first strict exceedance. Three successes at 64 belong to the same question. The initial text gap selects the same three paths. Matching the clock at 64 after inspection reproduces all 18 decisions. |

### What the geometry actually measures

[OpenAI Math's December update][math] covers number theory. The [November result on normalized mean width][width] motivates a scale for an eight-point cloud. We borrow a statistic. The tensor theorem gives no inference guarantee here. Project the centered points, then divide the distance from the uncentered mean to the nearest competing letter plane by `√(π/2) E[range(Xg)]` for standard Gaussian `g`. Each row of centered `X` averages four consecutive inputs. Compare PCA in the centered letter plane, that entire rank-three plane, half and full orthogonal residual in 2,048 coordinates, and a random projection. Eight centered points span at most seven dimensions. Use 8,192 Gaussian directions and a second seed. A simpler mean-distance cutoff gets 8/18 vs 6/18, including one wrong answer corrected. A 5% decrease adds a wrong exit. Matching the number of exits by question and clock lets a plain letter gap select identical paths.

For the [reflection][reflection], map consecutive letter distributions to square-root vectors `a,b`. Reflect as `2(a·b)b − a` and abstain on a negative coordinate or a tied leader. The reflection extends the great-circle arc. The linear control `2b − a` extends the chord. Both select the same leader on the 12 eligible paths. This is classical arithmetic. A separate local ridge extrapolating four-letter displacements from orthogonal motion matches 15/54 next-clock choices, tied with the latest mean. A [pairwise rank comparison inspired by sensory discrimination][rank] scores 9/15 on distinct next choices, against 8/15 for the mean. The two comparisons with a shared explicit starting option at 128 cannot support a claim about corrections.

To separate [symbols and content][symbol], average the frozen output rows of each option's tokens, excluding marker and separator. Preserve order in the prefix, but averaging the option loses word order. [Surface form][format] matters. Over 54 overlapping early windows, a retrospective choice of the *lowest* projected letter matches the key 31 times for plain letters and 19 with an opening parenthesis. These are six keys reused nine times. The sampler draws from the full filtered vocabulary.

The **gap between the two highest text scores** ranks forced correctness with 13.5/18 credits over four questions. Its mean is 79.17%, falling to 54.17% after normalizing prototype rows. Zero of 256 length-preserving token shuffles match the original mean. Two of 24 assignments of row lengths to directions, including identity, match or exceed it. These are descriptive controls selected after seeing the gap. Instability across clocks and sensitivity to vector length remain unresolved.

### Three coordinates for four scores

Take the four text scores A–D and compute `(A+B−C−D, A−B+C−D, A−B−C+D)/2`. This is a linear map of the 2,048 inputs. The four sign patterns are the vertices of a regular tetrahedron. Pairwise score differences survive removal of their common mean. Sort the three absolute coordinates as `u ≤ v ≤ w`. The top gap is **v + u** when the product of the three signed coordinates is positive and **v − u** when negative. With a zero coordinate both give v. The best two vertices differ by flipping two signs. With a negative product the best vertex already sacrifices the weakest coordinate.

The gap agrees within 4 × 10⁻¹⁵ over 72 windows. The contrast map has rank three on five questions and two on the sixth. The latter provides no pair with different immediate correctness. In each rank-three case there is a center equidistant from the four prototypes. Subtracting that center preserves differences. Unit normalization there rescales all gaps for that question by one common factor, preserving all 18 pair rankings. **The drop at the original origin cannot identify prototype length as the mechanism.** The three contrasts preserve a score exactly. The cost of reaching that state remains.

| What the highest text score matches | Prompt only | Window ending at 32 | Window ending at 128 |
| --- | ---: | ---: | ---: |
| Key over all 18 paths | 6 | 11 | 9 |
| Explicit choice after forced CLOSE at 128, 17 readable | 7 | 7 | 7 |
| Explicit natural choice, 9 readable | 0 | 4 | 5 |

These are retrospective option matches. The prompt scores repeat once per seed. The last row omits nine unresolved choices. A larger count there could include a wrong prediction shared with the model.

**A limit on the quantum analogy.** A [symmetric tetrahedral measurement of one qubit][qubit] requires `Σ pᵢ² ≤ 1/3` (Eq. 2.13). As a separate diagnostic, apply softmax at temperature one to the four **letter** logits projected from the same 32-state means. **54/72** restricted distributions violate this necessary condition. These are mathematical projections before CLOSE. They do not describe the filtered vocabulary or a physical measurement. This rules out the direct identification with that specific measurement. It says nothing about alternative encodings.

### A decision now, another one later

[Mate's suggestion][mate] motivated a [Bellman][bellman] question. Should we close now or retain the option to decide later? Estimate the utility difference with a univariate ridge on the gap, an unpenalized intercept, training-only standardization and penalty one on summed squares. Utility is strict correctness minus emitted tokens divided by 4,096. This exploratory exchange rate is separate from the safety criteria. [Backward regression][lsm] uses the realized return of the later fitted policy. The [group exclusion][loo] repeats inside every continuation target. The deepest fit has just two questions. The one-step comparator trains against the next clock. Both agree at the final decision by construction. See also [OS-Pruner][os] and [timing reassignments][lite].

| Policy on the same 18 paths | Correct | Wrong | Invalid | Unfinished | Correct lost | Emitted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 6 | 3 | 0 | 9 | 0 | 44,401 |
| Fixed 128 | 9 | 8 | 1 | 0 | 2 | 2,446 |
| Reflected delay | 9 | 7 | 2 | 0 | 2 | 2,708 |
| Next clock | 5 | 10 | 3 | 0 | 2 | 1,825 |
| Later policy | 6 | 9 | 3 | 0 | 2 | 2,403 |
| Other-question cutoff | 9 | 3 | 0 | 6 | 0 | 32,318 |
| Prompt at 64, matched after inspection | 9 | 3 | 0 | 6 | 0 | 32,318 |
| Hindsight with identical prefixes tied | 13 | 1 | 0 | 4 | 0 | 21,310 |

The last row must be read as a ceiling. It uses future outcomes and permits only correct early exits with Original as fallback. The six synchronized reassignments preserve exit frequencies, while emitted counts can differ. The same seeds recur across questions. The maximum over unsuccessful scores would give at best a one-in-six rank bound with five exchangeable calibration groups and one fixed score, assuming a new exchangeable group. Those [calibration conditions][conformal] are unverified here.

**The strongest simple control matters.** Fixed 128 uses just 43 more tokens in total than the backward rule and gets three more correct. Both lose two correct originals. At 128, the separate paired allocation test gives 17 correct in 36 path uses to both text and letter gaps. Letter allocation costs 4,902 fewer tokens but adds a wrong and an invalid answer in place of two unfinished ones. Each path is used twice. These are arithmetic contrasts, not 36 new observations.

### Does the middle of the path help?

**[volume-bridge.v1](volume-bridge-v1.json) · Reject.** [Mathelirium’s example][flow-post] illustrates how a continuous invertible map can create two dense regions while keeping the support connected. [Normalizing flows][flow] use local volume change. [Connectedness][topology] cannot establish that the regions represent right and wrong answers. We use a fixed invertible map on three coordinates, with no density fit.

Let B be the four-by-three orthonormal contrast matrix above. For centered logits `x = Bz`, map `z → Bᵀ softmax(Bz)`. The inverse recovers z by projecting the log probabilities with Bᵀ. With `p = softmax(x)`, every principal cofactor of `diag(p) − ppᵀ` equals the product of the four probabilities. The product of its three nonzero eigenvalues is their sum, giving log volume `L(x) = log(4) + Σ log pᵢ`. The bridge constructed from endpoints a and b alone satisfies

`L((a+b)/2) − (L(a)+L(b))/2 = −4 log Σ √(pᵢ(a) pᵢ(b))`.

Its ordering is exactly that of squared Hellinger distance, one minus the overlap under the logarithm. To test information from the observed middle m, take mean bare-letter logits over states 97–104, 109–116 and 121–128 as a, m and b. Let the seed with larger `L(m) − L((a+b)/2)` continue. The other seed receives its recorded cloned exit at 128. Both scores ignore direction under time reversal. Three projections cost 24,576 multiply-adds plus reductions and logarithms if uncached. This does not measure native latency.

On six exposed questions the text and letter rules disagree in six of 18 pairs. Four pairs, from four groups, differ in the gain from continuing (natural correctness minus correctness at 128). We fixed a 4/4 target on these already known cases before scoring the middle. It got **3/4**, falling to **5/10** across all informative pairs. Endpoint distance got **4/4 and 8/10**. Each margin got 2/4 and 7/10. Each path is used twice.

The endpoint rule yielded 18 correct, 10 wrong, zero invalid and eight unfinished across 36 uses, including one lost correct. **Keep it as a control.** The post hoc total variation distance makes the same assignment in 17/18 pairs and yields 17 correct. Removing the single differing group erases the entire advantage. Further testing needs fresh groups. Do not select exits from these results.

**Smallest proposed check, subject to approval.** Use 12 fresh development groups outside confirmation and transfer, two distinct prefix seeds per group, one fixed clock at 128 and a total limit of 4,096 per path. Collect up to 24 natural paths plus one full cloned CLOSE branch per reached prefix. Unreached stays missing. Freeze scores and tie handling before outcomes. For each pair compare giving one continuation to the smaller gap against the reverse, equal random allocation and the letter control. Relative to random the difference is half the contrast with the reverse. Report actual time, explicit fixes, recoveries and losses. A tie with a simpler control, dependence on one group or sparse informative pairs leaves the mechanism unconfirmed. Keep all actions in shadow.

## 2. What happens when two draws disagree?

The [first-divergence rule](FIRST-DIVERGENCE.md) reads Original and H16.3 on one prefix with the same draw. If the edited path alone closes while Original continues, take the edited answer. A different ordinary token commits Original. In `defer-ordinary.v1`, emit Original in that case and keep checking. Both give priority to Original termination. The proposed deferral ignores every uncommitted alternate token except CLOSE.

| Local note | Development finding |
| --- | --- |
| [closure-coupling.v1](closure-coupling-v1.json) | **Isolate.** On 958 reads through the six first splits, changing to maximum agreement changes the routed distribution at 16 points, by up to 0.188 total variation. It raises the chance of remaining shared at 30. There is no excess CLOSE mass over both components on these reads. |
| [defer-ordinary.v1](closure-coupling-v1.json) | **Isolate.** With the reconstructed seed all six first splits lock Original. Deferral reaches four edited CLOSE opportunities instead, leaving two paths censored. Dual reads rise from 958 to 1,697. None of the four positions matches a complete pilot branch. **All four grades are unknown.** |
| [rank-routing.v1](closure-coupling-v1.json) | **Hold.** Two intervals reproduce 3,020/3,020 local routing decisions against two reconstructed distributions, including both ±0.0001 checks. Only 958 lie on the still-shared P119 path. A synthetic sweep agrees at 4,761 interval midpoints. Native quantile access, tie fallback, full stream parity and speed remain open. |

The supported Original archive ends at the earlier of its first substituted token, included for the pre-draw observation, or index 512. The 3,020 Original draws match their recorded choices. Maximum probability discrepancy is below 3 × 10⁻⁸. Alternate logits are projections on those Original states. No token after an edited divergence is treated as observed on the edited path.

**Why the coupling matters.** Let `J` have Original marginal `p` and edited marginal `q`. When termination is absent, routed CLOSE mass is `p_C + q_C − J_CC`. The usual sorted quantile and [maximal agreement][coupling] keep the marginals fixed. The router uses their joint law. A toy example makes this distinction visible.

| Synthetic law | Continue A | Continue B | CLOSE | Mean reward |
| --- | ---: | ---: | ---: | ---: |
| Original | .50 | .30 | .20 | .60 |
| Edit | .40 | .24 | .36 | .58 |
| Routed, shared quantile | .40 | .04 | .56 | .68 |
| Routed, maximal agreement | .40 | .24 | .36 | .58 |

Toy rewards are `(1,0,½)`. The edit moves CLOSE in front of B. Under the shared quantile, CLOSE overlaps 0.10 of A and 0.26 of B. Gains can reverse with the coupling. This example has no model grades.

### A change outside the nucleus can lock the decoder

The [P119 Lab calculation](nucleusWindow.js) already gives the boundary-crossing probability. Here we count where it applied in the development archive, bound its amplification and separate ordinary disagreements from lost future opportunities.

On **14 of the 958** reads the raised CLOSE had zero filtered probability in both paths and one extra ordinary token survived. These reads accounted for **three of six** first splits with the reconstructed seed. At these 14 states, the unweighted mean mismatch probability under hypothetical uniform draws was 6.91% for the shared quantile and 1.71% for maximal agreement. The largest local ratio was 7.45. Both rules emit the Original token at this step. They differ in whether a later switch remains possible. All counts survive adding and subtracting 0.0001 from the edited logit. The selected positions and the observed splits are dependent.

**Derivation for exact arithmetic.** Assume distinct weights, no end tokens, a fixed ordinary ranking, top-20 followed by top-0.95 and a raised CLOSE excluded from both final supports. Let `Aᵢ` be the sum of the first i ordinary weights, `r` the Original nucleus size, and `S(z) = A₁₉ + max(a₂₀,z)` the top-20 total with CLOSE weight z. A change requires `S(y) > S(x)` for the raise x to y. Then `Aᵣ < 0.95 S(y) ≤ Aᵣ + 0.95 y < Aᵣ₊₁` because CLOSE stays excluded. Exactly one token enters. Its mass `ε = aᵣ₊₁/Aᵣ₊₁ ≤ 0.05` follows from `Aᵣ ≥ 0.95 S(x) ≥ 0.95 Aᵣ₊₁`.

The old cumulative endpoints `Fᵢ = Aᵢ/Aᵣ` move to `(1−ε)Fᵢ`. The crossing intervals are disjoint because each retained ordinary probability is at least ε. Their lengths sum to `ε Σ Fᵢ` vs ε under maximal agreement. With `Aᵣ = 1`, the remaining 20−r weights are at most `aᵣ₊₁`, so `aᵣ₊₁ > 1/[19(20−r)]`. The ratio is below `r − r(r−1)/[38(20−r)]` for r > 1 and equals 1 for r = 1. Maximizing over 1…18 gives a supremum of **833/57 ≈ 14.61** at r = 17. A [synthetic test](test_prefix_studies.py) approaches it with distinct weights. This bound is specific to local sampling disagreement, with no bound on relative accuracy or speed.

### What another draw might change

For each fixed Original history separately, condition independent hypothetical uniforms on the observed discrete tokens. Given an ordinary draw `x`, the conditional edit hazard is `J[x,C]/p[x]`. The probability of staying eligible is `J[x,x]/p[x]` under P119, or one minus the hazard under deferral. Multiply only these conditional factors along the recorded Original path. A natural stop absorbs and a capture boundary censors. This [counterfactual calculation][counter] sums expected edit opportunities over the six histories. It gives **1.19 vs 4.96** for shared quantiles and **4.86 vs 5.18** for maximal agreement. It does not predict scores or estimate frequencies on new prompts.

**Backward check inspired by [Bellman][bellman].** What opportunity did the first ordinary disagreement remove? Let `a = J[x,C]/p[x]`, `b = J[x,x]/p[x]`. Work backwards on each captured Original history. The pair of expected edit opportunities and dual reads under deferral obeys `V = (a,1) + (1−a)V_next`. The advantage over immediate lock is `D = b D_next + (1−a−b)V_next`. Assign the last term to whether CLOSE had positive mass in either path at that first disagreement. Initialize V to (0,1) at a known natural CLOSE, (0,0) at truncation, and D to zero. The two classes sum to the forward difference within 10⁻⁸.

| First ordinary disagreement | Extra edit opportunities under deferral | Extra dual reads |
| --- | ---: | ---: |
| Reconstructed seed, CLOSE excluded | 2 | 310 |
| Reconstructed seed, CLOSE available | 2 | 429 |
| Conditional shared quantile, excluded | 0.522 | 121.91 |
| Conditional shared quantile, available | 3.247 | 281.97 |
| Conditional maximal agreement, excluded | 0.326 | 45.60 |
| Conditional maximal agreement, available | 0 | 0 |

With shared quantiles, the excluded class accounts for half of the extra opportunities on one seed but only 13.85% of the conditional expectation. This decomposition attributes the difference between two fixed policies. It uses future data for analysis only. It cannot score a selective policy or a correct answer.

For the two-interval test keep the first 20 unfiltered non-CLOSE logits, insert the alternative CLOSE and correct the nucleus denominator. Test the same quantile against just the edited CLOSE interval and the interval of the Original token. A prefiltered list loses required ranks. [llama.cpp b13267][runtime] uses finite precision. Production would need the exact draw, candidate order, end-token handling, verified fallback on ambiguity and the same sampler state through termination. Count state transfers, dot products, top-k capture, sampling, rollback, setup and complete answers before discussing latency.

**Next experiment, subject to separate approval.** Fix Original plus a 2×2 comparison of shared quantile vs maximal agreement and immediate lock vs deferral. Use fresh development groups and independent seeds. Check the original route before grading any edit. Separate wrong-to-correct changes, recoveries, losses and each error category. Suspend on any lost correct, incorrect early exit or error growth. Require ≥15% fewer emitted tokens and ≥10% lower all-in time for a stopping change, independent confirmation and repeat. Exact implementation work requires token and termination identity plus net time savings. Keep the whole search family in the multiplicity ledger.

## Italiano

**Replay di sviluppo · 15 dicembre 2026.** Il margine fra i testi ha anticipato tre successi. Provengono tutti da una domanda già riconoscibile dal solo prompt. Rinviare la decisione di P119 ha aperto quattro occasioni di chiusura. In quei quattro punti mancano risposte complete. Nessuna regola ha superato i criteri per un nuovo benchmark.

Le dieci [note locali](http://127.0.0.1:5173/#home/decisions/it) derivano da [P118.v1](../../public/docs/cards/proposal/P118.it.md) e [P119.v1](../../public/docs/cards/proposal/P119.it.md). I metodi originali rimangono nel laboratorio di [P118](http://127.0.0.1:5173/#lab/future/P118/it) e [P119](http://127.0.0.1:5173/#lab/view/P119/it). Lo [studio nativo](../../docs/it/studio-nativo.md) copre sei domande già viste su Qwen4 UD-IQ3_XXS, uscita Q6_K, llama.cpp b13267, temperatura 1, top-k 20 e top-p 0,95. I risultati di GPQA in corso sono rimasti separati.

### Prevedere una risposta e decidere quando fermarsi

Per ogni domanda e ciascuno dei tre semi abbiamo Originale libero di continuare e quattro rami con CLOSE forzato a 32, 64, 128 e 256. Sui 72 rami contiamo 28 risposte corrette, 34 errate e 10 invalide. Nessuna incompleta. Si tratta di **18 percorsi su sei gruppi**. Il primo sorteggio dopo CLOSE usa lo stato clonato dopo l’estrazione in quel punto. I tentativi con riavvio del seme e quelli limitati a otto token restano separati.

Al tempo `t` si usano i 32 ingressi della proiezione fino a `h[t]`, prima di estrarre il token `t`. Chiavi, esiti dei rami e token futuri servono solo per valutare le scelte fissate o addestrare sugli altri gruppi. A pari domanda e istante confrontiamo due semi. Mezzo punto ai pareggi e peso uguale alle domande informative nella media. Se le coppie mancano il punteggio resta sconosciuto.

| Nota | Risultato e decisione |
| --- | --- |
| [answer-width.v1](answer-width-v1.json) | **Scartata.** La regola 3D non attiva uscite. In 18 coppie con una sola risposta corretta, ampiezza, margine delle lettere, PCA 2D, residuo a metà o pieno e piano casuale fanno tutti 6,5/18. Il [controllo booleano](FUTURE-MATH.md#italiano) fa 7,5 contro 6,5 del voto. Il guadagno sparisce togliendo la domanda migliore. |
| [reflection-veto.v1](reflection-veto-v1.json) | **Scartata.** La riflessione delle ampiezze e la tendenza lineare coincidono su tutti i 12 percorsi idonei. Anticipano 3/12 scelte forzate a 256. Due rinvii aggiungono 262 token e zero corrette rispetto a 128 fisso. |
| [option-correspondence.v1](option-correspondence-v1.json) | **Scartata la regola di scelta.** Abbiniamo due percorsi con opzioni esplicite distinte alla luce del distacco fra quelle due opzioni. Il testo prende 9/16, con media per domanda del 51,25% contro il 53,54% dei token in comune. Tredici abbinamenti su 24, identità compresa, pareggiano o superano la media vera. Mancano scelte naturali leggibili discordanti sulla stessa domanda. |
| [continuation-option.v1](continuation-option-v1.json) | **Scartata la regola di uscita.** La decisione a ritroso guadagna una corretta sul confronto a un passo, ma perde due successi di Originale. Riassegnare i tempi fra i tre semi di ciascuna domanda dà la stessa media di corrette. |
| [time-allocation.v1](continuation-option-v1.json) | **Isolata.** A 128 lasciamo proseguire il percorso col margine testuale inferiore e chiudiamo l’altro. Rispetto all’inverso, 18 coppie sovrapposte guadagnano quattro corrette al costo di 354 token aggiuntivi. Anche il margine delle lettere ne guadagna quattro. A pari correttezza immediata solo tre coppie da due domande distinguono il valore dell’attesa. Il vantaggio del testo scende a uno e sparisce togliendo il gruppo migliore. |
| [unsafe-envelope.v1](continuation-option-v1.json) | **Isolata.** Poniamo la soglia al massimo margine fra i rami senza successo delle altre cinque domande. Chiudiamo al primo superamento stretto. I tre successi a 64 appartengono alla stessa domanda. Il margine iniziale individua gli stessi tre percorsi. A 64, istante scelto a posteriori per pareggiare il confronto, replica tutte le 18 decisioni. |

### Cosa misura la geometria

[L’aggiornamento di dicembre di OpenAI Math][math] riguarda la teoria dei numeri. Il [risultato di novembre sull’ampiezza media normalizzata][width] suggerisce una misura per una nuvola di otto punti. Il teorema sui tensori non garantisce previsioni sul modello. Dividiamo la distanza della media dal piano di separazione più vicino fra le lettere per `√(π/2) E[range(Xg)]` con `g` gaussiano standard. Ogni riga di `X` deriva dalla media di quattro stati consecutivi, con centratura e proiezione. Confrontiamo PCA nel piano delle lettere, piano completo di rango tre, residuo ortogonale a metà e intero nelle 2.048 coordinate e proiezione casuale. Otto punti centrati occupano al massimo sette dimensioni. Usiamo 8.192 direzioni e un secondo seme. Una soglia più semplice sulla distanza media ottiene 8/18 contro 6/18 e corregge un errore esplicito. Ridurla del 5% aggiunge un errore. A pari numero di uscite per domanda e istante il margine delle lettere seleziona gli stessi percorsi.

La [riflessione][reflection] porta le distribuzioni consecutive delle quattro lettere sui vettori delle radici quadrate `a,b`. Calcola `2(a·b)b − a` e si astiene con una coordinata negativa o un pareggio in testa. La riflessione prolunga l’arco di cerchio massimo. Il controllo lineare `2b − a` prolunga la corda. Entrambi selezionano la stessa opzione sui 12 percorsi idonei. È un calcolo classico. Una regressione ridge locale che estrapola gli spostamenti delle lettere dal moto ortogonale anticipa 15/54 scelte al tempo successivo, pari alla media recente. Un [confronto di ranghi ispirato alla discriminazione sensoriale][rank] ottiene 9/15 fra scelte distinte contro 8/15 della media. Le due coppie che partono dalla stessa opzione esplicita a 128 non bastano a dimostrare correzioni.

Per distinguere [simbolo e contenuto][symbol] usiamo la media delle righe di uscita dei token di ogni opzione, esclusi marcatori e separatori. La media perde l’ordine delle parole. Conta anche la [forma grafica][format]. Su 54 finestre sovrapposte la scelta retrospettiva della lettera con punteggio *minimo* coincide con la soluzione 31 volte per le lettere semplici, 19 con una parentesi iniziale. Sono sei soluzioni riusate nove volte. Il modello estrae dal vocabolario filtrato completo.

Il **margine fra i due testi in testa** ordina la correttezza forzata con 13,5/18 crediti su quattro domande. La media è 79,17% e scende al 54,17% normalizzando le righe medie. Nessuno di 256 mescolamenti dei token a lunghezza fissa eguaglia la media originale. Due abbinamenti delle norme alle direzioni su 24, identità compresa, la eguagliano o la superano. Sono controlli descrittivi scelti dopo aver osservato il margine. Restano aperti l’effetto della lunghezza dei vettori e la stabilità fra istanti.

### Tre coordinate per quattro punteggi

Dai quattro punteggi testuali A–D ricaviamo `(A+B−C−D, A−B+C−D, A−B−C+D)/2`. È una mappa lineare dei 2.048 ingressi. I quattro schemi di segni formano i vertici di un tetraedro regolare. Togliere la media comune conserva tutte le differenze. Ordiniamo i tre valori assoluti come `u ≤ v ≤ w`. Il margine fra i primi due vale **v + u** se il prodotto delle coordinate con segno è positivo, **v − u** se è negativo. Con una coordinata nulla entrambe le formule danno v. I due vertici migliori differiscono per due segni. Con prodotto negativo il vertice migliore sacrifica già la coordinata più debole.

Su 72 finestre il margine coincide entro 4 × 10⁻¹⁵. La mappa dei contrasti ha rango tre su cinque domande e due sulla sesta, che non offre coppie con correttezza immediata diversa. In ogni caso di rango tre esiste un centro equidistante dai quattro prototipi. Sottrarlo conserva le differenze. Normalizzare rispetto a quel centro moltiplica tutti i margini della domanda per un unico fattore e conserva l’ordine delle 18 coppie. **Il calo osservato normalizzando rispetto all’origine iniziale non identifica la lunghezza dei prototipi come meccanismo.** I tre contrasti conservano il punteggio. Resta il costo per raggiungere lo stato.

| Con cosa coincide la prima opzione testuale | Solo prompt | Finestra fino a 32 | Finestra fino a 128 |
| --- | ---: | ---: | ---: |
| Soluzione su tutti i 18 percorsi | 6 | 11 | 9 |
| Scelta esplicita dopo CLOSE forzato a 128, 17 leggibili | 7 | 7 | 7 |
| Scelta naturale esplicita, 9 leggibili | 0 | 4 | 5 |

Sono confronti retrospettivi fra opzioni. Il punteggio iniziale si ripete per ciascun seme. L’ultima riga esclude nove scelte irrisolte. Fra le coincidenze possono esserci errori condivisi col modello.

**Un limite dell’analogia quantistica.** Una [misura tetraedrica simmetrica di un qubit][qubit] richiede `Σ pᵢ² ≤ 1/3` (eq. 2.13). In un controllo separato applichiamo softmax a temperatura uno ai quattro logit delle **lettere** proiettati dalle stesse medie di 32 stati. **54 distribuzioni su 72** violano questa condizione necessaria. Sono proiezioni matematiche prima di CLOSE. Non rappresentano il vocabolario filtrato o una misura fisica. Possiamo escludere l’identificazione diretta con quella specifica misura. Altre codifiche restano da valutare.

### Una scelta ora e la possibilità di decidere ancora

[Lo spunto di Mate][mate] porta alla domanda di [Bellman][bellman]. Conviene fermarsi o tenere aperta una decisione successiva? Stimiamo la differenza di utilità con ridge a una variabile sul margine, intercetta libera, standardizzazione sui dati di addestramento e penalità uno sulla somma degli errori quadrati. L’utilità è la correttezza stretta meno i token emessi divisi per 4.096. Questo cambio esplorativo resta separato dai vincoli sugli errori. La [regressione a ritroso][lsm] usa il rendimento ottenuto dalla politica appresa per gli istanti successivi. [L’esclusione della domanda][loo] si ripete a ogni livello. Il livello più profondo ha solo due domande. Il controllo a un passo usa l’uscita immediatamente successiva. Le due regole coincidono all’ultima decisione per costruzione. Confronta [OS-Pruner][os] e le [riassegnazioni degli istanti][lite].

| Regola sui medesimi 18 percorsi | Corrette | Errate | Invalide | Incomplete | Corrette perse | Emessi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Originale | 6 | 3 | 0 | 9 | 0 | 44.401 |
| Fisso a 128 | 9 | 8 | 1 | 0 | 2 | 2.446 |
| Rinvio per riflessione | 9 | 7 | 2 | 0 | 2 | 2.708 |
| Passo successivo | 5 | 10 | 3 | 0 | 2 | 1.825 |
| Politica successiva | 6 | 9 | 3 | 0 | 2 | 2.403 |
| Soglia delle altre domande | 9 | 3 | 0 | 6 | 0 | 32.318 |
| Solo prompt a 64, abbinato a posteriori | 9 | 3 | 0 | 6 | 0 | 32.318 |
| Limite a posteriori con prefissi uguali vincolati | 13 | 1 | 0 | 4 | 0 | 21.310 |

L’ultima riga usa gli esiti futuri e consente solo uscite anticipate corrette, altrimenti conserva Originale. Le sei riassegnazioni sincronizzate mantengono le frequenze d’uscita. I token emessi possono cambiare. I semi si ripetono tra le domande. Con cinque gruppi di calibrazione scambiabili, un nuovo gruppo scambiabile e una regola fissa, il massimo dei punteggi non corretti darebbe al più un limite di rischio di un sesto per rango. Le [ipotesi di calibrazione][conformal] restano da verificare.

**Il controllo semplice più competitivo conta.** Il limite fisso a 128 usa in tutto solo 43 token in più della regola a ritroso e ottiene tre corrette in più. Entrambi perdono due corrette di Originale. A 128, nella prova separata di allocazione per coppie, i margini di testo e lettere ottengono entrambi 17 corrette su 36 usi dei percorsi. L’allocazione per lettere risparmia 4.902 token, con un errore e un’invalida in più al posto di due incomplete. Ogni percorso compare due volte. Sono confronti aritmetici su 18 percorsi.

### Il passaggio intermedio è utile?

**[volume-bridge.v1](volume-bridge-v1.json) · Scartata.** [L’esempio di Mathelirium][flow-post] mostra che una trasformazione continua e invertibile può creare due zone dense mantenendo connesso il supporto. I [normalizing flow][flow] sfruttano il cambio locale di volume. La [connessione][topology] da sola non indica se le due zone rappresentino risposte giuste e sbagliate. Usiamo una mappa invertibile fissa su tre coordinate, senza stimare una densità.

Sia B la matrice quattro per tre dei contrasti ortonormali. Per i logit centrati `x = Bz` usiamo `z → Bᵀ softmax(Bz)`. La proiezione dei logaritmi delle probabilità con Bᵀ recupera z. Con `p = softmax(x)`, ogni cofattore principale di `diag(p) − ppᵀ` è il prodotto delle quattro probabilità. La somma dei cofattori principali è il prodotto dei tre autovalori non nulli. Il logaritmo del fattore di volume è quindi `L(x) = log(4) + Σ log pᵢ`. Il ponte costruito dai soli estremi a e b soddisfa

`L((a+b)/2) − (L(a)+L(b))/2 = −4 log Σ √(pᵢ(a) pᵢ(b))`.

L’ordinamento coincide con quello della distanza di Hellinger al quadrato, pari a uno meno la somma sotto il logaritmo. Per misurare il contributo del passaggio reale m, usiamo come a, m e b i logit medi delle sole lettere negli stati 97–104, 109–116 e 121–128. Il seme con `L(m) − L((a+b)/2)` maggiore prosegue. L’altro prende l’uscita clonata registrata a 128. Entrambi i punteggi restano uguali invertendo il tempo. Senza proiezioni salvate servono 24.576 prodotti con accumulo più medie e logaritmi. La latenza nativa resta da misurare.

Sulle sei domande esposte, testo e lettere assegnano altro tempo a semi diversi in sei coppie su 18. Quattro coppie di quattro gruppi distinguono il beneficio di continuare, ossia la correttezza naturale meno quella a 128. Prima del calcolo abbiamo fissato l’obiettivo di 4/4 su questi casi già noti. Il passaggio intermedio ottiene **3/4** e scende a **5/10** su tutte le coppie informative. La distanza fra gli estremi ottiene **4/4 e 8/10**. I due margini fanno 2/4 e 7/10 ciascuno. Ogni percorso compare due volte.

La distanza degli estremi dà 18 corrette, 10 errate, zero invalide e otto incomplete su 36 usi. Si perde una corretta. **Conservarla come controllo.** La distanza di variazione totale, aggiunta a posteriori, fa la stessa scelta in 17 coppie su 18 e ottiene 17 corrette. Togliendo l’unico gruppo discordante scompare tutto il vantaggio. Servono gruppi nuovi. Nessuna uscita anticipata basata su questi risultati.

**Controllo minimo proposto, previa approvazione.** Usare 12 gruppi nuovi di sviluppo fuori da conferma e trasferimento, due semi distinti per gruppo, un punto fisso a 128 e un limite di 4.096 per percorso. Raccogliere al massimo 24 percorsi naturali e un ramo CLOSE clonato completo per prefisso raggiunto. Un punto non raggiunto resta mancante. Fissare punteggi e parità prima degli esiti. In ogni coppia confrontare l’assegnazione della continuazione al margine minore con quella inversa, con il caso e con il margine delle lettere. La differenza rispetto al caso vale metà del confronto con l’inversa. Misurare tempi, correzioni esplicite, recuperi e perdite. Una parità con il controllo più semplice, la dipendenza da un solo gruppo o poche coppie informative lasciano il meccanismo senza conferma. Nessuna decisione durante la generazione naturale.

### Cosa succede quando le estrazioni divergono?

Alla [prima divergenza](../../docs/it/prima-divergenza.md) si osservano Originale e H16.3 sullo stesso prefisso e lo stesso sorteggio. Se chiude solo la modifica mentre Originale continua, si segue la modifica. Due token ordinari diversi bloccano la scelta su Originale. In `defer-ordinary.v1` si emette invece il token originale lasciando aperta una nuova decisione. Originale ha sempre priorità quando termina. Il rinvio ignora qualunque alternativa non ancora adottata diversa da CLOSE.

| Nota | Risultato di sviluppo |
| --- | --- |
| [closure-coupling.v1](closure-coupling-v1.json) | **Isolata.** Su 958 letture fino alle sei prime divergenze, l’accordo massimale cambierebbe la distribuzione instradata in 16 punti, fino a 0,188 di variazione totale. Aumenta la probabilità di restare sul percorso condiviso in 30. Nessun eccesso della massa di CLOSE rispetto a entrambe le componenti. |
| [defer-ordinary.v1](closure-coupling-v1.json) | **Isolata.** Col seme ricostruito le sei prime divergenze fissano Originale. Il rinvio apre quattro occasioni di chiusura e lascia due percorsi censurati. Le doppie letture salgono da 958 a 1.697. Nessuna delle quattro posizioni coincide con una risposta completa del pilota. **Tutti e quattro i voti restano ignoti.** |
| [rank-routing.v1](closure-coupling-v1.json) | **In attesa.** Due intervalli riproducono 3.020/3.020 scelte locali rispetto alle due distribuzioni ricostruite, anche con perturbazioni di ±0,0001. Solo 958 sono sul percorso ancora condiviso di P119. Il controllo sintetico coincide in 4.761 punti medi. Da verificare quantile nativo, ripiego in parità, identità dei flussi e velocità. |

L’archivio supporta il prefisso fino al primo token sostituito, incluso per la lettura prima dell’estrazione, o fino all’indice 512. Tutte le 3.020 estrazioni originali coincidono. Lo scarto massimo di probabilità è sotto 3 × 10⁻⁸. I logit alternativi sono proiezioni sugli stati originali. Dopo una divergenza non attribuiamo alla modifica alcun token non osservato.

**Perché conta l’accoppiamento.** Sia `J` la distribuzione congiunta con marginali originale `p` e modificata `q`. In assenza di fine sequenza, la massa di CLOSE instradata vale `p_C + q_C − J_CC`. Il quantile ordinato comune e [l’accordo massimale][coupling] conservano le marginali. La regola dipende dalla distribuzione congiunta.

| Esempio sintetico | Continua A | Continua B | CLOSE | Ricompensa media |
| --- | ---: | ---: | ---: | ---: |
| Originale | 0,50 | 0,30 | 0,20 | 0,60 |
| Modifica | 0,40 | 0,24 | 0,36 | 0,58 |
| Quantile condiviso | 0,40 | 0,04 | 0,56 | 0,68 |
| Accordo massimale | 0,40 | 0,24 | 0,36 | 0,58 |

Le ricompense sintetiche sono `(1,0,½)`. CLOSE passa davanti a B. Con un quantile condiviso copre 0,10 di A e 0,26 di B. Il segno del vantaggio può invertirsi. La tabella non contiene voti del modello.

### Un cambio fuori dal nucleo può bloccare la scelta

Il [calcolo del Lab di P119](nucleusWindow.js) fornisce già la probabilità di attraversare un confine. Qui contiamo i casi nell’archivio di sviluppo, limitiamo l’amplificazione e distinguiamo le discordanze ordinarie dalle occasioni future perse.

In **14 delle 958** letture, la probabilità di CLOSE dopo il filtro era zero in entrambi i percorsi e l’aumento del punteggio ammetteva un token ordinario in più. Con il seme ricostruito, **tre delle sei** prime divergenze ricadono in questi 14 stati. In quei punti la probabilità media di disaccordo con estrazioni uniformi ipotetiche è del 6,91% col quantile comune e dell’1,71% con l’accordo massimale. Il rapporto massimo locale è 7,45. In entrambi i casi si emette il token di Originale. Cambia la possibilità di passare alla modifica più avanti. I conteggi resistono a ±0,0001 sul logit modificato. La selezione delle posizioni e le divergenze osservate sono dipendenti.

**Derivazione in aritmetica esatta.** Consideriamo pesi distinti, nessun token terminale, ordine dei token ordinari fisso, primi 20 seguiti dalla soglia 0,95 e un aumento del peso di CLOSE da x a y con esclusione finale in entrambi i casi. Indichiamo con `Aᵢ` il peso cumulato dei primi i token ordinari, con r la dimensione del nucleo iniziale e con `S(z) = A₁₉ + max(a₂₀,z)` il peso dei primi 20 con CLOSE di peso z. Se cambia la distribuzione, `S(y) > S(x)`. Poiché CLOSE resta escluso, `Aᵣ < 0,95 S(y) ≤ Aᵣ + 0,95 y < Aᵣ₊₁`. Entra esattamente un token. Da `Aᵣ ≥ 0,95 S(x) ≥ 0,95 Aᵣ₊₁` segue che la sua massa `ε = aᵣ₊₁/Aᵣ₊₁` vale al massimo 0,05.

Gli estremi cumulativi `Fᵢ = Aᵢ/Aᵣ` diventano `(1−ε)Fᵢ`. Gli intervalli attraversati sono disgiunti perché ciascun token ordinario ammesso ha probabilità almeno ε. Le lunghezze sommano a `ε Σ Fᵢ`, contro ε con l’accordo massimale. Ponendo `Aᵣ = 1`, i 20−r pesi successivi valgono al massimo `aᵣ₊₁`, quindi `aᵣ₊₁ > 1/[19(20−r)]`. Il rapporto è inferiore a `r − r(r−1)/[38(20−r)]` per r > 1 e vale 1 per r = 1. Fra 1 e 18 l’estremo superiore è **833/57 ≈ 14,61** per r = 17. Un [test sintetico](test_prefix_studies.py) vi si avvicina con pesi distinti. Il limite vale per il disaccordo locale delle estrazioni. Accuratezza e velocità vanno misurate separatamente.

### Cosa potrebbe cambiare con un’altra estrazione

Per ogni storia originale separatamente condizioniamo uniformi indipendenti ipotetiche sui token discreti osservati. Dato un token ordinario `x`, la probabilità condizionata di passare alla modifica vale `J[x,C]/p[x]`. La probabilità di rimanere idonei è `J[x,x]/p[x]` con P119 o uno meno la probabilità di passaggio col rinvio. Moltiplichiamo solo questi fattori condizionati lungo il percorso originale. La fine naturale assorbe e il limite della cattura censura. Il [calcolo controfattuale][counter] somma occasioni attese sui sei percorsi, **1,19 contro 4,96** col quantile condiviso e **4,86 contro 5,18** con l’accordo massimale. Non predice voti né frequenze su nuove domande.

**Controllo a ritroso ispirato a [Bellman][bellman].** Quale occasione abbiamo perso alla prima discordanza fra due token ordinari? Poniamo `a = J[x,C]/p[x]`, `b = J[x,x]/p[x]`. Ripercorriamo a ritroso ogni storia originale. Le occasioni di chiusura modificata e le doppie letture attese col rinvio soddisfano `V = (a,1) + (1−a)V_next`. La differenza rispetto al blocco immediato è `D = b D_next + (1−a−b)V_next`. Attribuiamo l’ultimo termine in base alla possibilità di estrarre CLOSE in almeno un percorso alla prima discordanza. Inizializziamo V a (0,1) se conosciamo la chiusura naturale, a (0,0) al limite della cattura e D a zero. La somma delle due classi riproduce la differenza calcolata in avanti entro 10⁻⁸.

| Prima discordanza ordinaria | Occasioni aggiuntive col rinvio | Doppie letture aggiuntive |
| --- | ---: | ---: |
| Seme ricostruito, CLOSE escluso | 2 | 310 |
| Seme ricostruito, CLOSE disponibile | 2 | 429 |
| Quantile condiviso condizionato, escluso | 0,522 | 121,91 |
| Quantile condiviso condizionato, disponibile | 3,247 | 281,97 |
| Accordo massimale condizionato, escluso | 0,326 | 45,60 |
| Accordo massimale condizionato, disponibile | 0 | 0 |

Col quantile condiviso, i casi a CLOSE escluso spiegano metà delle occasioni aggiuntive sul singolo seme e solo il 13,85% del valore atteso condizionato. Questa scomposizione attribuisce la differenza tra due politiche fisse. Usa il futuro solo per analisi. Non misura la riuscita di una politica selettiva o la correttezza della risposta.

Per la prova dei due intervalli conserviamo i primi 20 logit grezzi diversi da CLOSE, inseriamo la chiusura alternativa e correggiamo il denominatore del nucleo. Confrontiamo lo stesso quantile solo con l’intervallo della chiusura modificata e quello del token originale. Una lista già filtrata perde ranghi necessari. [llama.cpp b13267][runtime] usa precisione finita. Servono estrazione esatta, ordine dei candidati, gestione dei token terminali, ripiego verificato sui bordi ambigui e identità dello stato del campionatore fino alla fine. Prima di stimare la latenza vanno misurati trasferimenti, prodotti scalari, acquisizione dei primi k, sorteggio, ripristini, preparazione e risposte complete.

**Prossimo test, previa approvazione separata.** Fissare Originale più un confronto 2×2 fra quantile comune e accordo massimale, blocco e rinvio. Usare nuove domande di sviluppo e semi indipendenti. Verificare la scelta originale prima di valutare le modifiche. Separare correzioni di errori espliciti, recuperi, perdite e singole categorie di errore. Sospendere per ogni corretta persa, errore anticipato o aumento di categoria. Richiedere almeno 15% di token emessi e 10% di tempo complessivo in meno per modifiche alla chiusura, conferma indipendente e replica. Per un’implementazione esatta servono identità di token e fine sequenza, oltre a un risparmio netto. Tenere l’intera famiglia nel registro dei confronti multipli.

## Reproduction

The public tests require Python and NumPy. They check synthetic paths, accounting, identities and missing evidence. The six individual replays additionally need the sealed local P118 pilot, calibration, development captures, matching tokenizer and authenticated Q6_K rows. They read fixed artifacts only and fail if those inputs are absent. They do not execute inference or write reports.

I test pubblici richiedono Python e NumPy. Controllano percorsi sintetici, conteggi, identità e dati mancanti. Per riprodurre le sei analisi servono anche pilota, calibrazione, catture di sviluppo, tokenizer e righe Q6_K locali di P118 con le identità previste. Le analisi leggono soltanto i dati fissati, si fermano se mancano e non avviano inferenza né scrivono report.

```sh
python3 -B -m unittest research.screen.test_prefix_studies
PYTHONPATH=benchmark python3.12 -B -m research.screen.prefix_charts | cmp - research/screen/answer-width-v1.json
PYTHONPATH=benchmark python3.12 -B -m research.screen.prefix_motion | cmp - research/screen/reflection-veto-v1.json
PYTHONPATH=benchmark python3.12 -B -m research.screen.option_correspondence | cmp - research/screen/option-correspondence-v1.json
PYTHONPATH=benchmark python3.12 -B -c 'from research.screen.option_correspondence import audit_geometry; audit_geometry()'
PYTHONPATH=benchmark python3.12 -B -m research.screen.continuation_option | cmp - research/screen/continuation-option-v1.json
PYTHONPATH=benchmark python3.12 -B -m research.screen.volume_bridge | cmp - research/screen/volume-bridge-v1.json
PYTHONPATH=benchmark python3.12 -B -c 'from research.screen.volume_bridge import audit_endpoints; audit_endpoints()'
PYTHONPATH=benchmark python3.12 -B -m research.screen.closure_coupling | cmp - research/screen/closure-coupling-v1.json
PYTHONPATH=benchmark python3.12 -B -c 'from research.screen.closure_coupling import audit_tail; audit_tail()'
```

`audit_tail` prints the logit offset, shared reads, changed nuclei with CLOSE excluded, observed splits in those nuclei, mean mismatch under maximal agreement, mean mismatch under the shared quantile and the largest pointwise ratio, in that order. Each following pair gives extra opportunities and extra dual reads by class.

`audit_tail` stampa in ordine la variazione del logit, le letture condivise, i nuclei cambiati a CLOSE escluso, le divergenze osservate in quei nuclei, il disaccordo medio con accordo massimale, quello con quantile condiviso e il massimo rapporto puntuale. Ogni coppia successiva riporta le occasioni e le doppie letture aggiuntive per classe.

[math]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/history.md#december-14-2026
[width]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Euclidean-geometry-in-the-asymptotic-spectrum-of-tensors-November-24-2026/README.md
[reflection]: https://arxiv.org/abs/gr-qc/9701051
[qubit]: https://arxiv.org/pdf/quant-ph/0405084#page=2
[rank]: https://pubmed.ncbi.nlm.nih.gov/8730992/
[symbol]: https://arxiv.org/html/2601.03914v1#S5.SS2
[format]: https://aclanthology.org/2025.emnlp-main.988.pdf#page=11
[mate]: https://x.com/mathemetica/status/2132697286635663506
[flow-post]: https://x.com/mathelirium/status/2132912323694342572
[flow]: https://jmlr.org/papers/v22/19-1028.html
[topology]: https://proceedings.mlr.press/v119/cornish20a.html
[bellman]: https://pmc.ncbi.nlm.nih.gov/articles/PMC1063639/
[lsm]: https://doi.org/10.1093/rfs/14.1.113
[loo]: https://arxiv.org/abs/1810.02071
[os]: https://arxiv.org/html/2607.11089v1#S4
[lite]: https://arxiv.org/html/2612.12575v1#A8
[conformal]: https://arxiv.org/abs/2107.07511
[coupling]: https://arxiv.org/abs/2408.07978
[counter]: https://arxiv.org/abs/2411.07180
[runtime]: https://github.com/ggml-org/llama.cpp/blob/b13267/src/llama-sampler.cpp
