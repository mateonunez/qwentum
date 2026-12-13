# P028 · Can suppressing the current token reveal its successor?

**Screening update.** The [full head scan](future-evidence.md) gives a stronger reason to stop this branch. Only 777 targets occur anywhere in the fixed atlas. Even an arbitrary routing correction cannot reach the necessary 1,052 pairs at the specified cost. The proposed attenuation itself was never fitted.

**Design only.** [Loretz and Hochreiter (2026)](https://arxiv.org/abs/2608.27460) use a graph index for maximum inner product search over output rows. [Williams et al. (2026)](https://arxiv.org/abs/2602.13836) select a draft vocabulary at each step. Here the available state selected the token **already verified**. Even perfect retrieval for that state could simply reproduce it.

## Constrained routing

Borrow the idea of cancelling a known contaminant while preserving another response from [Erler et al.'s astronomical matched filters](https://arxiv.org/abs/1809.06446). Keep [P028's](cosmos.json) four longest projected rows per [HEALPix](https://arxiv.org/abs/astro-ph/0409513) cell. Test whether removing the current output direction from the query while preserving its input embedding response improves successor recovery.

After verifying xₜ, set e = unit(E[xₜ]), w = unit(W[xₜ]), ρ = w·e and z = hₜ + e. Use

    q(a) = z − a (w·z) (w − ρe) / (1 − ρ²).

Then e·q = e·z and w·q = (1 − a)w·z. At a = 1 this is the shortest correction satisfying both constraints, since it follows the projection of w onto the plane perpendicular to e. Freeze a = 1. If 1 − ρ² < 1/16, set q = z directly to avoid unstable division. Route unit(Pq) and offer the cell winner by Wᵧ·q. Abstain on undefined normalization or empty cells. Verify every offer. Suppression may hurt true repeats, so report those separately.

## An optimistic test for the whole attenuation range

Freeze full-W singular axes P including orientation, row decoding, pixel conventions and lowest-ID ties. Given P, the evaluator can use just observed output rows for a preliminary exclusion. For target y = xₜ₊₁, collect distinct observed rows preceding y in its own cell's cache order. Four such rows exclude y. Otherwise every one of them must accompany y whenever y is cached.

Start with [0,1] and keep only values of a satisfying every such rival j's constraint

    (Wᵧ − Wⱼ)·q(a) ≥ 0.

Scores are affine in a. An empty intersection excludes the transition even granting an oracle a different attenuation every step. Include the fallback, allow ties and retain numerically uncertain cases. Ignoring query-cell membership only loosens this ceiling. Future IDs belong exclusively to the evaluator.

Count maximum disjoint surviving pairs M per trace and sum. With one extra token per round and β = 0.70782, savings against serial are at most (1 − β)M/3072. **Below 1,052 pairs, reject the 10% target** even before charging setup. Missing P leaves this test pending.

## Decision

Compare against unmodified P028 and simple orthogonal subtraction z − (w·z)w. Charge SVD and cache construction over a frozen horizon, current-row reads, correction, projection, four dot products, transfer, verification and rollback. Reject if exact stream hashes including termination differ, total time misses the target, or either control matches or beats the proposed timing. Require a separate native suffix comparison before review.
