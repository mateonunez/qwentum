"""Protect H31's fixed schedule against scale changes on the six development prefixes."""

import argparse

import numpy as np
from efficiency import digest
from short_coupling import LIB, read, require, stamp
from short_h16 import HASHES as REFINEMENTS
from short_h16 import development, refinements
from short_margins import (
    HASHES,
    SCALES,
    certificate,
    quantize,
    robust_edit,
    shortest_schedule,
)
from ultima_diagnostics import prefix_signs, solve_prefix

ROW_HASH = "146694e41d5329d5d1c311cd9e87d600d63b32eafdc5cff77a72d03199a25e1c"
LEVELS = (0.55, 0.275, 0.1375, 0.06875)
INFO = {
    "H31.1": {
        "title": ["Chiusura breve protetta", "Protected short schedule"],
        "help": [
            "Mantiene le chiusure previste di H31 sui sei casi di sviluppo. Variando l’intensità su 21 livelli dopo Q8, il margine minimo passa da 0,008 a 0,531. L’effetto sulla correttezza resta da misurare.",
            "Keeps H31’s target stops on six development traces. Across 21 Q8 strengths the minimum margin rises from 0.008 to 0.531. The effect on accuracy remains unverified.",
        ],
        "rule": "Σ t = 1,424   ·   ρ = 0.55   ·   ‖Δ‖₂ ≤ ‖Δ₂₉‖₂",
    }
}


def protect(h, gaps, mask, d31, rho):
    bound = rho - mask * gaps
    need = np.maximum(np.maximum(bound / SCALES[0], bound / SCALES[-1]), 1.0 - mask * gaps)
    offset = mask * (1.0 - need) + h @ d31
    delta = d31 + solve_prefix(h, offset, mask, 1.0)
    effect = h @ delta
    for scale, floor in ((SCALES[0], rho), (1.0, 1.0), (SCALES[-1], rho)):
        signed = mask * (gaps + scale * effect)
        require(signed[mask != 0].min() >= floor - 1e-8, "Missing raw constraint")
    return delta


def select(h, gaps, c, targets, d31, cap):
    mask = prefix_signs(targets, gaps.shape[1])
    for rho in LEVELS:
        try:
            candidate = protect(h, gaps, mask, d31, rho)
            if np.linalg.norm(quantize(c, candidate)[1]) > cap:
                continue
            row, audit = certificate(h, gaps, c, candidate, targets, SCALES)
        except ValueError:
            continue
        return row, {**audit, "rho": rho}
    raise ValueError("No protected candidate passed both the norm cap and Q8 grid")


def build():
    v5 = read(LIB / "short-roster.json")[2]
    require(v5["id"] == stamp(v5["spec"]) and v5["spec"]["version"] == 5, "Invalid v5")
    require({r["name"]: r["row"] for r in v5["spec"]["configs"]} == HASHES, "Unexpected v5 rows")
    prior = v5["spec"]["audit"]
    h, gaps, c, d0, mask, baseline, labels, fixed = development()
    name, d3 = next(refinements(h, gaps, mask, d0))
    control, decoded = quantize(c, d3)
    require(name == "H16.3" and digest(control) == REFINEMENTS[name], "H16.3 mismatch")
    robust, edit = quantize(c, robust_edit(h, gaps, mask, d3))
    require(digest(robust) == HASHES["H29"], "H29 mismatch")
    cap = float(np.linalg.norm(edit))
    d31, targets, search = shortest_schedule(
        h, gaps, c, labels, fixed, cap, np.linalg.norm(decoded), baseline
    )
    short, evidence = certificate(h, gaps, c, d31, targets, SCALES)
    require(digest(short) == HASHES["H31"] and search == prior["search"], "H31 mismatch")
    require(evidence == prior["development"]["H31"], "H31 grid mismatch")
    row, audit = select(h, gaps, c, targets, d31, cap)
    require(digest(row) == ROW_HASH and audit["rho"] == LEVELS[0], "H31.1 mismatch")
    return {"H31.1": row}, {
        "baseline": baseline["row"],
        "direct": "H31",
        "comparisons": {"H31": digest(short), name: digest(control)},
        "extraExclusions": [[92]],
        "cap": search["cap"],
        "steps": search["steps"],
        "rhoOrder": list(LEVELS),
        "controlMinMargin": min(evidence["minMargins"]),
        "development": {"H31.1": audit},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", action="store_true")
    args = parser.parse_args()
    candidates, audit = build()
    print(ROW_HASH, audit["development"]["H31.1"])
    if args.queue:
        from short_queue import register

        register("H16", candidates, INFO, audit, excluded=[30, 41], inspect=[30, 41, 54, 92])
