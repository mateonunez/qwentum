"""First CLOSE onset for fixed mixtures of two decoded head rows, development only."""

import json
import sys
from pathlib import Path

import numpy as np

from research.screen.ceilings import archive_tokens

ROWS = {
    "H16.3": "b4404832798eb7723128c9fd125fdc653794b3ac5a1dd95fd052c2c63b1db046",
    "H37": "c0a37e3d1a23a5778e149865054a4e55feb0969385e7476f672e605fbaba3e81",
}


def partition(alive, line):
    """Split by positive margin. Isolated ties have measure zero."""
    lo, hi = alive
    a, b = line
    if b == a:
        return ((lo, lo), alive) if a > 0 else (alive, (lo, lo))
    cut = max(lo, min(hi, -a / (b - a)))
    left, right = (lo, cut), (cut, hi)
    return (left, right) if b > a else (right, left)


def measure(path):
    alive = (0.0, 1.0)
    hits = []
    methods = {k: np.zeros(3) for k in ("trend", "intercept", "persistence")}
    for i, current in enumerate(path):
        if i >= 2:
            last, previous = path[i - 1], path[i - 2]
            forecasts = {
                "trend": 2 * last - previous,
                "intercept": last + (last[0] - previous[0]),
                "persistence": last,
            }
        remaining, (a, b) = partition(alive, current)
        if b > a:
            hits.append({"step": i, "from": float(a), "to": float(b)})
        if i >= 2:
            for name, line in forecasts.items():
                _, (c, d) = partition(alive, line)
                overlap = max(0, min(b, d) - max(a, c))
                methods[name] += [overlap, d - c - overlap, b - a - overlap]
        alive = remaining
        if alive[0] == alive[1]:
            break

    def first(margin):
        steps = np.flatnonzero(margin > 0)
        return int(steps[0]) if len(steps) else None

    return {
        "firstCloseIntervals": hits,
        "steps": [first(path[:, 0]), first(path.mean(axis=1)), first(path[:, 1])],
        "survivors": float(alive[1] - alive[0]),
        **{name: values.tolist() for name, values in methods.items()},
    }


def main():
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "benchmark"))
    from efficiency import decode, digest
    from final_methods import static_edit
    from short_h16 import development, refinements
    from short_margins import quantize

    archive, _ = archive_tokens()
    h, g, c, base, mask, _, labels, checkpoints = development()
    a, da = quantize(c, next(refinements(h, g, mask, base))[1])
    b, _ = static_edit(h, g, c, base, mask, labels, checkpoints)
    if digest(a) != ROWS["H16.3"] or digest(b) != ROWS["H37"]:
        raise ValueError("Frozen endpoint reproduction failed")
    paths = np.stack([g + h @ da, g + h @ (decode(b).ravel() - c)], axis=-1)
    result = [measure(path) for path in paths]
    total = {}
    for name in ("trend", "intercept", "persistence"):
        tp, fp, fn = np.sum([row[name] for row in result], axis=0)
        total[name] = {"hit": tp, "falseAlarm": fp, "missed": fn, "error": fp + fn}
    print(
        json.dumps(
            {"archive": archive, "rows": ROWS, "perTrace": result, "total": total},
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
