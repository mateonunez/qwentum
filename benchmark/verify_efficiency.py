"""Audit the local model bytes, output rows and paired aggregate costs."""

import json
import sys

import numpy as np
from efficiency import CLOSE, GGUF, LIB, REPORT, bank, configuration, digest, read_row
from phases import now, save


def costs(rows, fallback):
    time = np.array([r["ms"] for r in rows]) / 1000
    tokens = np.array([r["emitted"] for r in rows])
    status = [r["status"] for r in rows]
    if fallback:
        for i, r in enumerate(rows):
            if "fallback" in r:
                time[i] += r["fallback"]["ms"] / 1000
                tokens[i] += r["fallback"]["emitted"]
                status[i] = r["fallback"]["status"]
    return time, tokens, status


def paired(ref, edit, fallback):
    x, tx, s = costs(ref, fallback)
    y, ty, t = costs(edit, fallback)
    # Resample question pairs together, without assuming independent checkpoints.
    samples = np.random.default_rng(20261212).integers(0, len(s), (20000, len(s)))

    def stats(original, new):
        ratios = (new[samples].sum(axis=1) / original[samples].sum(axis=1) - 1) * 100
        return dict(
            total=float(new.sum()),
            reduced=int((new < original).sum()),
            increased=int((new > original).sum()),
            percent=float(100 * (new.sum() / original.sum() - 1)),
            bootstrap95=np.quantile(ratios, [0.025, 0.975]).tolist(),
        )

    corrected = [i + 1 for i, (a, b) in enumerate(zip(s, t)) if a == "wrong" and b == "correct"]
    added = [
        i + 1 for i, (a, b) in enumerate(zip(s, t)) if a not in ["wrong", "correct"] and b == "correct"
    ]
    lost = [i + 1 for i, (a, b) in enumerate(zip(s, t)) if a == "correct" and b != "correct"]
    passes = not lost and bool(corrected or added or (tx.sum() > ty.sum() and x.sum() > y.sum()))
    return dict(
        correct=t.count("correct"),
        wrong=t.count("wrong"),
        invalid=t.count("invalid"),
        unfinished=t.count("unfinished"),
        fixed=corrected,
        delivered=added,
        lost=lost,
        seconds=stats(x, y),
        tokens=stats(tx, ty),
        criterion=passes,
    )


def audit():
    data = json.loads(REPORT.read_text())
    assert all(a["finished"] and len(a["rows"]) == a["n"] for a in data["arms"])
    base = data["arms"][0]["config"]
    assert digest(read_row(GGUF, CLOSE)) == base["row"]
    for a in data["arms"]:
        c = a["config"]
        rebuilt, _, _ = configuration(c["phi"], c["a"], c["b"], "gain" in c)
        assert c == rebuilt
    groups = {}
    for split, plan in data["plans"].items():
        assert plan == json.loads((LIB / f"efficiency-plan-{split}.json").read_text())
        p, k = bank(split)
        assert digest(json.dumps(p).encode()) == plan["prompt"] and digest(bytes(k)) == plan["keys"]
        group = [a for a in data["arms"] if a["split"] == split]
        assert [a["config"] for a in group] == plan["arms"]
        assert group[0]["config"] == base
        assert all(
            a["prompt"] == plan["prompt"] and a["keys"] == plan["keys"] and a["started"] > plan["frozen"]
            for a in group
        )
        rows = []
        ref = group[0]["rows"]
        for a in group:
            c = a["config"]
            errors = []
            if c["matrix"] == base["matrix"]:
                for r, b in zip(a["rows"], ref):
                    assert r["otherSha256"] == b["otherSha256"]
                    z = b["start"]
                    expected = (
                        z["close"]
                        + c["a"] * (z["close"] - z["opening"])
                        + c["b"] * (z["end"] - z["opening"])
                    )
                    if "gain" in c:
                        expected = c["gain"] * z["close"]
                    errors.append(abs(expected - r["start"]["close"]))
            rows.append(
                dict(
                    tag=a["tag"],
                    maxStopError=max(errors, default=None),
                    setupMs=a["readyMs"] + a["editMs"] + a["stageMs"],
                    primary=paired(ref, a["rows"], False),
                    replay=paired(ref, a["rows"], True),
                )
            )
        groups[split] = rows
    return dict(source=digest(REPORT.read_bytes()), groups=groups)


if __name__ == "__main__":
    report = audit()
    if "--finalize" in sys.argv:
        data = json.loads(REPORT.read_text())
        assert report["groups"] and data["status"] in ["review", "complete"]
        if data["status"] == "review":
            data.update(status="complete", updated=now())
            save(REPORT, data)
            report["source"] = digest(REPORT.read_bytes())
    save(LIB / "efficiency-audit.json", report)
    for name, group in report["groups"].items():
        for arm in group:
            v = arm["primary"]
            print(arm["tag"], v["correct"], v["tokens"], v["seconds"], arm["replay"]["correct"])
