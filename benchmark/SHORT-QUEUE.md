# Ultima Short supplements

The [common plan](unified-plan.json) measures 31 arms across 47 questions. All supplements use the same 11 GPQA Short IDs and 1,024-token cap. Comparisons reuse earlier controls and are exploratory. The [Tests page](http://127.0.0.1:5173/#ultima/tests/short/en) shows the actual order.

| Group | Position | Ordered variants | Extra generations |
|---|---|---|---:|
| [v1](SHORT-EXTENSION-v1.md) | After H9 | H7.3, H16, H17, H18+, H18−, H18-R, H19, H23 | 88 |
| [v2](SHORT-EXTENSION-v2.md) | Before H11 | H24-A, H24-B, H24-C | 33 |
| [v3](short_h16.py) | After H12-R | H16.3, H16.1, H16.2 | 33 |
| [v4](short_h253.py) | After v3 | H25.3-E, H25.3-L | 22 |
| [v5](short_margins.py) | After v4 | H29, H31 | 22 |
| [v6](short_protected.py) | After v5 | H31.1 | 11 |

Through v6 this gives 50 Short arms, 550 Short generations and 1,666 overall. Long, math and Python keep their original orders and denominators.

## Development and decision

Both v3 and v4 reconstruct H16 from six dense development prefixes, verify the label digest and reproduce its exact Q8 close row. Only this output row changes. Both require positive signed margins and exact development first hits after encoding the raw delta at 95%, 100% and 105%.

- H16.3 reduces the early mean shift by 25% while preserving the later mean before quantization. H16.1 penalizes the common early direction and may attenuate later states too. H16.2 removes the initial prompt span. All three keep the 2,054 H16 constraints.
- H25.3 changes one development target to another correct fixed checkpoint. Among 11 alternatives, 8 passed all three scales. The smallest decoded displacement in each direction gave Main 69 from 256 to 80 and Diamond 66 from 128 to 192. These use different questions, so a direct contrast cannot isolate timing. This intervention is independent of the diagnostic H25 phase rotation.
- H29 minimizes the additional edit to raw H16.3 subject to unit signed margins at both ends of the 0.95–1.05 interval. Affinity in the unquantized scale covers the interval. Independently re-encoding 21 scales gives a worst observed margin of 0.974458 versus 0.038286 for H16.3. The Q8 check covers those samples only.
- H31 minimizes the sum of five known correct stop times. The sixth trace stays protected through step 512 in every schedule. The H16.3 norm cap returned H16, so the exploratory ceiling was widened to H29’s decoded norm of 0.419861223 before scoring. Of 72 schedules, 37 qualified at nominal scale and 21 retained their first hits at both endpoints. Two tied on time. The smaller decoded edit won. Its target sum is 1,424 versus 1,536 for H16, a development proxy. The lowest Q8 margin across the same 21 scales is only 0.007827 at 95%.

Use H16 as the primary control and Original as a secondary control. Compare individual outcomes, reasoning tokens, total tokens and active time. Check E30 and E41 both included and excluded, then inspect E54. Passing requires zero lost correct answers, zero new wrong or invalid answers and the common thresholds for token and active-time savings. A development hit alone says nothing about answer quality.

The v5 dashboard also pairs each new version with the completed H16.3 arm, using the exact hash recorded in the batch. Inspect E92 separately and repeat the comparison omitting only E92. These sensitivity views leave all 11 questions in the main score.

The v6 dashboard defaults to H31 as soon as its 11 results are available. H16 remains the registered baseline. H31.1 keeps H31’s 1,424 development steps and 1,942 signed constraints. It retains a nominal raw margin of at least one, then tries endpoint floors of 0.55, 0.275, 0.1375 and 0.06875 in order. The first candidate within H29’s cap that passes the same 21 Q8 checks wins. The full development set selects 0.55. The worst sampled Q8 margin rises to 0.531490. This is a calibration result. Measure paired correctness and cost independently.

## Append another static close row

1. Run `python3 -B benchmark/short_queue.py` to inspect admission, batch IDs, payload integrity and progress. This command has no inference or registration side effects.
2. Follow the offline builder pattern in [short_h16.py](short_h16.py). Fit on development data only. Freeze the expected Q8 hashes, calibration checks, comparison control, order, and interpretation before scoring.
3. In the benchmark environment, pass the ordered mapping of hypothesis IDs to Q8 bytes, metadata and audit to `short_queue.register`. Supply Italian and English title and help pairs in that order. Use a core or v1/v2 control. The optional excluded IDs affect the sensitivity view only. Keep the inspection list separate.
4. The builder's default mode only verifies the rows. Its explicit `--queue` mode registers them. The registry links batches by digest and stores Q8 payloads in the private cache. Identical retries are safe. Changed registrations, duplicate rows and attempts after the seal are rejected.
5. Check the registry again and open Plan and live, Tests and Hypotheses. The runner admits new batches between completed groups under the existing inference lock, resumes missing answers only and checks non-close logits against Original. The admission lock serializes registration with the final seal. Once sealed, the worker continues to Long.

The queue accepts static close rows on Original only. Different matrices or decoding policies require a separate protocol. Never edit the roster, reports or seal by hand. Keep prompts, Q8 payloads and local model output private.
