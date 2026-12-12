"""Predeclared ranking for a held-out phase on measured High trajectories."""

import json

import numpy as np
from margin_plan import weights
from phases import digest


def timing(times, margins):
    # A single positive endpoint cannot confirm a stable suffix.
    start = max((i + 1 for i, v in enumerate(margins) if v <= 0), default=0)
    return times[start] if start < len(times) - 1 else None


def summary(curves, base):
    starts = [timing(t, m) for t, m in curves]
    baseline = [timing(t, m) for t, m in base]
    end = [bool(m[-1] > 0) for t, m in curves]
    previous = [bool(m[-1] > 0) for t, m in base]
    both = [(a, b) for a, b in zip(baseline, starts) if a is not None and b is not None]
    floors = [
        float(v)
        for (times, m), start in zip(curves, starts)
        if start is not None
        for t, v in zip(times, m)
        if t >= start
    ]
    return dict(
        starts=starts,
        end=end,
        regressions=sum(a and not b for a, b in zip(previous, end)),
        corrections=sum(b and not a for a, b in zip(previous, end)),
        lost=sum(a is not None and b is None for a, b in zip(baseline, starts)),
        new=sum(a is None and b is not None for a, b in zip(baseline, starts)),
        later=sum(b > a for a, b in both),
        earlier=sum(b < a for a, b in both),
        cost=sum(v for v in starts if v is not None),
        floor=min(floors, default=0.0),
    )


def ranking(s):
    # Lexicographic. When scores tie, prefer a larger weakest positive margin.
    return (
        s["regressions"],
        s["lost"],
        s["later"],
        -s["new"],
        -s["earlier"],
        -s["corrections"],
        s["cost"],
        -s["floor"],
    )


def forecast(d):
    arms = d["arms"][:4]
    angles = d["anchors"]
    assert [a["phi"] for a in arms] == [None, *angles] and all(a.get("finished") for a in arms)
    basis = lambda theta: np.stack([np.ones_like(theta), np.cos(theta), np.sin(theta)], axis=-1)
    X = basis(np.radians(angles))
    sweep = basis(np.radians(np.arange(360)))
    base = []
    fits = []
    all_curves = [[] for _ in range(360)]
    for j in range(len(d["items"])):
        rows = [arm["rows"][j] for arm in arms]
        # Use each complete endpoint once. Retain only shared interior token counts.
        times = [t for t in d["grid"] if t < min(r["end"] for r in rows)] + [d["grid"][-1]]
        traces = [[*r["points"][: len(times) - 1], r["points"][-1]] for r in rows]
        assert all([p["t"] for p in tr[:-1]] == times[:-1] for tr in traces)
        base.append((times, [p["margin"] for p in traces[0]]))
        gaps = np.array([[p["gaps"] for p in tr] for tr in traces[1:]])
        coeff = np.linalg.solve(X, gaps.reshape(3, -1)).reshape(3, len(times), 3)
        pred = np.einsum("pi,ijk->pjk", sweep, coeff)
        assert np.allclose(pred[angles], gaps, atol=1e-10, rtol=0)
        fits.append(dict(times=times, coeff=coeff.tolist()))
        for curves, values in zip(all_curves, pred.min(axis=-1)):
            curves.append((times, values))
    scores = [summary(c, base) for c in all_curves]
    eligible = [phi for phi in range(360) if phi not in angles]
    chosen = min(eligible, key=lambda phi: ranking(scores[phi]))
    return dict(
        source=digest(json.dumps(arms, sort_keys=True).encode()),
        fits=fits,
        selected=chosen,
        sha256=digest(weights("contrast", chosen)),
        base=summary(base, base),
        scores=scores,
    )
