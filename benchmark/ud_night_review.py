"""Read-only, paired Day Zero review. No enrollment, model or verifier."""
from collections import Counter, defaultdict
from itertools import takewhile

import ud_group as group
import ud_metal37 as metal37
from transfer import check, stamp
from transfer_night import read

c = group.native.c


def archive():
    panels = []
    for source in read(c.HERE / "gpqa-archive-v1.json")["udSources"]:
        data = read(c.ROOT / source["plan"] / "live.json")
        rows = data["rows"]
        check(data["digest"] == source["plan"] and len(rows) == source["count"]
              and stamp(rows) == source["grades"], "Archive drift")
        totals = defaultdict(Counter)
        for row in rows:
            totals[row["suite"]][row["variant"]] += int(row["gpqaStatus"] == "correct")
        panels.append(dict(**source, correct=dict(totals)))
    return panels


def paired(rows, streams, arm, suite):
    items = {(r["variant"], r["id"]): dict(r, loop=r["repeatTokens"] >= 256) for r in rows}
    stats = c.transfer.compare(items, arm, suite)
    check(stats["matched"] == stats["expected"], "Incomplete pair")
    changes, splits, outcomes = Counter(), defaultdict(Counter), Counter()
    saved, shared = [], 0
    for name, q in items:
        if name != arm:
            continue
        x, y = items["Original", q], items[arm, q]
        a, b = x["gpqaStatus"], y["gpqaStatus"]
        outcomes[b] += 1
        changes[a + ">" + b] += 1
        left, right = streams["Original", q], streams[arm, q]
        n = sum(1 for _ in takewhile(lambda p: p[0] == p[1], zip(left, right)))
        shared += n
        kind = ("same" if left == right else "afterClose" if c.CLOSE in left[:n]
                else "end" if n == min(len(left), len(right))
                or left[n] in group.native.bench_baseline.EOS or right[n] in group.native.bench_baseline.EOS
                else "candidateClose" if right[n] == c.CLOSE else "originalClose"
                if left[n] == c.CLOSE else "ordinary")
        splits[kind][a + ">" + b] += 1
        saved.append(x["generated"] - y["generated"])
    net = outcomes["correct"] - sum(r["reward"] for r in rows if r["variant"] == "Original")
    # Offline first-divergence ablation. Candidate CLOSE is accepted only at the first split.
    accepted = splits.get("candidateClose", {})
    replay = Counter()
    for pair, count in changes.items():
        a, b = pair.split(">")
        replay[b] += accepted.get(pair, 0)
        replay[a] += count - accepted.get(pair, 0)
    return dict(**stats, outcomes=dict(outcomes), correct=outcomes["correct"], net=net,
                closeOnlyReplay=dict(+replay),
                dropBestNet=net - int(any(changes[s + ">correct"] for s in ("wrong", "invalid", "unfinished"))),
                transitions=dict(changes), firstSplit=dict(splits), sharedTokens=shared,
                emittedSaved=sum(saved), dropBestSaved=sum(saved) - max(saved))


def review():
    tok, bank = c.inputs()
    panels, receipts, rankings = {}, {}, {}
    for plan in group.day_zero():
        folder = c.ROOT / plan["digest"]
        protocol, jobs = metal37.release(plan), c.jobs(plan)
        report = group.native.extended.closed(folder, plan, protocol, jobs)
        streams, peers = {}, {}
        for job, row in zip(jobs, report["rows"], strict=True):
            check(metal37.audit(folder, plan, protocol, tok, bank, job, peers) == (row, False),
                  "Grade or placement mismatch")
            streams[row["variant"], row["id"]] = read(folder / str(job["index"]) / "reasoning.json")["turns"][0]["tokenIds"]
        panels[plan["stage"]] = {arm: paired(report["rows"], streams, arm, jobs[0]["suite"])
                                  for arm in plan["variants"]}
        receipts[plan["stage"]] = dict(plan=plan["digest"], snapshot=stamp(report))
        results = panels[plan["stage"]]
        check(results["H16.3"]["closeOnlyReplay"] == Counter(results["P119"]["outcomes"]),
              "Offline routing disagrees with native P119")
        rankings[plan["stage"]] = sorted(results, key=lambda a: (
            -results[a]["correct"], results[a]["lost"], results[a]["newWrong"],
            results[a]["newInvalid"], -results[a]["emittedSaved"]))
    decisions = {}
    for arm, short in panels["short"].items():
        long = panels["long"][arm]
        if arm == "Original":
            status = "reference"
        elif arm.endswith("-M"):
            status = "control"
        elif short["decision"] == long["decision"] == "review":
            status = "independent-validation"
        elif long["net"] > 0 or short["net"] > 0:
            status = "isolate"
        else:
            status = "exclude-current-transfer"
        decisions[arm] = status
    return c.sealed(dict(receipts=receipts, panels=panels, history=archive(), decisions=decisions, rankings=rankings,
                         transfer=["Original"], scope="Exposed screening only. No independent confirmation."))
