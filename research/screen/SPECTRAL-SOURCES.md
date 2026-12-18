# What the spectral windows measure

[Italiano](#italiano) · [Retrieval](INTERFERENCE-MEMORY.md) · [Answer movement](REPAIR-DIRECTION.md)

**Source review · 17 December 2026.** [@app0zai’s post of 15 December][post] ([text mirror][mirror]) connects several OpenAI manuscripts. Their equations suggest controls for checking token forecasts. The manuscripts make no prediction about how accurately Qwen will answer a question.

## What the manuscripts say

| Claim | Scope in the source |
| --- | --- |
| Logarithmic windows | [Simultaneous adelic comparison][comparison] bounds expected losses of tensor functionals across primes. In a [rescaled limit][period], `x^q = x` over the field of size `q` gives a period `log q` in log radius. [Theorem 10.6][residue] identifies a constant-height reading over one full band with reading a residue label. [Temperature][temperature] describes geometric depth. |
| Bose and Fermi factors | For powers, [the Bose law][bose] uses a rotationally invariant measure. Its projection tail `B(z) = 1/(exp(z) − 1)` can exceed one for positive `z`. For scored exterior powers, [Arithmetic tensor geometry, Theorem B.1][exterior] uses a logistic **probability** tail `F(z) = 1/(exp(z) + 1)`. |
| Differentiating a prime | [Absolute spectral height inequalities][lifts] compares an algebraic lift with a multiplicative lift modulo `ξ²`. Compatible choices give `∂p = 1` and `∂(p²) = 2p`. The [coefficient can depend on the chosen roots][choice], while its truncated valuation is invariant. Ordinary valuation already distinguishes multiplicities. |
| First-order jet | The [product expansion][product] combines two linear terms modulo `ξ²`. Recovering the value and first-order coefficient requires [band coverage and depth conditions][jet]. Half the output frequency is nominal for balanced inputs. The [Beal argument][beal] also uses global height estimates. |

The [theorem on Euclidean flats][flats] covers every finite dimension. [Kleene’s self-application idea][self] enters one step. The [curvature proof][curvature] cites a [prior construction][crossing]. Equating computability, arithmetic and physics is the post’s interpretation.

**Scope of verification.** The [release history][history] identifies the edition reviewed here. [Independent checks][checks] passed for the Lean proofs of Beal and Fermat. [OpenAI][scope] describes how the Lean proof differs from the paper. The other three papers in family 385, including Erdős–Mollin–Walsh, fall outside that verification.

## A recency control for Qwentum

Our substitution `z = log(1 + d/τ)` for positive token lag `d` and fixed `τ > 0` gives

```text
B(z) = τ/d
F(z) = τ/(d + 2τ)
```

Both select the latest occurrence by weight alone. For votes over already observed followers, normalization cancels the common numerator. Compare with inverse and shifted inverse lag on identical donors. Any mismatch calls for checking arithmetic and ties.

## Two checks before a model run

1. If successive occurrences of the same symbol have positive gaps `a,b`, the logistic response `−4F′(log(a/b))` equals `4ab/(a+b)²`. It ranks individual matches in the same order as `min(a,b)/max(a,b)`. Nonlinear weights can still change a vote across several occurrences. Compare the votes using identical possible continuations, including abstentions. Count exact sampled tokens and charge the cost of checking each prediction.
2. With two past windows of option scores `a,b`, the pair `b,b−a` contains exactly the same information. For `d=b−a` and `p=softmax(b)`, the local squared change in [Fisher geometry][metric] is `Σ pᵢ(dᵢ−p·d)²`. Compare it with equal weights, confidence alone and the same number of forced answers at each time. Use only inputs available before the decision. A forecast of the next preferred option can be accurate even when that option is wrong.

The [development study](NATIVE-STUDY.md) describes the available interventions. Distinguish the sampled token, the eventual choice, the strict grade and elapsed time. The [replication rules](../../docs/decisions.md#independent-confirmation) require fresh question groups before a claim can advance.

## Italiano

**Fonti del 17 dicembre 2026.** Il [post del 15 dicembre][post] collega diversi lavori matematici. Il [periodo][period] `log q` riguarda le [classi di resto][residue] in un limite matematico. La [temperatura][temperature] descrive la profondità geometrica. La [coda di Bose][bose] può superare uno. La [coda logistica][exterior] è una probabilità.

La [derivazione][lifts] confronta un sollevamento algebrico e uno moltiplicativo modulo `ξ²`. Il [coefficiente][choice] può dipendere dalle radici scelte. Per recuperarlo servono [condizioni sulla banda e sulla profondità][jet]. Il testo sulle [geometrie euclidee][flats] usa un'idea di [Kleene][self] e cita una [costruzione precedente][crossing]. Le [verifiche indipendenti][checks] coprono le dimostrazioni Lean di Beal e Fermat. [OpenAI][scope] spiega le differenze rispetto all’articolo e i limiti della verifica per gli altri tre lavori.

Per Qwentum, con `z = log(1 + d/τ)` i pesi diventano `τ/d` e `τ/(d + 2τ)`. Entrambi privilegiano l’occorrenza più recente. Prima di provare il modello farei due confronti.

1. Per intervalli positivi `a,b`, il peso `4ab/(a+b)²` ordina i singoli casi come `min(a,b)/max(a,b)`. I voti aggregati possono cambiare. Confrontarli sulle stesse continuazioni, contando anche le astensioni e il costo delle verifiche.
2. Date due medie passate `a,b`, la coppia `b,b−a` contiene le stesse informazioni. Con `d=b−a` e `p=softmax(b)`, confrontare la variazione locale `Σ pᵢ(dᵢ−p·d)²` nella [geometria di Fisher][metric] con i pesi uniformi, la sola confidenza e lo stesso numero di chiusure a ogni istante. Prevedere quale opzione il modello preferirà è possibile anche quando quell’opzione è sbagliata.

Lo [studio di sviluppo](NATIVE-STUDY.md) distingue token campionato, scelta finale, esito formale e tempo impiegato. La [conferma indipendente](../../docs/it/decisioni.md) richiede nuovi gruppi di domande.

[metric]: https://people.compute.dtu.dk/sohau/papers/aistats2022/infgeom.pdf#page=5

[post]: https://x.com/app0zai/status/2132949789365166278
[mirror]: https://api.fxtwitter.com/app0zai/status/2132949789365166278
[comparison]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Simultaneous-adelic-comparison-and-arithmetic-tensor-geometry-December-14-2026/build/main.tex#L215-L239
[period]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Simultaneous-adelic-comparison-and-arithmetic-tensor-geometry-December-14-2026/build/main.tex#L7160-L7193
[residue]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Simultaneous-adelic-comparison-and-arithmetic-tensor-geometry-December-14-2026/build/main.tex#L7354-L7368
[temperature]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Simultaneous-adelic-comparison-and-arithmetic-tensor-geometry-December-14-2026/build/main.tex#L1916-L1925
[bose]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Simultaneous-adelic-comparison-and-arithmetic-tensor-geometry-December-14-2026/build/main.tex#L5767-L5815
[exterior]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L7462-L7477
[lifts]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Absolute-spectral-height-inequalities-on-the-projective-line-December-14-2026/build/main.tex#L285-L338
[choice]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/The-Erdos-Mollin-Walsh-conjecture-and-gaps-in-powerful-progressions-December-14-2026/build/main.tex#L1085-L1115
[product]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/The-Erdos-Mollin-Walsh-conjecture-and-gaps-in-powerful-progressions-December-14-2026/build/main.tex#L5493-L5515
[jet]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/The-Erdos-Mollin-Walsh-conjecture-and-gaps-in-powerful-progressions-December-14-2026/build/main.tex#L5783-L5815
[beal]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Beals-conjecture-and-primes-of-order-three-December-14-2026/build/main.tex#L291-L308
[flats]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L1274-L1287
[self]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L5480-L5494
[curvature]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L716-L727
[crossing]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L7990-L7992
[history]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/history.md#december-14-2026
[checks]: https://math.mit.edu/~drew/beal/
[scope]: https://github.com/openai/math/blob/d8a83e95f2784780115951f4e26343f0de305676/lean/docs/385.md#scope
