"""Reproduce the two-point stop-logit projection from the six development traces."""

import json

import numpy as np
from efficiency import (
    CLOSE,
    GGUF,
    LIB,
    OPEN,
    OUT,
    REPORT,
    decode,
    digest,
    encode,
    read_row,
)
from phases import save


def project():
    control = json.loads(REPORT.read_text())["arms"][0]
    items = json.loads(OUT.read_text())["items"]
    assert control["tag"] == "stop-calibration" and len(items) == len(control["rows"]) == 6
    rows = control["rows"]
    fit = next(i for i, item in enumerate(items) if item["split"] == "diamond" and item["id"] == 66)
    anchors = {p["mode"]: p for p in rows[fit]["probes"]}
    assert rows[fit]["closed"] and rows[fit]["status"] == "correct"
    matrix = [[anchors[mode]["close"], anchors[mode]["opening"]] for mode in ("start", "late")]
    dc, do = np.linalg.solve(matrix, [-1.0, 2.0])
    c, o = [decode(read_row(GGUF, t)).ravel() for t in (CLOSE, OPEN)]
    assert digest(read_row(GGUF, CLOSE)) == control["config"]["row"]
    target = (1 + dc) * c + do * o
    encoded = encode(target.reshape(64, 32))
    actual = decode(encoded).ravel()
    traces = []
    for item, row in zip(items, rows):
        points = []
        for probe in row["probes"]:
            if probe["mode"] == "after":
                continue
            base = probe["close"]
            delta = dc * base + do * probe["opening"]
            gap = base - probe["rival"]
            points.append(
                {
                    "token": probe["t"],
                    "mode": probe["mode"],
                    "base": base,
                    "delta": float(delta),
                    "gap": gap,
                    "flipped": bool((gap > 0) != (gap + delta > 0)),
                }
            )
        traces.append(
            {"split": item["split"], "id": item["id"], "status": row["status"], "points": points}
        )
    return {
        "close": float(1 + dc),
        "opening": float(do),
        "fitIndex": fit,
        "row": digest(encoded),
        "changed": int(np.count_nonzero(c != actual)),
        "relativeError": float(np.linalg.norm(actual - target) / np.linalg.norm(target)),
        "weights": [
            {"index": i, "close": float(c[i]), "opening": float(o[i]), "after": float(actual[i])}
            for i in [0, 1, 2, 5, 7]
        ],
        "traces": traces,
    }, encoded


if __name__ == "__main__":
    result, _ = project()
    save(LIB / "selective.json", result)
    print(result["close"], result["opening"], result["changed"], result["relativeError"])
    for tr in result["traces"]:
        print(tr["id"], [(p["token"], round(p["delta"], 2), p["flipped"]) for p in tr["points"]])
