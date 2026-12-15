# Review a run before it starts

[Italiano](it/guida-visiva.md) · [Setup](local-development.md) · [Operator guide](grouped-gpqa.md) · [Research films](films.md)

**[Watch the English tour](assets/portal-en.mp4)** · [Video italiano](assets/portal-it.mp4) · 32 seconds · silent with on-screen instructions

The recording shows the operator interface in an isolated copy with launch disabled. Dates, selections, progress and qualifications in the scheduling demo are synthetic. For a real comparison you can inspect in any checkout, jump to [Read an archived result](#read-an-archived-result).

[![Overview highlights Long, its time window and the five selected versions in the simulated schedule.](assets/schedule-overview.png)](assets/portal-en.mp4)

## Video transcript and controls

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

## Choose a version

1. Open a [method card](http://127.0.0.1:5173/#hypotheses/H37/en). Read its prediction and sources. The card uses the [catalog edition](edition.json).
2. In [Decisions](decisions.md) check the exact revision and its control. A proposal may map to multiple implementations. Search **P112** in **Plan** to find H39 and H39.1.
3. Review any manual picks. Save a new round to change a scheduled roster. Cancel the previous start if it should no longer run. Authorize the new round separately.

![H37 in Hypotheses, with its mechanism, research links, related proposals, film and paired comparison.](assets/method-and-sources.png)

## Read an archived result

[Open E30 with H16.1](http://127.0.0.1:5173/#home/short/E30/H16.1/en) in the Compact archive. Select the same column for Original. It reached the budget. H16.1 gave a correct answer using 240 total tokens. Count this as a recovery. A fix would require an explicitly wrong reference answer. The recorded grade is public. Reading a private trace requires the matching local record.

![Question E30 in the historical Compact grid with H16.1 selected and its cost shown alongside.](assets/paired-results.png)

For a live comparison, wait for a fresh session and trial progress. A saved time alone cannot demonstrate that the model started. If the time passed without a start, inspect the [operator checks](grouped-gpqa.md#operator-checks) before scheduling again.
