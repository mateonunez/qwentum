"""P119.v1. Read the completed UD comparison. Only public aggregates go to stdout."""

import argparse
import hashlib
import itertools
import json
from bisect import bisect_right
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PLAN = "2818dee3df34a586d82d0d7c45376dfc06790f80cbbe1c04d02726efe6a3526d"
RECEIPT = "dd73757483034fda6620e1b252d4ebfa44caefa9702ad3b6858597fff4eb2610"
ARMS = ("H16.3", "H37", "H16.2", "H29")
GRADES = ("correct", "wrong", "invalid", "unfinished")
CLOSE, EOS = 248069, {248044, 248046}
CUTS = (80, 128, 192, 256, 384, 512)


def stamp(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def require(ok):
    if not ok:
        raise ValueError("Incomplete or inconsistent P119 input")


def route(original, edit):
    """Stop reading both streams at the first event. A shared stop commits Original."""
    for i, (a, b) in enumerate(zip(original, edit)):
        if a == CLOSE or a in EOS or b in EOS:
            return "keep", i
        if a != b:
            return ("close" if b == CLOSE else "continue"), i
    require(len(original) == len(edit) > 0)
    return "keep", len(original) - 1


def load(runs):
    folder = runs / PLAN
    plan = read(folder / "plan.json")
    require(plan == read(ROOT / "benchmark/bench-ud-series-v2.json"))
    require(plan["digest"] == PLAN == stamp({k: v for k, v in plan.items() if k != "digest"}))
    result, receipt = read(folder / "live.json"), read(folder / "decision.json")
    require(receipt.pop("digest") == RECEIPT == stamp(receipt))
    require(receipt["source"] == result["digest"] == PLAN and result["state"] == "complete")
    require(stamp(result["rows"]) == receipt["grades"] and result["protocol"] == receipt["protocol"])
    pairs = {}
    for item in result["rows"]:
        trace = read(folder / str(item["index"]) / "reasoning.json")
        turn, = trace["turns"]
        tokens = turn["tokenIds"]
        require(trace["digest"] == PLAN and trace["protocol"] == receipt["protocol"])
        require(trace["index"] == item["index"] and trace["tag"] == item["tag"])
        require(stamp(tokens) == turn["sequenceHash"] and len(tokens) == item["generated"] == turn["emitted"])
        require(0 <= item["reasoning"] == turn["reasoning"] <= len(tokens) <= item["cap"])
        key = item["suite"], item["id"], item["variant"]
        require(key not in pairs and item["gpqaStatus"] in GRADES and turn["promptHash"])
        pairs[key] = (tokens, turn["promptHash"], item)
    expected = {(lane["suite"], q, a) for lane in plan["lanes"] for q in lane["ids"] for a in plan["variants"]}
    require(set(pairs) == expected and len(pairs) == 248)
    require(len({p for _, p, _ in pairs.values()}) == 31)
    return plan, pairs


def assignments(rows, timed):
    """Count assignments at the same take rate in each stratum by panel and cost."""
    def assignments_for(panel):
        cells = defaultdict(list)
        for suite, t, take, gain, lost, cost in rows:
            if suite == panel:
                cells[bisect_right(CUTS, t) if timed else 0].append((take, gain, lost, cost))
        options = [itertools.combinations(cell, sum(row[0] for row in cell)) for cell in cells.values()]
        for selection in itertools.product(*options):
            gain = lost = cost = 0
            for _, g, l, c in itertools.chain.from_iterable(selection):
                gain += g
                lost += l
                cost += c
            yield gain, lost, cost

    # Binary search by token budget instead of materializing 58 million cross-panel pairs.
    target = sum(g for _, _, take, g, _, _ in rows if take)
    limit = sum(d for _, _, take, _, _, d in rows if take)
    costs = defaultdict(list)
    for g, lost, dt in assignments_for("gpqa-long"):
        costs[g, lost].append(dt)
    for values in costs.values():
        values.sort()
    total = priced = matched = safe = 0
    for g, lost, dt in assignments_for("gpqa-short"):
        for (other, drops), values in costs.items():
            total += len(values)
            affordable = bisect_right(values, limit - dt)
            priced += affordable
            if lost + drops == 0:
                safe += len(values)
                if g + other >= target:
                    matched += affordable
    return dict(total=total, noLoss=safe, affordable=priced, matched=matched)


def report(runs):
    plan, pairs = load(runs)
    panels, controls = {}, []
    for lane in plan["lanes"]:
        suite = lane["suite"]
        panels[suite] = {}
        for arm in ARMS:
            groups = {}
            for q in lane["ids"]:
                x, p, a = pairs[suite, q, "Original"]
                y, r, b = pairs[suite, q, arm]
                require(p == r and a["cap"] == b["cap"])
                branch, t = route(x, y)
                if branch == "keep":
                    require(x == y)
                group = groups.setdefault(branch, dict(transitions=[0] * 16, emitted=[0, 0], reasoning=[0, 0]))
                i, j = (GRADES.index(k["gpqaStatus"]) for k in (a, b))
                group["transitions"][4 * i + j] += 1
                for index, item in enumerate((a, b)):
                    group["emitted"][index] += item["generated"]
                    group["reasoning"][index] += item["reasoning"]
                if arm == ARMS[0]:
                    controls.append((suite, t, branch == "close", int(j == 0) - int(i == 0),
                                     int(i == 0 and j != 0), b["generated"] - a["generated"]))
            panels[suite][arm] = groups
    identity = stamp(sorted((key, prompt, stamp(tokens)) for key, (tokens, prompt, _) in pairs.items()))
    require(identity == "21291c9840fde91b012a7d1f5803be1e6bef196407f53a854eb4b9867a52cbd2")
    return dict(source=identity, revision="P119.v1", plan=PLAN, receipt=RECEIPT, native=False, latency=None, grades=GRADES,
                implementation=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), panels=panels,
                controls=dict(arm=ARMS[0], boundaries=CUTS, panel=assignments(controls, False),
                              timing=assignments(controls, True)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runs", type=Path, default=ROOT / ".bench-cache/ud-study-v1/runs")
    print(json.dumps(report(parser.parse_args().runs), separators=(",", ":")))
