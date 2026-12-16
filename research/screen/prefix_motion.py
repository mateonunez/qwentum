"""Directional controls for the same exposed P118 paths. All scores precede their targets."""

import json
from collections import Counter
from itertools import combinations

import numpy as np

from .convergence_contract import output_plane, require
from .prefix_charts import performance, summary
from .repair_direction import CLOCKS, EPS, PACKETS, STUDY, load_pilot, softmax


def top(scores):
    near = np.flatnonzero(np.max(scores) - scores <= EPS)
    return int(near[0]) if len(near) == 1 else None


def reflect(z1, z2):
    a, b = np.sqrt(softmax(z1)), np.sqrt(softmax(z2))
    c = a @ b
    r = 2 * c * b - a
    valid = bool(np.all(r >= 0)) and top(b) is not None and top(r * r) is not None
    if valid:
        # Positive scale preserves the complete ordering, including the leader.
        require(2 * c - 1 > 0 and top(b + (b - a) / (2 * c - 1)) == top(r * r), "Reflection identity failed")
    return {
        "sphere": top(r * r) if valid else None,
        "unit": top(2 * b - a),
        "logit": top(2 * z2 - z1),
        "stay": top(b),
    }


def motion(window, plane):
    """Interpolate signed, already observed displacements from a disjoint query window."""
    w, basis = plane
    h = window.astype(float)
    require(h.shape == (32, w.shape[1]) and np.isfinite(h).all(), "Expected 32 states")
    origin = h[4:20].mean(axis=0)
    x = h[4:20] - origin
    r = h[-8:].mean(axis=0) - origin
    z = h @ w.T
    changes = z[8:24] - z[:16]
    base = z[-8:].mean(axis=0)

    def advance(X, query):
        gram = X @ X.T
        penalty = np.trace(gram) / len(X)
        if penalty <= EPS:
            return np.zeros(4)
        return changes.T @ np.linalg.solve(gram + penalty * np.eye(len(X)), X @ query)

    visible = x @ basis
    query = r @ basis
    dynamic = advance(x - visible @ basis.T, r - query @ basis.T)
    return {
        "residual": base + dynamic,
        "reverse": base - dynamic,
        "recent": base,
        "visible": base + advance(visible, query),
        "full": base + advance(x, r),
        "velocity": 2 * base - z[-16:-8].mean(axis=0),
    }


def preference(window, weights):
    """Pairwise signed ranks over the two halves, compared with differences of means."""
    z = window.astype(float) @ weights.T
    gaps = z[:, :, None] - z[:, None, :]
    diff = gaps[16:, None] - gaps[None, :16]
    return np.sign(diff).mean(axis=(0, 1)), diff.mean(axis=(0, 1))


def treatment(records, predicted, initial):
    mask = [m is not None and l is not None and m != l for m, l in zip(predicted, initial, strict=True)]
    chosen = [256 if wait else 128 for wait in mask]
    changes = Counter()
    advantage = []
    for group in sorted({r["group"] for r in records}):
        rows = [(r["branches"], wait) for r, wait in zip(records, mask, strict=True) if r["group"] == group]
        q = sum(wait for _, wait in rows) / len(rows)
        contrast = 0
        for b, wait in rows:
            x, y = b[128]["status"], b[256]["status"]
            contrast += (wait - q) * (int(y == "correct") - int(x == "correct"))
            if wait:
                if x == "correct" and y != "correct":
                    changes["loss"] += 1
                if x != "correct" and y == "correct":
                    changes["fix" if x == "wrong" else "recovery"] += 1
        advantage.append(contrast)
    return {
        "delayed": sum(mask),
        "vs128": {s: changes[s] for s in ("fix", "recovery", "loss")},
        "vsRandomNet": float(sum(advantage)),
        "withoutBest": float(sum(advantage) - max(advantage)),
        "outcome": summary(records, chosen),
    }


