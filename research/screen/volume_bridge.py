"""Does the observed middle of a path improve a decision over its two endpoints? P118 replay only."""

import json
from itertools import combinations

import numpy as np

from .continuation_option import allocation, gap
from .convergence_contract import STATUSES, require
from .option_correspondence import projections
from .prefix_charts import performance
from .repair_direction import EPS, PACKETS, STUDY, load_pilot, softmax


def log_volume(z):
    """Log determinant in orthonormal coordinates on the zero-sum subspace."""
    z = np.asarray(z, dtype=float)
    require(z.shape == (4,) and np.isfinite(z).all(), "Expected four finite logits")
    z = z - z.max()
    return np.log(4) + z.sum() - 4 * np.logaddexp.reduce(z)


def bridge(window, weights):
    require(window.shape == (32, weights.shape[1]) and np.isfinite(window).all(), "Missing causal window")
    means = np.stack([window[i : i + 8].mean(axis=0, dtype=float) for i in (0, 12, 24)])
    a, m, b = means @ weights.T
    middle, end, chord = log_volume(m), log_volume(b), log_volume((a + b) / 2)
    log_overlap = np.logaddexp.reduce((a + b) / 2) - (np.logaddexp.reduce(a) + np.logaddexp.reduce(b)) / 2
    require(abs(chord - (log_volume(a) + end) / 2 + 4 * log_overlap) < 1e-10, "Endpoint identity")
    return middle - chord, -np.expm1(log_overlap), middle, end


def contrast(records, scores):
    """Only outcomes orient evaluation pairs. The larger score requests continuation."""
    require(all(len(s) == len(records) and np.isfinite(s).all() for s in scores.values()), "Missing score")
    require(
        all(
            r["original"]["status"] in STATUSES and r["branches"][128]["status"] in STATUSES for r in records
        ),
        "Missing outcome",
    )
    pairs, disputed = [], []
    disagreements = total = 0
    gain = [
        int(r["original"]["status"] == "correct") - int(r["branches"][128]["status"] == "correct")
        for r in records
    ]
    for i, j in combinations(range(len(records)), 2):
        q = records[i]["group"]
        if q != records[j]["group"]:
            continue
        total += 1
        x, y = (scores[k][i] - scores[k][j] for k in ("text", "letters"))
        conflict = bool(min(x, y) < -EPS and max(x, y) > EPS)
        disagreements += conflict
        if gain[i] != gain[j]:
            pairs.append((q, i, j) if gain[i] > gain[j] else (q, j, i))
            if conflict:
                disputed.append(pairs[-1])

    def report(rows):
        credit = {k: performance(rows, s) for k, s in scores.items()}
        deltas = {}
        for k in ("text", "letters"):
            diff = np.subtract(credit["bridge"][1], credit[k][1])
            deltas[k] = float((diff.sum() - diff.max()) / (len(diff) - 1)) if len(diff) > 1 else None
        return {
            "informative": len(rows),
            "groups": len({q for q, _, _ in rows}),
            "rank": {k: v[0] for k, v in credit.items()},
            "minMacroLeadDroppingOne": deltas,
        }

    return {
        "pairs": total,
        "disagreements": disagreements,
        "primary": report(disputed),
        "all": report(pairs),
        "vsReverse": {k: allocation(records, 128, -np.asarray(s)) for k, s in scores.items()},
    }


def allocation_check(records, decisions):
    """Compare two untied rules on the same pair. Repeated path uses stay in the denominator."""
    require(decisions.shape == (len(records), 2) and np.isfinite(decisions).all(), "Missing pair score")
    wins = [0, 0]
    changed = lost = 0
    for i, j in combinations(range(len(records)), 2):
        if records[i]["group"] != records[j]["group"]:
            continue
        delta = decisions[i] - decisions[j]
        require(np.min(abs(delta)) > EPS, "Post hoc comparison needs two unique decisions")
        # The lower distance takes the cloned exit. The other seed keeps its natural completion.
        stops = np.where(delta > 0, j, i)
        changed += int(stops[0] != stops[1])
        for k, stop in enumerate(stops):
            early, late = records[stop], records[i + j - stop]
            ok = early["branches"][128]["status"] == "correct"
            wins[k] += int(ok) + int(late["original"]["status"] == "correct")
            lost += k == 0 and not ok and early["original"]["status"] == "correct"
    return wins[0], wins[1], changed, lost


def audit_endpoints():
    """Post hoc check of the strongest control using square roots rather than log probabilities."""
    records, inputs, w, _, _ = load_pilot()
    endpoints = []
    for h in inputs:
        z = h[128].astype(float)
        p, q = (softmax(w @ block.mean(axis=0)) for block in (z[:8], z[-8:]))
        endpoints.append([np.square(np.sqrt(p) - np.sqrt(q)).sum() / 2, np.abs(p - q).sum() / 2])
    results = allocation_check(records, np.array(endpoints))
    print("Hellinger correct, TV correct, different allocations, Hellinger losses", *results)


def replay():
    import ud_research as study

    records, inputs, w, _, _ = load_pilot()
    tok = study.Tokenizer.from_file(str(study.metal.HOME / "tokenizer.json"))
    _, contents, _, digest, _ = projections(tok, study, w)
    windows = np.stack([h[128] for h in inputs]).astype(float)
    states = windows.mean(axis=1)
    text = np.stack([contents[r["group"]] @ s for r, s in zip(records, states, strict=True)])
    signals = np.array([bridge(window, w) for window in windows])
    scores = dict(zip(("bridge", "hellingerSquared", "middle", "end"), signals.T, strict=True))
    scores.update(text=-gap(text), letters=-gap(states @ w.T))
    return {
        "revision": "volume-bridge.v1",
        "development": True,
        "study": STUDY,
        "packets": PACKETS,
        "rows": digest,
        "clock": 128,
        "order": ["correct", "wrong", "invalid", "unfinished", "emitted"],
        **contrast(records, scores),
    }


if __name__ == "__main__":
    print(json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False))
