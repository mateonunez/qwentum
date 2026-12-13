"""Grade frozen H33 pairs after decisions are sealed. Emit counts only, never targets."""

from collections import Counter

import h33_lane as h33
import unified as u
from efficiency import bank
from short_coupling import require


def summary(panel, keys):
    rows = panel["arms"][0]["rows"]
    require(panel["status"] == "complete" and len(keys) == len(rows) and all(rows), "Incomplete H33 panel")
    counts = Counter()
    for r, k in zip(rows, keys, strict=True):
        if not r["eligible"]:
            counts["ineligible"] += 1
            continue
        m = r["memory"]
        counts["eligible"] += 1
        counts["winner"] += int(m["winner"] == k)
        counts["finalPair"] += int(k in (m["winner"], m["second"]))
        counts["memoryPair"] += int(k in (m["winner"], m["rival"]))
        counts["rivalChanged"] += int(m["second"] != m["rival"])
        counts["recoverableWrong"] += int(r["baseStatus"] == "wrong" and m["rival"] == k)
        counts["switched"] += int(r["choice"] != r["baseChoice"])
        counts["explicitFix"] += int(r["baseStatus"] == "wrong" and r["status"] == "correct")
        counts["loss"] += int(r["baseStatus"] == "correct" and r["status"] != "correct")
        counts["nativeMatches"] += m["nativeMatches"]
        counts["nativeReads"] += len(m["checkpoints"]) - 1
    return dict(counts)


if __name__ == "__main__":
    report, spec = u.load(h33.REPORT), u.load(h33.PLAN)
    u.check_state(spec, report)
    _, answers = bank("12-96")
    for p, lane in zip(report["panels"], spec["lanes"], strict=True):
        if p["status"] == "complete":
            keys = [answers[i - 13] for i in p["ids"]]
            require(u.digest(bytes(keys)) == lane["targets"], "Wrong GPQA target order")
            counts = summary(p, keys)
            proof = [u.stamp(a["rows"]) for a in p["arms"]]
            u.ultima.freeze(u.LIB / ("h33-pairs-" + p["name"] + ".json"),
                            dict(plan=report["plan"], anchor=p["anchor"], ids=p["ids"],
                                 armDigests=proof, counts=counts))
            print(p["name"], counts)
