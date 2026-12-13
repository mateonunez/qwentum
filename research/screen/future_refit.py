"""P103 sensitivity v2. Exclude one trace from all numerical fits with fixed schedules."""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

from research.screen.future_weights import HERE, ROOT, first
from research.screen.stop import ROWS


def estimate(h, g, c, baseline, targets, easy):
    """Only receives training traces. Reconstruct the frozen parent recipes at step 80."""
    from short_h16 import refinements
    from short_margins import SCALES, quantize
    from ultima_diagnostics import prefix_signs, solve_prefix

    mask = prefix_signs(baseline, h.shape[1])
    d0 = solve_prefix(h, g, mask, 1.0)
    base = next(refinements(h, g, mask, d0))[1]
    signs = prefix_signs(targets, h.shape[1])
    start = base / 2
    adjusted = g + 0.1 * ((signs < 0) & ~np.array(easy)[:, None])
    parent = start + solve_prefix(h, adjusted + h @ start, signs, 1.0)
    a, da = quantize(c, base)
    b, db = quantize(c, parent)
    middle = (da + db) / 2
    edit = middle + solve_prefix(h, g + h @ middle, signs, 1.0)
    r, d = quantize(c, edit)
    stable = all(
        first(g + h @ quantize(c, scale * parent)[1]) == targets for scale in SCALES
    )
    return (
        (a, b, r),
        (da, db, d),
        {
            "parentScaleCheck": stable,
            "parentWithinNorm": bool(np.linalg.norm(db) <= 0.419861223),
            "trainingMatches": first(g + h @ d) == targets,
        },
    )


def build():
    sys.path.insert(0, str(ROOT / "benchmark"))
    from efficiency import digest
    from short_h16 import TARGETS, development

    prior = HERE / "future-weights-v1.json"
    v1 = json.loads(prior.read_text())
    for path, sha in v1["sources"].items():
        if hashlib.sha256((ROOT / path).read_bytes()).hexdigest() != sha:
            raise ValueError(f"Unmatched development source {path}")
    h, g, c, *_ = development()
    targets = v1["P102"]["h37"]
    easy = [j + 1 in v1["P102"]["anchors"] for j in range(len(h))]
    result = []
    for i in [None, *range(len(h))]:
        keep = [j for j in range(len(h)) if j != i]
        rows, deltas, audit = estimate(
            h[keep],
            g[keep],
            c,
            [TARGETS[j] for j in keep],
            [targets[j] for j in keep],
            [easy[j] for j in keep],
        )
        hashes = [digest(row) for row in rows]
        if i is None:
            if hashes != [ROWS["H16.3"], ROWS["H37"], v1["P103"]["rowHash"]]:
                raise ValueError(
                    "Parent or child row mismatch in the six-trace reconstruction"
                )
            continue
        # Omitted features and reference are consulted only after every row is frozen.
        outcomes = [first(g[i : i + 1] + h[i : i + 1] @ d)[0] for d in deltas]
        result.append({"excluded": i + 1, "hashes": hashes, "steps": outcomes, **audit})
    return {
        "revision": "P103.sensitivity.v2",
        "parent": "P103.v1",
        "split": "development",
        "implementation": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "prior": hashlib.sha256(prior.read_bytes()).hexdigest(),
        "columns": ["H16.3", "H37", "P103"],
        "folds": result,
    }


if __name__ == "__main__":
    print(json.dumps(build(), separators=(",", ":"), allow_nan=False))