def spherical(records, inputs, weights):
    methods = [reflect(*(w[t].astype(float).mean(axis=0) @ weights.T for t in (64, 128))) for w in inputs]
    eligible = [i for i, row in enumerate(methods) if row["sphere"] is not None]
    initial = [v["stay"] for v in methods]

    def hits(name, indices, natural=False):
        def answer(i):
            return (records[i]["original"] if natural else records[i]["branches"][256])["option"]

        return (
            sum(methods[i][name] is not None and methods[i][name] == answer(i) for i in indices)
            if indices
            else None
        )

    def read(name):
        blind = [row[name] if row["sphere"] is not None else None for row in methods]
        return {
            "all": hits(name, range(len(records))),
            "matched": hits(name, eligible),
            "correctOptionMatched": sum(methods[i][name] == records[i]["key"] for i in eligible)
            if eligible
            else None,
            "naturalMatched": hits(name, eligible, True),
            "differentFromSphere": sum(methods[i][name] != methods[i]["sphere"] for i in eligible),
            "delayMatched": treatment(records, blind, initial),
        }

    return {
        "paths": len(records),
        "eligible": len(eligible),
        "readable": sum(r["branches"][256]["option"] is not None for r in records),
        "naturalReadableMatched": sum(records[i]["original"]["option"] is not None for i in eligible),
        "readouts": {k: read(k) for k in methods[0]},
    }


def indices(cells, same_option=False):
    for i, j in combinations(range(len(cells)), 2):
        a, b = cells[i], cells[j]
        if (a["group"], a["clock"]) != (b["group"], b["clock"]):
            continue
        if same_option and (a["now"] is None or a["now"] != b["now"]):
            continue
        if None not in (a["next"], b["next"]) and a["next"] != b["next"]:
            yield a["group"], i, j


def pairing(cells, readings, same_option=False):
    pairs = list(indices(cells, same_option))
    results = {}
    for name in readings[0]:
        delta = []
        # Choose the contrasted pair of letters for scoring only, after all matrices are fixed.
        for _, i, j in pairs:
            a, b = cells[i]["next"], cells[j]["next"]
            delta.extend([readings[i][name][a, b], readings[j][name][a, b]])
        contrasts = [(g, 2 * k, 2 * k + 1) for k, (g, _, _) in enumerate(pairs)]
        results[name] = performance(contrasts, delta)[0]
    return {"pairs": len(pairs), "questions": len({x[0] for x in pairs}), "rank": results}


def replay():
    records, inputs, w, _, _ = load_pilot()
    plane = output_plane(w)
    cells, tables, future, fixed, natural = [], [], [], [], []
    for row, hist in zip(records, inputs, strict=True):
        for t in CLOCKS[:-1]:
            window = hist[t]
            score = motion(window, plane)
            prefix = row["prefix"][t - 32 : t]
            score["tokens"] = np.array([prefix.count(code) for code in (32, 33, 34, 35)])
            ranks, means = preference(window, w)
            table = {name: v[:, None] - v[None, :] for name, v in score.items()}
            table.update(rank=ranks, mean=means)
            tables.append(table)
            cells.append(
                {
                    "group": row["group"],
                    "clock": t,
                    "now": row["branches"][t]["option"],
                    "next": row["branches"][2 * t]["option"],
                }
            )
            future.append({name: top(s) for name, s in score.items()})
            if t == 128:
                fixed.append(table)
                natural.append({**cells[-1], "next": row["original"]["option"]})
    one = [cell for cell in cells if cell["clock"] == 128]
    return {
        "revision": "reflection-veto.v1",
        "study": STUDY,
        "packets": PACKETS,
        "development": True,
        "reflection": spherical(records, inputs, w),
        "dynamic": {
            "paths": len(cells),
            "readable": sum(x["next"] is not None for x in cells),
            "hits": {
                k: sum(y[k] is not None and y[k] == x["next"] for x, y in zip(cells, future, strict=True))
                for k in future[0]
            },
            "future": pairing(cells, tables),
            "matched128": pairing(one, fixed, True),
            "natural128": pairing(natural, fixed, True),
        },
    }


if __name__ == "__main__":
    print(json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False))
