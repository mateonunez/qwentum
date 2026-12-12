"""Reproduce the Ultima refinement offline. No generator or external data calls."""

from collections import Counter

import numpy as np
from efficiency import decode, encode
from h52 import CACHE, LIB, LIVE, load, stamp, trace_path, variants
from ultima import EVIDENCE, PLAN, freeze

RULE = {
    "window": 512,
    "lagMin": 16,
    "lagMax": 128,
    "minOverlap": 64,
    "threshold": 0.5,
    "timer": 200,
    "decision": "First H2 proposal at or before H1. Use only preceding original margins. Retain the chosen row for the rest of the answer. Default to H1 on insufficient data.",
    "fallback": "H1",
    "tie": "H2 proposal checked first",
}
LOCK = LIB / "ultima-cycles-plan.json"


def spectrum(signal, window=RULE["window"]):
    """Lag-wise Pearson correlation, centering the two overlapping slices separately."""
    x = np.asarray(signal[-window:], dtype=float)
    scan = []
    for lag in range(RULE["lagMin"], min(RULE["lagMax"], len(x) - RULE["minOverlap"]) + 1):
        a, b = x[lag:], x[:-lag]
        a, b = a - a.mean(), b - b.mean()
        norm = np.linalg.norm(a) * np.linalg.norm(b)
        if norm > 0:
            scan.append((lag, float(np.clip(a @ b / norm, -1, 1))))
    return scan


def peak(signal, window=RULE["window"]):
    values = spectrum(signal, window)
    if not values:
        return None
    lag, r = max(values, key=lambda pair: pair[1])
    return {"lag": lag, "r": r, "plus": 2 + 2 * r, "minus": 2 - 2 * r}


def route(signal, method):
    """At the first H2 proposal, the signal excludes the proposal token itself."""
    if method == "timer":
        return 2 if len(signal) < RULE["timer"] else 1
    assert method == "H10"
    p = peak(signal)
    return 2 if p and p["r"] >= RULE["threshold"] else 1


def replay():
    report = load(LIVE.with_name("dimension-h52-long.json"))
    traces = load(trace_path("long", 0))
    assert traces["plan"] == report["plan"] == stamp(load(LIB / "h52-long-plan.json"))
    assert report["ids"][:4] == [14, 23, 26, 29] and report["budget"] == 4096
    observations = []
    rows = {name: [] for name in ("Original", "H1", "H2", "H10", "timer")}
    for i, q in enumerate(report["ids"][:4]):
        source = traces["series"][str(q)][0]
        original, h1, h2 = [a["rows"][i] for a in report["arms"][:3]]
        fc = report["forecasts"][i]
        assert fc["valid"]
        for j, r in enumerate((original, h1, h2)):
            assert r["prefix"] == fc["predictions"][j]["prefix"]
            assert (r["reasoning"] if r["closed"] else None) == fc["predictions"][j]["stop"]
        assert h2["closed"] and h1["closed"] and h2["reasoning"] <= h1["reasoning"] < len(source)
        before = source[: h2["reasoning"]]
        choices = [route(before, name) for name in ("H10", "timer")]
        for j, name in enumerate(rows):
            rows[name].append((original, h1, h2)[j if j < 3 else choices[j - 3]])
        observations.append(
            {
                "id": q,
                "atH1": peak(source[: h1["reasoning"]]),
                "atH2": peak(before),
                "t1": h1["reasoning"],
                "t2": h2["reasoning"],
                "h1": h1["status"],
                "h2": h2["status"],
                "gate": choices[0],
                "timer": choices[1],
            }
        )
    totals = [
        {
            "name": n,
            "correct": sum(r["status"] == "correct" for r in a),
            "invalid": sum(r["status"] == "invalid" for r in a),
            "wrong": sum(r["status"] == "wrong" for r in a),
            "reasoning": sum(r["reasoning"] for r in a),
            "tokens": sum(r["emitted"] for r in a),
            "ms": sum(r["ms"] for r in a) if n in ("Original", "H1", "H2") else None,
        }
        for n, a in rows.items()
    ]
    e29 = traces["series"]["29"][0]
    checkpoints = [
        {"t": t, "window": w, **peak(e29[:t], w)}
        for t, w in [(545, 512), (1763, 512), (1795, 512), (1827, 512), (4096, 2048)]
    ]
    return {"cases": observations, "totals": totals, "checkpoints": checkpoints}


def constraints(questions, report):
    result = {}
    for key, series in questions.items():
        n = len(series[1])
        q = int(key)
        mat = np.array([series[j][:n] for j in [0, 1, 5, 3, 4]], dtype=float).T
        assert mat.shape == (n, 5)
        mat[:, 1:] -= mat[:, 0:1]
        row = report["arms"][1]["rows"][report["ids"].index(q)]
        assert row["reasoning"] + int(row["closed"]) == n
        # Require every available prefix to stay open, except a correct H1 stop.
        if row["status"] == "correct":
            mat[-1] *= -1
        result[q] = mat
    return result


def maximize(mat, cols):
    from scipy.optimize import linprog

    a = np.column_stack([mat[:, cols], np.ones(len(mat))])
    sol = linprog(-np.eye(a.shape[1])[-1], a, -mat[:, 0], bounds=(None, None))
    if not sol.success:
        raise ValueError(sol.message)
    assert np.max(a @ sol.x + mat[:, 0]) < 1e-6
    return sol.x[:-1], float(sol.x[-1])


