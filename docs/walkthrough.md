# Follow one question from the grid to the score

[Italiano](it/guida-visiva.md) · [Local setup](local-development.md) · [Operator guide](grouped-gpqa.md) · [Research films](films.md)

The first example uses a real Compact result included in the repository. You can follow the screenshots here or [open the app locally](../README.md#quick-start). The [scheduling video](#video-transcript-and-controls) uses simulated data.

## Read an archived result

1. Open [E30 with H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/en). Each row is a version of the model. Each column is one question. The highlighted cell is the trial you’re reading.
2. Select **Original** in column **E30**. The model reached its 1,024-token limit without a finished answer. Select **H16.1** again. The model answered correctly in 240 tokens, including 237 spent reasoning. Active time was 7.90 seconds.
3. Open **Ranking**. When you compare the same 11 questions, H16.1 gains two correct answers. To find out why, check the [paired table against Original](../public/docs/cards/method/H16.1.md#gpqa-short--1024-tokens). E30 counts as a **recovery**. A **correction** would require a wrong answer from Original.

![Compact results on E30. The inspector shows the grade, 237 reasoning tokens, 240 total tokens and the measured time for H16.1.](assets/paired-results.png)

**Where is the reasoning text?** The public archive includes the grade and counters. The matching private record unlocks the trace on the operator Mac. A missing trace leaves a recorded grade intact. [How to interpret invalid and unfinished answers](METHODS.md#outcome-dictionary).

## Choose a version

1. Open a [method card](http://127.0.0.1:5173/#hypotheses/H37/en). Read its prediction and sources. The card uses the [catalog edition](edition.json).
2. In [Decisions](decisions.md) check the exact revision and its control. A proposal may map to multiple implementations. Search **P112** in **Plan** to find H39 and H39.1.
3. Review any manual picks. Save a new round to change a scheduled roster. Cancel the previous start if it should no longer run. Authorize the new round separately.

![H37 in Hypotheses, with its mechanism, research links, related proposals, film and paired comparison.](assets/method-and-sources.png)

## Video transcript and controls

**[Watch in English](assets/portal-en.mp4)** · [Video italiano](assets/portal-it.mp4) · 32 seconds · silent with on-screen instructions

This demo shows the private scheduler with execution disabled. The dates, versions and progress are simulated. The example uses five versions rather than the fifteen in the [Day Zero plan](grouped-gpqa.md#day-zero).

[![Simulated schedule for five versions on GPQA Long. Select to open the video.](assets/schedule-overview.png)](assets/portal-en.mp4)

| Time | What to do |
| --- | --- |
| 00:00 | In [Overview](http://127.0.0.1:5173/#home/live/en), open the scheduled GPQA round. |
| 00:04 | Check the revision, question count and token cap. Five versions on 20 questions give 100 planned trials. |
| 00:08 | Select **Manage**. Review the roster. Choose **Change times** or **Cancel schedule**. |
| 00:13 | Move the start from 19:00 to 19:30. Keep **Pause by** at 08:00 the following day. Review the time zone. |
| 00:17 | Each time change needs approval. In the demo we close without saving. The original start remains in place. |
| 00:22 | Open **Official benchmarks**. Inspect the proposed 128K context and the three tasks for Original. |
| 00:27 | Choose **Reserve** to see a proposed window. A reservation only saves the times. The pilot requires separate approval. |

![Change times dialog with the existing window above the new start, a 12 h 30 min maximum duration and the approval unchecked.](assets/schedule-editor.png)

To apply a real change, tick the authorization box, choose **Confirm change** and check the new times in Overview. Changes close 30 seconds before a scheduled GPQA start. To cancel, select **Cancel schedule** and confirm. The saved plan remains available.

To confirm that generation began, look for a fresh session and advancing counters. If the scheduled time passes without progress, review the [operator checks](grouped-gpqa.md#operator-checks) before scheduling again.

*Screenshots and recordings from 15 December 2026. The archive uses the [13 December edition](edition.json).*
