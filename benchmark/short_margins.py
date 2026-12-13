"""Fit H29 and H31 on six fixed development trajectories, optionally register them for Short."""

import argparse
from itertools import product

import numpy as np
from efficiency import decode, digest, encode
from short_coupling import require
from short_h16 import HASHES as REFINEMENTS
from short_h16 import TARGETS, development, refinements
from ultima_diagnostics import first_hit, prefix_signs, solve_prefix

HASHES = {
    "H29": "59158cf0263748f0278b92a664b3e3f29899743622f5c89331d20092a2ce2863",
    "H31": "a397c923678e1d4c81c42be4ad520500c5f5ab52038141d275a0574133a3e4b9",
}
INFO = {
    "H29": {
        "title": ["Margine robusto di chiusura", "Robust stop margin"],
        "help": [
            "Corregge il meno possibile H16.3 per proteggere il margine di chiusura se l’intensità varia del 5%. Dopo Q8 la verifica copre 21 livelli su sei traiettorie di sviluppo.",
            "Applies the smallest correction to H16.3 that protects the stop margin across a 5% change in strength. After Q8, the check covers 21 levels on six development traces.",
        ],
        "rule": "min ‖Δ − Δ₃‖₂   ·   s(g + αhΔ) ≥ 1   ·   α ∈ [0.95, 1.05]",
    },
    "H31": {
        "title": ["Chiusura a costo ridotto", "Cost-aware stopping"],
        "help": [
            "Cerca le chiusure corrette più brevi sui cinque casi risolvibili di sviluppo. Con il limite di norma di H16.3 si ripete H16, quindi usiamo quello più ampio di H29. Il margine è sottile al 95%.",
            "Finds the shortest known correct stops on five development cases. The H16.3 norm cap reproduces H16, so this test uses H29’s wider cap. The margin is thin at 95% strength.",
        ],
        "rule": "Σ t = 1,424 / 1,536   ·   ‖Δ‖₂ ≤ ‖Δ₂₉‖₂",
    },
}
SCALES = np.linspace(0.95, 1.05, 21)


def quantize(c, delta):
    row = encode((c + delta).reshape(-1, 32))
    return row, decode(row).ravel() - c


def robust_edit(h, gaps, mask, d3):
    # For negative required shifts the larger scale is binding. For positive ones it is the smaller.
    bound = 1.0 - mask * gaps
    effective = mask * (1.0 - np.maximum(bound / SCALES[0], bound / SCALES[-1]))
    delta = d3 + solve_prefix(h, effective + h @ d3, mask, 1.0)
    for factor in (SCALES[0], SCALES[-1]):
        signed = mask * (gaps + factor * (h @ delta))
        require(signed[mask != 0].min() >= 1.0 - 1e-8, "Raw endpoint violation")
    return delta


def certificate(h, gaps, c, delta, targets, scales):
    mask = prefix_signs(targets, gaps.shape[1])
    minima = []
    for scale in scales:
        _, actual = quantize(c, scale * delta)
        scores = gaps + h @ actual
        minimum = float((scores * mask)[mask != 0].min())
        require(minimum > 0 and [first_hit(g) for g in scores] == targets, "Lost Q8 first hit")
        minima.append(round(minimum, 6))
    row, decoded = quantize(c, delta)
    return row, {
        "targets": targets,
        "constraints": int(np.count_nonzero(mask)),
        "norm": round(float(np.linalg.norm(decoded)), 9),
        "scales": [round(float(s), 6) for s in scales],
        "minMargins": minima,
    }


def shortest_schedule(h, gaps, c, labels, fixed, cap, previous_cap, baseline):
    choices = [
        sorted(
            {r["t"] for r in labels if r["question"] == i and r["status"] == "correct" and r["t"] in fixed}
        )
        or [None]
        for i in range(len(h))
    ]
    tested = eligible = 0
    valid = []
    for targets in product(*choices):
        tested += 1
        mask = prefix_signs(targets, gaps.shape[1])
        delta = solve_prefix(h, gaps, mask, 1.0)
        row, actual = quantize(c, delta)
        norm = float(np.linalg.norm(actual))
        if norm > cap:
            continue
        for factor in (1.0, SCALES[0], SCALES[-1]):
            candidate = actual if factor == 1 else quantize(c, factor * delta)[1]
            shifted = gaps + h @ candidate
            if tuple(first_hit(s) for s in shifted) != targets or np.any((shifted * mask)[mask != 0] <= 0):
                break
            eligible += int(factor == 1)
        else:
            steps = sum(gaps.shape[1] if t is None else t for t in targets)
            valid.append((steps, norm, targets, delta, digest(row)))
    valid.sort(key=lambda trial: trial[:3])
    require((tested, eligible, len(valid)) == (72, 37, 21), "Changed development search")
    prior = next(v for v in valid if v[1] <= previous_cap)
    require(prior[4] == baseline["row"], "Check the narrower H16.3 budget")
    best = valid[0]
    return (
        best[3],
        list(best[2]),
        {
            "tested": tested,
            "withinCap": eligible,
            "endpointStable": len(valid),
            "tied": sum(v[0] == best[0] for v in valid),
            "cap": round(cap, 9),
            "previousCap": round(previous_cap, 9),
            "previousWinner": "H16",
            "stoppable": sum(t is not None for t in best[2]),
            "steps": sum(t for t in best[2] if t is not None),
            "baselineSteps": sum(t for t in TARGETS if t is not None),
        },
    )


def build():
    h, gaps, c, d0, mask, baseline, labels, fixed = development()
    name, d3 = next(refinements(h, gaps, mask, d0))
    control, previous = certificate(h, gaps, c, d3, TARGETS, SCALES)
    require(name == "H16.3" and digest(control) == REFINEMENTS[name], "H16.3 mismatch")
    d29 = robust_edit(h, gaps, mask, d3)
    robust, audit = certificate(h, gaps, c, d29, TARGETS, SCALES)
    cap, previous_cap = (float(np.linalg.norm(decode(row).ravel() - c)) for row in (robust, control))
    d31, targets, search = shortest_schedule(h, gaps, c, labels, fixed, cap, previous_cap, baseline)
    short, short_audit = certificate(h, gaps, c, d31, targets, SCALES)
    rows = {"H29": robust, "H31": short}
    for arm, encoded in rows.items():
        require(digest(encoded) == HASHES[arm], arm + " Q8 digest mismatch: " + digest(encoded))
    return rows, {
        "baseline": baseline["row"],
        "comparisons": {name: digest(control)},
        "extraExclusions": [[92]],
        "search": search,
        "controlMinMargin": min(previous["minMargins"]),
        "epsilon": 1.0,
        "development": {"H29": audit, "H31": short_audit},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", action="store_true")
    args = parser.parse_args()
    candidates, audit = build()
    print(audit["search"])
    for name, row in candidates.items():
        evidence = audit["development"][name]
        print(name, digest(row), evidence["targets"], evidence["norm"], min(evidence["minMargins"]))
    if args.queue:
        from short_queue import register

        register("H16", candidates, INFO, audit, excluded=[30, 41], inspect=[30, 41, 54, 92])
