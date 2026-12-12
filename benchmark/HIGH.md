# Qwen4 Compact with high reasoning effort

[Dashboard in English](http://127.0.0.1:5173/#benchmark/en) · [Italian dashboard](http://127.0.0.1:5173/#benchmark) · [Generated answers, scores only](../public/high.json) · [Bounded choice](../public/bounded.json)

## Observations on December 12, 2026

| High, 4,096 tokens | Original | 294° |
|---|---:|---:|
| Correct answers returned | 2 | 2 |
| Wrong answers returned | 1 | 1 |
| Reasoning unfinished | 3 | 3 |
| Emitted tokens | 14,676 | 17,315 |
| Time across all six requests | 268.0 s | 304.3 s |

Both versions finished Diamond #66 correctly and Main #85 incorrectly. These are the only two fully paired High answers. The original also got Main #138 right in 532 tokens. The edit reached the limit on that item but got Diamond #115 right in 3,301 tokens, where the original reached the limit. Main #101 and #69 were unfinished for both. The edit used 18% more output tokens and took 13.6% longer on this panel. There is no observed gain in correct answers within the cap.

Off returned a readable leading letter on three of six questions per version, all incorrect. All Off generations hit 32 tokens, so the letters are provisional. Among questions with readable answers at both efforts, the original went from 0/2 to 2/2 and the edit from 0/1 to 1/1. Only Diamond #66 is scorable across all four conditions. In particular, the edited model's earlier first-token win on #66 disappears when reading the generated letter even at Off. All twelve first-token correctness checks agreed with the earlier experiment.

### Forced choice after up to 1,024 reasoning tokens

| Question | Original Off | Original High | 294° Off | 294° High |
|---|---:|---:|---:|---:|
| Main #101 | −0.049 | −1.335† | −0.033 | −0.825† |
| Main #69 | +0.014 | +2.397† | +0.002 | +1.223† |
| Diamond #66 | −0.032 | +8.291 | +0.011 | +9.691 |
| Diamond #115 | +0.005 | +1.744† | +0.011 | +0.937† |
| Main #138 | −0.235 | +8.205 | −0.253 | +1.724† |
| Main #85 | +0.041 | −9.447† | +0.065 | −10.957 |
| Correct | 3/6 | 4/6 | 4/6 | 4/6 |

The † symbol marks forced stops. High produced the same four successes and two failures for both projections. Compared with Off, the original gained #66 and #138 and lost #85. The edit gained #138 and lost #85. On #138 the edited version already favored the key when interrupted, yet never gave a final answer within 4,096 tokens in the generation trial.

The pilot supports retaining the original weights. A useful follow-up would rotate answer positions and compare completed answers under a fixed budget on fresh questions. The two versions may generate different reasoning prefixes, so differences in the final margins include both the weight change and the intervening generation.

## Scope

Does the [294° edit](MARGINS.md) retain its advantage on Diamond #66 when Qwen4 can reason before answering? Does high reasoning effort help the original on examples close to a decision boundary?

We selected six English [GPQA](https://github.com/idavidrein/gpqa/tree/56686c06f5e19865c153de0fdb11be3890014df7) questions after seeing the earlier first-token results. Diamond #66 and #115 probe the earlier correction and a fragile correct answer. Main #101, #69, #138 and #85 come from the disjoint set of 250 questions. IDs are one-based positions in the local shuffled order. The original initially picked three correct letters and three incorrect ones. This selection cannot estimate overall accuracy or establish generalization. Source questions © Irving David Rein, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The reports omit questions and answer keys.

## Matched trials

Each version receives identical English user text, option order and instructions. The system effort and the assistant's reasoning prefix change together. Greedy decoding and disabled prompt caching keep the local comparison consistent. The [Qwen4 thinking controls](https://huggingface.co/Qwen/Qwen4-35B-A3B#thinking-control) identify the effort setting. These runs do not reproduce the published benchmark protocol.

1. In the generation trial, Off gets up to 32 tokens. High gets 4,096 including the final answer. The parser reads a leading A–D after the reasoning stop token for High or directly for Off, accepting simple formatting. A letter can count even if later text hits the cap. A missing stop token in High or an unreadable letter leaves the response unscored. Each paired comparison uses only questions with a readable letter in both conditions.
2. We added a separate diagnostic after observing incomplete generations. Off uses the highest of the four initial letter logits, checked against the earlier run. High repeats generation for up to 1,024 tokens. If reasoning has not ended we append its stop token. We replay the resulting prefix in the same version and subtract the largest distractor logit from the correct letter's logit. A positive margin wins. This forced choice can differ from the letter the model would generate. It also incurs the extra cost of replay.

The two trials share the same six questions. They are dependent measurements. Neither run trains the model. The same Qwen4-35B-A3B Compact engine loads a temporary copy per arm. The target BF16 projection is served as Q8_0. Only the original and the previously fixed 294° projection are tested. The runner checks the tokenized inputs, answer keys, engine, tokenizer and matrix digests. Wall times per request include prompt processing and generation, excluding engine startup. The original always runs first. Timings are descriptive.

## Why look beyond accuracy?

The earlier [margin breakdown](margin-detail.json) uses all 250 Main questions outside Diamond with reasoning off. Of 155 mistakes, 60 moved closer and 95 further from zero. The median absolute distance was 3.3867 logits and the median absolute movement was 0.0234. Just one mistake started within 0.1 of zero. Main #101 went from −0.0493 to −0.0326. Main #69 stayed correct by only +0.0016.

Across all 250 questions the margin improved for 41/47 with A as the key and 3/73 with C as the key. Diamond #66 also has A as the key. This association motivates a test that rotates all four choices while tracking the same answer text. It does not by itself establish position bias.

## Reproduction

Use a separate working copy without the two public snapshots. Both runners guard existing evidence against overwrite. Use the same local setup as the [margin experiment](MARGINS.md). Browser polling stops once each report is complete. Generated reasoning is never written to the reports.

```sh
for runner in high bounded margin-detail
do
  uv run --no-project --isolated --index-url https://pypi.org/simple --python 3.12 \
    --with numpy==2.5.5 --with tokenizers==0.23.3 python -u "benchmark/$runner.py" || exit 1
done
npm test
npm run build
```
