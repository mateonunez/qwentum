# Weight-space programming

**English** · [Guida in italiano](docs/it/pesi.md) · [Documentation](docs/index.md)

## Qwentum · Direct edits to raw Qwen4 weights

Use the [original Qwen4-35B-A3B BF16 tensors](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/model.safetensors.index.json) and explicit arithmetic. Can two interfering amplitudes generate useful new weights, and how much of the effect can we predict from the weights?

### Reproduce the interference experiment

Run `npm ci`, `npm test` and `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`. The archive lives in browser storage for that origin. The [source shard](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/model-00032-of-00033.safetensors) supplies the raw bytes in `public/qwen4.bf16`. The first 2 MiB contain the row-major down projection described below. The remaining bytes contain the 13 output rows in the listed order. Binary export writes a copy of the down projection only. JSON includes the input digest, parameters and numerical results.

Pair adjacent real rows of columns 233 and 466 as complex numbers A and B. This pairing is an experimental choice. Retain the real and imaginary parts of both outputs as four real weights.

    A′ = cos θ A + exp(iφ) sin θ B
    B′ = cos θ B − exp(−iφ) sin θ A

At θ = 45° and φ = 90°, the first output on row 8 is (W[8,233] − W[9,466]) / √2 = −0.0236507883. The simulation computes in double precision, converts to float32 and rounds to BF16 with ties to even. It changes 4,086 of 4,096 entries. Reversing θ after rounding yields 0.163% relative L2 error. Preserve original bytes for exact rollback. A classical orthogonal transformation on four real coordinates implements the same operation.

### What a phase can predict

For the unit direction u below, rotate each pair of B by 90° to get JB. At fixed θ in [0°, 90°], the phase maximizing uᵀA′ before rounding is atan2(uᵀJB, uᵀB) modulo 360°. Here the two arguments are −0.02426945 and 0.10490248, giving 346.9737°. The BF16 optimum can shift.

For a fixed down-projection input h, the change in output along u is exactly the sum of two scalars times their activations. With the rounded weights at 90°, uᵀΔy ≈ 0.0196475 h[233] + 0.0619647 h[466]. At 347° the coefficients become 0.1130298 and 0.0351035. Measure h on development prompts to evaluate many such edits cheaply. The sign depends on h. The paired experiment below measures one short-answer outcome.

An RL policy could choose columns, pairing and angles. Score edits by the reduction in target loss minus a penalty for increased loss on protected prompts. Compare with random rotations at matched edit norm, the analytic phase and the unmodified checkpoint. Reserve separate prompts for the final evaluation. No policy has been trained.

### Behavioral check · December 12, 2026

The [paired benchmark](benchmark/README.md) measured 33/48 correct with the original matrix, 32/48 at 347°, then 33/48 after restoring the original in a fresh process. One answer regressed and none improved. Both controls reproduced all first-token logits exactly. This is a local Compact model with a BF16 test matrix and an Italian diagnostic set. A single discordant item is insufficient evidence of a general effect.

The [English replication](public/benchmark-en.json) produced 39/48 across all four runs. The 347° edit changed first-token probabilities on every question while leaving every generated token unchanged. Mean loss fell because the model put more mass on starting with a letter. Loss conditional on the four letters increased slightly. The in-memory edit took a median 0.204 ms. Evaluating 48 prompts on the edited version took about 32 seconds per run after startup.

On question 8, the first-token probability of the Markdown bold marker changed from 50.12% to 47.47%. The probability of D changed from 47.34% to 50.03%. The original generated a bold C, the correct answer for 0.1 + 0.02. The edit generated D. Restricting decoding to letters at the first step would have picked D twice, hiding the regression. The higher lexical projection did not predict better task performance.

### One reflection and two measurements

Let u be a real unit vector. The Householder operator H = I − 2uuᵀ reverses the signed component along u and preserves its orthogonal complement. With w = (4, 3) and u = (0, 1), Hw = (4, −3). Both vectors have length 5. Treating their normalized entries as quantum amplitudes gives the same probabilities along the original axes. On the diagonal (1, 1)/√2, the two probabilities are 49/50 and 1/50. Recombination converts a relative sign into a measurable difference. This calculation describes a chosen measurement on an encoded vector. A language model produces token probabilities by a different computation.