def geometry(arms, evidence):
    main = load(trace_path("main", 0))
    assert stamp(main) == evidence["traces"]["main"]
    pieces = constraints(main["series"], load(LIVE.with_name("dimension-h52-main.json")))
    mat = np.vstack(list(pieces.values()))
    models = []
    for name, cols in [
        ("H1 + Mirror", [1, 2]),
        ("H1 + Min", [1, 3]),
        ("H1 + 315", [1, 4]),
        ("H1 + Mirror + Min", [1, 2, 3]),
    ]:
        coef, worst = maximize(mat, cols)
        models.append({"name": name, "coef": coef.tolist(), "worst": worst})
    c, h1, mirror, minimum = [decode(arms[i][2]).ravel() for i in [0, 1, 5, 3]]
    effect = coef @ np.stack([h1 - c, mirror - c, minimum - c])
    folds = []
    for q, test in pieces.items():
        train = np.vstack([m for j, m in pieces.items() if q != j])
        fit, _ = maximize(train, [1, 2, 3])
        folds.append({"id": q, "worst": float(-max(test[:, 0] + test[:, 1:4] @ fit))})
    e = {x["id"]: np.array(x["terms"][-1]) for x in evidence["events"]}
    weights = np.linalg.solve(np.stack([e[17][1:], e[23][1:]]).T, e[26][1:])
    identity = [*weights.tolist(), float(e[26][0] - weights @ [e[17][0], e[23][0]])]
    assert min(identity) > 0
    # Test each requested E29 first stop separately. Each LP can choose a different edit.
    long = load(trace_path("long", 0))
    assert stamp(long) == evidence["traces"]["long"]
    points = []
    for t in (1384, 1498, 1612, 1726):
        extra = np.stack([long["series"]["29"][j][: t + 1] for j in [0, 1, 5, 3, 4]]).T
        extra[:, 1:] -= extra[:, 0:1]
        extra[-1] *= -1
        fit, worst = maximize(np.vstack([mat, extra]), [1, 2, 3])
        points.append({"t": t, "worst": worst, "coef": fit.tolist()})
    return {
        "n": len(mat),
        "identity": identity,
        "models": models,
        "folds": folds,
        "points": points,
        "norm": float(np.linalg.norm(effect)),
        "baseNorm": float(np.linalg.norm(c)),
    }


def phase_probe(arms):
    """H12 engineering check on one dense state cache, using a local frequency."""
    with np.load(CACHE / "diamond66-h5.npz") as f:
        assert str(f["parent"]) == stamp(load(LIB / "dimension-plan.json"))
        h = f["h"]
    z = np.array(load(LIVE.with_name("dimension-probe.json"))["originalMargins"])
    period = peak(z[:686])
    # Look at the same pre-stop window as the peak scan. Orthonormalize for constant edit norm.
    states = h[686 - RULE["window"] : 686]
    wave = np.exp(-2j * np.pi * np.arange(len(states)) / period["lag"]) @ (states - states.mean(axis=0))
    plane = np.column_stack([wave.real, wave.imag])
    assert np.linalg.matrix_rank(plane) == 2
    axes, r = np.linalg.qr(plane)
    axes *= np.sign(np.diag(r))
    c = decode(arms[0][2]).ravel()
    norm = np.linalg.norm(decode(arms[3][2]).ravel() - c)
    angle = np.deg2rad(np.arange(360))
    deltas = norm * np.stack([np.cos(angle), np.sin(angle)], axis=1) @ axes.T
    assert np.allclose(np.linalg.norm(deltas, axis=1), norm)
    encoded = [encode((c + d).reshape(64, 32)) for d in deltas]
    changes = np.stack([decode(row).ravel() - c for row in encoded])
    m = z[:, None] + h @ changes.T
    stops = [int(np.argmax(x > 0)) if np.any(x > 0) else None for x in m.T]
    norms = np.linalg.norm(changes, axis=1)
    return {
        "period": period,
        "norm": float(norm),
        "q8Norm": [float(norms.min()), float(norms.max())],
        "uniqueRows": len(set(encoded)),
        "stops": stops,
    }


def stage():
    parent = load(PLAN)
    evidence = load(EVIDENCE)
    assert stamp(evidence) == parent["evidence"]
    plan = {
        "parent": stamp(parent),
        "rule": RULE,
        "arms": ["Original", "H1", "H2", "H10", "timer"],
        "development": [14, 23, 26, 29],
        "panels": [
            {k: l[k] for k in ("name", "ids", "prompts", "targets", "budget")}
            for l in parent["lanes"]
            if l["name"] in ("math", "python")
        ],
        "decision": "Compare H10 with timer and H1 on separate unseen panels. Report matched accuracy, gains, losses, wrong, format, reasoning tokens, total tokens and wall time including gate. A tie gives no support for the gate.",
        "H11": "Hold out whole questions. Require a state-only decoder to beat position and margin controls, followed by a strict forced-close utility test.",
        "H12": "Choose period and phase on training questions only. Compare Q8 edits of matched norm to shuffled and random planes.",
    }
    freeze(LOCK, plan)
    arms = variants()
    data = {
        "plan": stamp(plan),
        "replay": replay(),
        "geometry": geometry(arms, evidence),
        "phase": phase_probe(arms),
    }
    freeze(LIB / "ultima-cycles.json", data)
    return data


if __name__ == "__main__":
    data = stage()
    print(data["replay"]["totals"])
    print(data["geometry"]["points"])
    print(data["phase"]["period"], Counter(data["phase"]["stops"]).most_common(10))
