"""H25.3 changes one H16 checkpoint at a time using only development labels."""

import argparse

import numpy as np
from efficiency import decode, digest, encode
from short_coupling import require
from short_h16 import TARGETS, development
from ultima_diagnostics import first_hit, prefix_signs, solve_prefix

HASHES = {
    "H25.3-E": "5b3411a2e7bf035a8af1ce98ad2fc22820170d7b262e9dad1065a3d9ec527ba6",
    "H25.3-L": "e069aa337888db03d1f0fe8bbb1b71e8dd8f51e2d3186fe11ff92f8de6884b15",
}
INFO = {
    "H25.3-E": {
        "title": ["Chiusura anticipata", "Earlier checkpoint"],
        "help": [
            "Sposta un solo obiettivo di H16 da 256 a 80 su Main 69. Conserva gli altri cinque obiettivi in calibrazione.",
            "Moves one H16 target from 256 to 80 on Main 69. Preserves the other five calibration targets.",
        ],
        "rule": "Main 69   ·   t = 256 → 80",
    },
    "H25.3-L": {
        "title": ["Chiusura posticipata", "Later checkpoint"],
        "help": [
            "Sposta un solo obiettivo di H16 da 128 a 192 su Diamond 66. Le due varianti usano domande di sviluppo diverse.",
            "Moves one H16 target from 128 to 192 on Diamond 66. The two variants use different development questions.",
        ],
        "rule": "Diamond 66   ·   t = 128 → 192",
    },
}


def alternatives(labels, fixed):
    for i, t in enumerate(TARGETS):
        if t is None:
            continue
        times = {
            r["t"]
            for r in labels
            if r["question"] == i and r["status"] == "correct" and r["t"] in fixed and r["t"] != t
        }
        for new in sorted(times):
            yield "H25.3-E" if new < t else "H25.3-L", i, new


def build():
    h, gaps, c, d0, _, baseline, labels, fixed = development()
    base = decode(encode((c + d0).reshape(-1, 32))).ravel() - c
    scores = gaps + h @ d0
    best, passed = {}, {name: 0 for name in HASHES}
    nominal = tested = 0
    scales = [0.95, 1.0, 1.05]
    for name, i, new in alternatives(labels, fixed):
        tested += 1
        targets = TARGETS.copy()
        targets[i] = new
        mask = prefix_signs(targets, h.shape[1])
        delta = d0 + solve_prefix(h, scores, mask, 1.0)
        margins, valid = [], []
        for factor in scales:
            encoded = encode((c + factor * delta).reshape(-1, 32))
            actual = decode(encoded).ravel() - c
            shifted = gaps + h @ actual
            minimum = float((shifted * mask)[mask != 0].min())
            margins.append(round(minimum, 6))
            valid.append(minimum > 0 and [first_hit(g) for g in shifted] == targets)
            if factor == 1.0:
                row = encoded
                key = (float(np.linalg.norm(actual - base)), i, new)
                norm = float(np.linalg.norm(actual))
        nominal += int(valid[1])
        if all(valid):
            passed[name] += 1
            if name not in best or key < best[name][0]:
                best[name] = (
                    key,
                    row,
                    {
                        "targets": targets,
                        "question": i,
                        "distance": round(key[0], 6),
                        "norm": round(norm, 6),
                        "constraints": int(np.count_nonzero(mask)),
                        "minMargins": margins,
                    },
                )
    require(tested == nominal == 11 and list(passed.values()) == [3, 5], "Candidate screen changed")
    rows = {name: best[name][1] for name in HASHES}
    require({k: digest(v) for k, v in rows.items()} == HASHES, "Unexpected H25.3 rows")
    return rows, {
        "baseline": baseline["row"],
        "epsilon": 1.0,
        "checkedScales": scales,
        "tested": tested,
        "nominal": nominal,
        "passed": passed,
        "development": {k: best[k][2] for k in HASHES},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", action="store_true")
    args = parser.parse_args()
    candidates, audit = build()
    print(audit, flush=True)
    if args.queue:
        from short_queue import register

        register("H16", candidates, INFO, audit, excluded=[30, 41], inspect=[30, 41, 54])