### Raw-weight probe · December 12, 2026

Read only the safetensors header, the layer-39 shared-expert down projection (2,048 × 512) and 13 rows of lm_head.weight in shard 32. Decode each little-endian BF16 word by shifting its bits left 16 places into a float32 word. Use double-precision arithmetic for the following checks. No model runtime or numerical framework is required.

Take the normalized difference between mean output rows for Wait, However, But, Maybe, Perhaps and for Therefore, Thus, So, Now, The, First, Next, Let. The [vocabulary](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/tokenizer-compat/tokenizer.json) IDs are 13784, 10883, 3850, 20734, 30442 and 52971, 43022, 4272, 6820, 760, 5170, 5666, 9764. This lexical proxy adapts [Hu et al., Eq. 3](https://arxiv.org/html/2611.09382v1#S7.E3). Its relation to Qwen4 reasoning quality remains untested.

| Zero-based column j | Original uᵀw | Reflected uᵀw | After rounding back to BF16 | Changed entries |
|---:|---:|---:|---:|---:|
| 228 | −0.109735 | +0.109735 | +0.109681 | 2,029 |
| 233 | −0.125767 | +0.125767 | +0.125905 | 2,007 |
| 466 | +0.104902 | −0.104902 | −0.105000 | 2,006 |

These are all the columns with |uᵀw| ≥ 0.1. The test selects large effects of either sign. Reflecting every match can pull different columns in opposite directions. The in-memory changes preserved lengths before rounding to within 10⁻¹². The source checkpoint was read only.

### What interference buys in an ideal search

Prepare 512 equal real amplitudes. Invert the ones that pass the test, then replace every amplitude a by 2 mean(a) − a using the mean after inversion. These two reflections rotate the state toward the marked subspace. The probability of measuring any match after k iterations equals sin²((2k+1) arcsin √(3/512)). A scalar simulation checked normalization and the analytic result through 12 iterations. The probability rose from 0.586% to 99.854% at iteration 10 and fell to 88.579% by iteration 12. Nine index qubits suffice for the labels. Computing the predicate needs additional resources. [Boyer et al.](https://arxiv.org/abs/quant-ph/9605034)

The simulation enumerated the 512 scores first. It demonstrates interference with a known mask. A random scan without replacement needs at most 453 checks to match that success probability, averaging 128.23 when stopping at the first hit. A direct matrix-vector product finds all scores together. Compare a physical implementation against that optimized classical path. Include data loading, reversible score computation and uncomputation, diffusion, measurement, verification and writeback. [Amplitude amplification](https://arxiv.org/abs/quant-ph/0005055) and [input preparation](https://arxiv.org/abs/2309.13108)

### Research hypothesis

Represent an edit by a short index for a layer, a column subset and a unit direction. Reflect those columns in a candidate copy. Mark edits that reduce mean next-token negative log likelihood on target examples by at least δ while increasing it by at most ε on protected examples. Fix thresholds and a search budget before selection. Validate the selected edit on untouched prompts, including generation length, task accuracy and regressions. Use the same scoring rule for a batched classical search. A quantum search becomes attractive only when coherent scoring is cheap enough and reusable across many candidates. A test that precomputes every answer classically has already paid for the search.

## Reading, writing and repairing weights

**What computation should change, and which numbers implement it?** In weight-space programming (WSP), a programmer reads a network's parameters, infers what they do, and directly constructs or revises them. [Takehi et al.](https://rikiyat.github.io/blog/weight-space-programming/) used a general-purpose LLM as the programmer. Their November 12 clarification allows gradients in principle when the programmer chooses the intervention. Their experiments banned training and gradients.

The [original experiments](https://github.com/RikiyaT/lm_understand-logs) distinguish three skills. **Read** a trained policy to infer its game from weights and an input/output specification. **Write** a policy from the rules and architecture before playing any games. **Repair** an existing model by locating a failure and testing a targeted change. Each requires different evidence. Identifying a game says little about the ability to fix a policy.

## What one column does

An MLP's output projection adds `W a` to the residual stream. Each column `W[:, j]` contributes a vector multiplied by the intermediate activation `a[j]`. Subtracting a vector `u` from column `j` changes the output by exactly `−a[j] u` for a fixed input, before rounding. [Hu et al., §7](https://arxiv.org/html/2611.09382v1#S7)

For example, take the following two-dimensional projection and subtract `u = (1, 0)` from its second column.

```text
W  = [[2, 1],     W' = [[2, 0],
      [0, 3]]           [0, 3]]

a = (4, 2)   →   W a = (10, 6)   →   W' a = (8, 6)
a = (4, 0)   →   W a = ( 8, 0)   →   W' a = (8, 0)
```

The second input is unaffected because its second unit is silent. Every other context that activates this unit also gets the intervention. A sparse edit can therefore have broad effects.

The general rank-one edit `W' = W + α u vᵀ` adds `α (vᵀa) u` to the layer output. The vector `v` selects which activation patterns drive the change, `u` sets its direction and `α` sets its strength. Choosing `v` as a single coordinate gives the one-column case. With dense vectors, even a rank-one edit can touch every entry. [Hu et al., §7.1](https://arxiv.org/html/2611.09382v1#S7.SS1)

[Hu et al., Eq. 3](https://arxiv.org/html/2611.09382v1#S7.E3) did this to column 507 of Qwen3.5-0.8B's layer 23 MLP. They subtracted the mean embedding of forward-progress words from that of reconsideration words, using the first token of each word without a leading space. They multiplied the difference elementwise by `1 + final_norm.weight` and normalized it to unit length. [Held-out MATH-500 accuracy](https://arxiv.org/html/2611.09382v1#S3.T2) rose from 8.35% to 37.80%.

**Local tensor check, December 11, 2026.** Using the tokenizer and BF16 slices from [Qwen3.5-0.8B revision 2fc0636](https://huggingface.co/Qwen/Qwen3.5-0.8B/tree/2fc06364715b967f1860aea9cf38778875588b17), we recomputed Eq. 3 in float32 and cast back to BF16. Exactly 1,023 of 1,024 entries changed, matching the paper. Only row 400 stayed fixed (zero-based). With other activations held constant, float64 matrix-vector products gave output shift norms of 0, 0.999998 and 1.999997 for synthetic `a[507]` values of 0, 1 and −2 respectively. This checks the layer arithmetic only. We ran no model inference or benchmarks.

## The original Qwen repair used a different edit

In [Experiment 8](https://github.com/RikiyaT/lm_understand-logs/tree/main/exp8_math), the editor had practice problems, Python and 50 batched inference requests in its most successful run. A request could generate up to 512 answers or inspect up to 1,024 supplied texts. Gradient-free work can still require substantial data and compute.

The [run report](https://github.com/RikiyaT/lm_understand-logs/blob/main/exp8_math/runs/p50c/work_notes/final_report.md) describes a unit repetition direction `u` estimated from paired productive and repetitive contexts. For each of 64 selected columns in each of layers 15 and 19, the edit was `w' = w − 6 u (uᵀw)`. Thus `uᵀw' = −5 uᵀw` before rounding. The component reverses sign and grows fivefold. The [saved manifest](https://github.com/RikiyaT/lm_understand-logs/blob/main/exp8_math/runs/p50c/edit/manifest.json) records 65,260 + 64,928 = **130,188** changed BF16 values across 131,072 targeted entries.

With thinking enabled and four samples per MATH-500 problem, mean accuracy rose from [7.9%](https://github.com/RikiyaT/lm_understand-logs/blob/main/exp8_math/eval/unedited/merged.json) to [48.1%](https://github.com/RikiyaT/lm_understand-logs/blob/main/exp8_math/eval/p50c/merged.json). The share hitting 32,768 tokens fell from 93% to 33.05%. In a [separate paired practice check](https://github.com/RikiyaT/lm_understand-logs/blob/main/exp8_math/runs/p50c/final_answer.md), 576 of 579 newly correct answers had previously been truncated. This supports a repair to completion behavior. The score alone cannot establish new mathematical knowledge.

**Local checkpoint comparison.** We compared the two named projections between the base revision above and [the released edit d1671a1](https://huggingface.co/RikiyaT/Qwen3.5-0.8B-weight-space-programming/tree/d1671a178705bcab7644806d23c535517f35723b). Both column counts and BF16 counts matched the manifest. In each layer the leading singular direction of the difference accounted for over 99.999% of its squared Frobenius norm. Projecting each selected column onto that direction gave median edited-to-original ratios of −5.0004 and −5.0001, respectively. This independently checks the geometry of the stored change.

## How much does decoding explain?

[Cochran's preregistered comparison](https://arxiv.org/abs/2612.05890) tested the original two-layer repair under two benchmark configurations. These are [independent MATH-500 measurements](https://arxiv.org/html/2612.05890v1#S3), with four samples per problem.

| Configuration | Base accuracy | Edited accuracy | Mean tokens per answer, base → edited |
|---|---:|---:|---:|
| Thinking on, 32,768-token limit | 7.8% | 51.2% | 30,908 → 21,671 |
| Thinking off, 8,192-token limit | 43.4% | 45.0% | 3,702 → 3,736 |

Switching configurations on the unedited model recovered 82% of the thinking-on gain. The edited thinking-on setup still led the unedited thinking-off setup by 7.85 points using unrounded scores, at 5.9 times the output tokens. Mode, temperature, top-p and token limit all changed together. Within the thinking-off configuration the two checkpoints were statistically equivalent under the prespecified five-point margin. [Study design and limits](https://arxiv.org/html/2612.05890v1#S2)

## How to judge a proposed edit

1. **Test a simpler explanation.** Compare against a decoding change, a targeted behavioral test or a simple weight statistic. In [Nusrat and Nusrat's synthetic audit](https://arxiv.org/abs/2611.05341), an LLM identified 16 of 18 planted flaws, including just one of three hidden triggers. Protocol tests detected all 18. The [released networks and audits](https://github.com/hnusrat1/weightspace-rt) support testing detection and repair separately.
2. **State where the change lives.** A prompt changes the input. Runtime steering changes activations. A weight edit persists in the modified checkpoint. [Mysore's browser demo](https://github.com/vishalmysore/webWeightSpace) computes a direction from example texts and writes a rank-one update into MLP matrices. Stronger steering also degraded unrelated answers. Rank describes the matrix change, independent of how it was found.
3. **Freeze the candidate before testing.** Keep the original checkpoint, record the tensor diff after casting, match decoding and scoring, and measure regressions on unrelated tasks. Include a random change of equal norm as a control, as in the [original run](https://github.com/RikiyaT/lm_understand-logs/blob/main/exp8_math/runs/p50c/work_notes/final_report.md).
4. **Report failed searches.** [Hu et al.](https://arxiv.org/html/2611.09382v1#S3.SS4) found gains of 29.45, 5.00 and 27.30 percentage points across three 0.8B math searches. Across both model sizes, six of 16 searches kept the original weights. A discarded 9B math candidate gained 29.69 points in development and lost 0.35 on held-out data. [Table 2](https://arxiv.org/html/2611.09382v1#S3.T2)

## Appendix · Historical quantized checkpoint measurements

The December 11 comparison used **Qwen4-35B-A3B Compact** on Strata Metal. Qwen3.5 results below describe published experiments. Qwen4 routes each token to eight of 256 experts per MoE layer and also uses a shared expert. An edit to one routed expert can only act directly when that expert participates. Layer and column numbers from the Qwen3.5 studies need fresh localization. [Qwen4 configuration](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/config.json)

**Local checks on December 11, 2026.** On an M4 Pro with 24 GiB unified memory, Strata 0.2.29 (build 0.1.77) found all 13 model components. The saved profile `launch-compact-128k` was stopped. The installed Metal recipe passes `--mmap-experts` and sets `STRATA_METAL_STREAM=0`. These settings describe file mapping and a disabled explicit streaming path. Actual SSD traffic and generation speed require a runtime measurement. The CLI's live driver probe is unavailable on Metal.

The model directory is `~/.local/share/strata/Strata-data/models/qwen4-35b-a3b/`. The converted `metal/compact/Compact.gguf` contains dense tensors. Its `qwen4exp.strata_experts` field points to `Qwen4-35B-A3B-Compact.strata` for routed experts. The small `*_exps` GGUF entries are placeholders, as documented in the installed `tools/qwen4_strata_to_gguf.py`. The PLE table lives in its own GGUF. Inspecting one file cannot establish which bytes the runtime will consume after an edit.

We dequantized `blk.0.ffn_down_shexp.weight` (Q8_0) in memory and compared it with `model.language_model.layers.0.mlp.shared_expert.down_proj.weight` from [the official BF16 index](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/model.safetensors.index.json), reading just the header and tensor range of shard 32. Both matrices were 2,048 × 512. Flattened cosine similarity was 0.999921 and relative Frobenius error was 1.264%. This verifies access and correspondence for that shared projection.

**Connection to tensor networks.** A singular value decomposition of that local matrix gives a concrete test for low-rank structure. Its first 64 singular values account for 36.26% of the sum of squared singular values. Reaching 90% takes 359 of 512. A useful rank-one *change* can coexist with a weight matrix that is expensive to approximate at low rank. The spectrum alone predicts neither task accuracy nor inference speed.

### Qwen4 experiment · 11 December 2026

**Can we reflect one component of an expert's output without disturbing other weights?** All edits below were made in memory. The proxy uses actual weights and a chosen lexical direction. The experiment measures numerical fidelity. Establishing an effect on generation requires independent prompts and a running model.

For each of the 40 shared-expert down projections `W` (2,048 × 512), dequantize the local Q8_0 tensor. From the local output head take the mean of the rows for Wait, However, But, Maybe and Perhaps, minus the mean for Therefore, Thus, So, Now, The, First, Next and Let. Each word tokenizes to one ID without a leading space. Normalize the difference to obtain `u`. This adapts the [word contrast in Hu et al.](https://arxiv.org/html/2611.09382v1#S7.E3) to Qwen4's output head. It is an exploratory direction, with no established causal link to looping in Qwen4.

Choose the 64 columns with largest absolute projection onto `u`. Let `p` contain their signed projections and `S` their indices. Reflect each chosen column by applying `W[:, S] -= 2 outer(u, p)`. The real-valued reflection preserves the column norm, reverses its component along `u` and leaves orthogonal components alone. Applying it twice restores the column in exact arithmetic. This is a different strength from the MIT edit. For a fixed layer input `a`, the equivalent additive correction is `−2 u dot(p, a[S])` before the shared-expert gate.

| Selection, 64 of 512 columns | Median share of squared projection selected | Median relative error of Q8_0 edit | Median changed scalars outside selection |
|---|---:|---:|---:|
| Largest absolute projections | 53.25% | 9.607% | 143,969 |
| Two highest-energy aligned groups of 32 | 18.40% | 11.441% | 0 |

Error is `‖actual change − target change‖F / ‖target change‖F`, measured per layer. The gguf 0.18.0 Q8_0 round trip without an edit exactly preserved all 40 dequantized projections. Requantizing the first selection changed 6,282,449 off-target scalars in total because each block shares a scale. The median fraction of squared change outside the selection was only 0.409%. The count alone exaggerates the effect. Each row of the table has its own target.

Storing the first edit separately as FP16 factors gave 0.02894% median relative error when reconstructed in float64. One shared 2,048-element direction, 40 × 64 FP16 coefficients and 40 × 64 unsigned 16-bit indices require 14,336 bytes before headers. Explicit FP16 values for the same selected columns require 10 MiB plus indices. These are storage calculations. The runtime cost of gathering, applying and gating a correction needs measurement in Strata.

**Circuit check.** Layer 39, column 233 had the strongest absolute overlap in that layer. Normalize this real column to `w`. On 11 qubits, prepare `w`, undo the [preparation](https://quantum.cloud.ibm.com/docs/en/api/qiskit/qiskit.circuit.library.StatePreparation) of `u`, flip the phase of the all-zero basis state, then prepare `u` again. This realizes `I − 2uuᵀ`, a [reflection](https://quantum.cloud.ibm.com/docs/en/api/qiskit/qiskit.circuit.library.grover_operator). Qiskit 2.6.3, basis U/CX, optimization level 1, seed 42, unrestricted connectivity produced 6,526 U and 6,470 CX gates, depth 12,458 including input loading. Aer 0.18.4 returned a state within 4.6 × 10⁻¹¹ in Euclidean norm of the direct answer after global-phase alignment.

On the M4 Pro, median warm time over 11 batches was 3.07 µs for NumPy (1,000 reflections per batch) and 156.7 ms for a single-thread Aer statevector run including simulator dispatch and state retrieval (one run per batch, compilation excluded). A physical device would require measurements. Measuring only the overlap with `u` before or after gives the same probability, 0.197%, because squaring discards the sign. These timings describe CPU implementations.

**Compression control.** On layers 0, 9, 19, 29 and 39, compare two 163,840-scalar FP32 approximations against a 1,048,576-scalar dequantized projection. The rank-64 SVD stores two factors of sizes 2,048 × 64 and 64 × 512. The two-site [matrix product operator](https://aclanthology.org/2021.acl-long.418/) uses the rank-80 SVD of `W.reshape(32,64,32,16).transpose(0,2,1,3).reshape(1024,1024)`. Contract its two factors directly with the reshaped input. This tests one ordering and bond size.

| Median across the tested layers | Squared Frobenius norm retained | Warm CPU matrix-vector time |
|---|---:|---:|
| Original FP32 | 100% | 13.77 µs |
| Rank-64 SVD | 39.70% | 7.49 µs |
| Two-site MPO | 26.37% | 55.49 µs |

Python 3.10.19, NumPy 2.2.6, Accelerate, `VECLIB_MAXIMUM_THREADS=1`, one Gaussian input per layer (seed 42). Timing is the median of ten layer/run medians, reversing method order on the second run. Each used 10 warmups and 31 batches of 25 calls. Loading and factorization were excluded. NumPy emitted floating-point warnings during matrix multiplication. All outputs were finite and matched explicit float64 contractions of the corresponding reconstructed matrices within 10⁻⁵ relative error. Neither approximation was assessed for model quality.

## Meaningful directions and controls · December 12, 2026

[Kundu, Ghosh and Honavar](https://arxiv.org/html/2611.11537v1) study an LLM writing parameters **for** small variational quantum circuits. Their fixed classification circuits deteriorate as more angles become hard to interpret. Their sign-convention failures also motivate direct verification of each parameterization. This experiment provides no speedup estimate for editing an LLM with quantum hardware.

[Paul Gauthier’s neural quantum state experiment](https://paulg.info/2026/11/04/quantum-weight-space/) reports transferring a trained wavefunction model to larger lattices. The author diagnoses mismatched attention, amplitude scaling and sign behavior. Direct repair, subsequent fine-tuning and a Lanczos step have separate results. Network output phase in that example has physical meaning. Pairing adjacent real Qwen weights as complex coordinates is a choice of basis.

The [Awesome Weight-Space Programming index](https://github.com/Boom5426/Awesome-Weight-Space-Programming) catalogs work on direct editing, control experiments, retention and forward-only methods. It is a reading guide. Each claim needs an experiment with a relevant control.

For Qwentum, compare the [layer 39 phase forecast](benchmark/TRAJECTORIES.md) with a directional edit where the readout has a known function. Combine the two output rows responsible for opening and closing reasoning, and compare with a pure rescaling at the same final norm. Under a fixed hidden state, the predicted change in the stop logit is a single linear combination. Full generation tests whether the resulting change in stopping time helps. See the [matched experiment](benchmark/EFFICIENCY.md).
