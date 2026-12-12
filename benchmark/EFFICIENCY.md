# Qwen4 Compact · stopping and answer quality

[Live in English](http://127.0.0.1:5173/#benchmark/efficiency/en) · [Italian dashboard](http://127.0.0.1:5173/#benchmark/efficiency) · [Evidence](../public/efficiency.json)

## Mechanism

A positive [answer margin](TRAJECTORIES.md) can coexist with long or unfinished reasoning. The follow-up asks whether a small output projection edit changes when the model chooses to answer. The source is the local Q8_0 output projection of Qwen4-35B-A3B Compact. It has 248,320 rows of width 2,048. A row is 64 blocks of 32 signed bytes, each with a two-byte scale, or 2,176 bytes total.

Let C, O and E denote the output rows for the reasoning stop (248069), reasoning start (248068) and message end (248046). Use only a temporary model copy. The Python runner decodes these rows, mixes them in float64 and re-encodes the single stop row.

    C′ = C + α(C − O) + β(E − O)
    z′C ≈ zC + α(zC − zO) + β(zE − zO)

The second equation holds before quantization for an unchanged hidden state. It need not predict a later token once generations diverge. At the first position the audit compares the measured stop score with the linear prediction and hashes every other logit. The A–D output weights stay untouched. These are classical vector operations. No optimizer, training step, API inference or quantum hardware is involved.

For the first mix, α = 0.5 and β = 0. At each initial High prompt in the six-question development panel the predicted stop score remains at least 10.7 logits below the leading alternative. This is a screening check. The matched-norm ablation multiplies only the original block scales by 1.645629616, preserving the original signed codes. It matches the norm of the re-encoded mixture to within 0.1%.

## Evaluation

Use the [previous six questions](HIGH.md) for development. The baseline uses the original layer 39 projection in the same model copy as before. Each item gets the same English prompt and order under greedy High generation with a cap of 1,024 new tokens. A scored answer must contain one reasoning stop, a single A–D letter with optional simple formatting, and an end-of-sequence token. Unfinished reasoning and format failures remain separate. The primary count divides correct deliveries by **all** questions. A delivery from an unfinished baseline is distinct from fixing an explicit wrong answer.

The data source is [GPQA](https://github.com/idavidrein/gpqa/tree/56686c06f5e19865c153de0fdb11be3890014df7), © Irving David Rein under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). GPQA Extended has 98 questions outside Main and Diamond by case-folded, whitespace-normalized text. After excluding duplicate or empty options and inputs too long for the context, 96 are available. Shuffle with seed 74109 and balance the four answer positions within each block of four. Keep validation blocks disjoint and freeze the choice, inputs, labels, budget and rule before either arm runs.

For each validation block, compare the original with the selected configuration. The primary criterion requires more correct deliveries with zero losses at the same cap, or the same correct set at lower generated token count and request time. For a secondary control, if reasoning runs out of budget, close that prefix manually and allow 16 tokens in a separate replay. Report replay time and extra tokens separately. Check whether any apparent improvement survives this control.

All request times include prefill and generation measured at the private pipe. Model setup, warm-up, development probes and extra replays are excluded from primary times. Setup measurements are in the report. Runs use one process at a time with prefix caching disabled. The original runs first. Thermal drift, model quantization, a small sample and a single greedy trajectory per prompt limit interpretation. Comparisons are local, not a replication of a published GPQA score.

## Observations on December 12, 2026

The [frozen validation plan](efficiency-plan-0-12.json) compares the original, the stop contrast and the matched-norm scale without a layer 39 phase edit. [Per-question measurements](../public/efficiency.json) and the [paired audit](efficiency-audit.json) are available locally.

| High, cap of 1,024 on E1–E12 | Correct | Wrong | Unfinished | Tokens | Request time |
|---|---:|---:|---:|---:|---:|
| Original | 5 | 1 | 6 | 8,626 | 192.81 s |
| Stop contrast, α = 0.5 | 7 | 2 | 3 | 7,086 | 167.55 s |
| Scale only, ×1.645629616 | 7 | 3 | 2 | 6,208 | 158.69 s |

Neither edit fixed an explicit wrong answer or lost a previously correct one. Both delivered correct answers to E8 and E10 that were unfinished on the original. E1 also became an explicit error on both, as did E7 on the scale control. If an incorrect answer is more costly than an abstention, the delivery score alone is insufficient to choose a model.

| Including forced replay | Correct | Wrong | Invalid | Tokens | Request time |
|---|---:|---:|---:|---:|---:|
| Original | 8 | 3 | 1 | 8,654 | 241.44 s |
| Stop contrast | 8 | 3 | 1 | 7,104 | 195.96 s |
| Scale only | 8 | 3 | 1 | 6,224 | 177.33 s |

Every item had the same final outcome under the replay policy. Scaling alone used 28.1% fewer emitted tokens and 26.6% less measured request time with replay. The measured benefit is faster delivery under a constrained budget on this sample. The data do not establish greater reasoning ability, a special advantage of interference or any hardware quantum speedup.

Only one output score changed at the first position for every validation prompt. The largest absolute deviation from the predicted stop score was 0.0271 logits for the contrast and 0.00073 for scaling. The same 248,319 other first-position logits matched byte for byte between arms. We did not impose a logit bias at runtime.

The scale control reduced primary token use on ten questions, tied on two and increased on none. Request latency fell on eight and rose on four. A descriptive paired bootstrap on 12 questions (20,000 draws, seed 20261212) gives a 95% percentile interval for the scale control's primary token reduction of 13.3% to 43.6%. It does not account for different decoding settings, machine load, selection or other domains. Only two outcomes changed from incomplete to correct. A larger prospective replication is needed before deployment.

## Reproduction

Use a separate copy with the completed [primary trajectory report](TRAJECTORIES.md) and its frozen plan, without the efficiency snapshots. Run the following in the same isolated Python environment as that experiment. The optional finalization step audits all arms before stopping live updates.

```sh
python benchmark/efficiency.py
python benchmark/earlier.py
(cd benchmark && python -c "from efficiency import measure; measure('dev', dict(a=0.5), 'stop-half')")
(cd benchmark && python -c "from efficiency import measure; measure('dev', dict(a=0.5, scale_only=True), 'stop-scale')")
python benchmark/validate_efficiency.py 0-12 --a 0.5
python benchmark/verify_efficiency.py --finalize
npm test
npm run build
```

The [background note](../WEIGHT-SPACE-PROGRAMMING.md) separates classical weight editing from quantum circuit parameterization. The installed model has not been replaced.
