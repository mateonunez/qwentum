"""Two development-only weight experiments. Never load a runner or write a model."""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

from research.screen.anticipation import sketch
from research.screen.blocks import HORIZON, PRICE, evaluate, score, simulate
from research.screen.ceilings import archive_tokens
from research.screen.sky import SEED, unit
from research.screen.stop import ROWS, measure

HERE = Path(__file__).parent
ROOT = HERE.parents[1]


def quantized(vector):
    """Block Q8 with float16 scales, including a zero-block convention."""
    blocks = vector.reshape(-1, 32)
    scale = np.abs(blocks).max(axis=1, keepdims=True) / 127
    ratio = np.divide(blocks, scale, out=np.zeros_like(blocks), where=scale > 0)
    return (np.rint(ratio).clip(-127, 127) * scale.astype("f2").astype(float)).ravel()


def gate_data(tokens, states):
    # Text selects the donor. Only training targets and the evaluator may see accepted lengths.
    h = unit(states[: len(tokens)].astype(float))
    table = score(tokens, h)["suffix"]
    t = np.array([a for a, *_ in table])
    group = np.array([min(4, int(n)) - 1 for _, n, _, _ in table])
    return table, sketch(h)[t], group, np.array([k for *_, k in table], dtype=float)


def fit(folds, shift=False):
    x = np.concatenate([r[1] for r in folds])
    group = np.concatenate([r[2] for r in folds])
    labels = []
    for _, _, ids, target in folds:
        y = target.copy()
        if shift:
            for bucket in np.unique(ids):
                y[ids == bucket] = np.roll(y[ids == bucket], 1)
        labels.extend(y)
    y = np.array(labels)
    centers = np.zeros((4, x.shape[1]))
    means = np.full(4, y.mean())
    for b in np.unique(group):
        centers[b] = x[group == b].mean(axis=0)
        means[b] = y[group == b].mean()
    a = x - centers[group]
    gram = a.T @ a
    penalty = np.trace(gram) / len(gram)
    if penalty <= 0:
        raise ValueError("No state variation within suffix groups")
    w = quantized(
        np.linalg.solve(gram + np.eye(len(gram)) * penalty, a.T @ (y - means[group]))
    )
    return means, w, means - centers @ w


def replay(folds, tokens):
    reference = evaluate([r[0] for r in folds], tokens)
    controls = {"suffix": reference["perTrace"], "text": [], "shift": [], "row": []}
    for i, (table, x, group, _) in enumerate(folds):
        training = folds[:i] + folds[i + 1 :]
        means, w, offsets = fit(training)
        _, shuffled, bias = fit(training, shift=True)
        for key, values in {
            "text": means[group],
            "row": x @ w + offsets[group],
            "shift": x @ shuffled + bias[group],
        }.items():
            attempts = [
                (t, float(v), length, hits)
                for (t, _, length, hits), v in zip(table, values, strict=True)
            ]
            controls[key].append(simulate(attempts, np.nextafter(PRICE, np.inf)))
    result = {}
    for name, records in controls.items():
        total = {
            k: sum(r[k] for r in records) for k in ("attempts", "proposed", "accepted")
        }
        result[name] = {"perTrace": records, "total": total}
    return {"tokens": tokens, "window": HORIZON, "price": PRICE, "policies": result}


def first(gaps):
    hit = gaps > 0
    return [int(np.argmax(q)) if np.any(q) else None for q in hit]


def correction(anchors, gaps):
    """Smallest Euclidean correction giving both anchors unit positive margin."""
    return anchors.T @ np.linalg.solve(anchors @ anchors.T, 1.0 - gaps)


def stop_planes(h, g, c, da, db, stable, step, quantize):
    paths = np.stack([g + h @ da, g + h @ db], axis=-1)
    outcomes = []
    for path in paths:
        data = measure(path)
        # A first hit occurs before a later step can matter. Store only the interval boundaries.
        outcomes.append(
            {"intervals": data["firstCloseIntervals"], "open": data["survivors"]}
        )
    for tick in range(101):
        weight = tick / 100
        delta = (1 - weight) * da + weight * db
        _, decoded = quantize(c, delta)
        exact = first((1 - weight) * paths[:, :, 0] + weight * paths[:, :, 1])
        packed = first(g + h @ decoded)
        for case, a, b in zip(outcomes, exact, packed, strict=True):
            case.setdefault("linear", []).append(a)
            case.setdefault("q8", []).append(b)
    midpoint = (da + db) / 2
    anchors = h[stable, step]
    delta = correction(anchors, g[stable, step] + anchors @ midpoint)
    row, decoded = quantize(c, midpoint + delta)
    return {
        "traces": outcomes,
        "anchorStep": step,
        "anchors": [i + 1 for i in stable],
        "adjustmentNorm": float(np.linalg.norm(delta)),
        "rowHash": hashlib.sha256(row).hexdigest(),
        "repaired": first(g + h @ decoded),
        "h37": first(g + h @ db),
    }


def protect(h, g, c, midpoint, targets):
    """Stress test the constraints by removing each trace from the correction only."""
    from short_margins import quantize
    from ultima_diagnostics import prefix_signs, solve_prefix

    signs = prefix_signs(targets, h.shape[1])
    start = g + h @ midpoint

    def adjust(mask):
        return solve_prefix(h, start, mask, 1.0)

    delta = adjust(signs)
    row, decoded = quantize(c, midpoint + delta)
    removed = []
    for i in range(len(h)):
        mask = signs.copy()
        mask[i] = 0
        _, perturbed = quantize(c, midpoint + adjust(mask))
        removed.append(first(g[i : i + 1] + h[i : i + 1] @ perturbed)[0])
    grid = []
    for percent in range(95, 106):
        _, test = quantize(c, (midpoint + delta) * percent / 100)
        grid.append(first(g + h @ test))
    return {
        "adjustmentNorm": float(np.linalg.norm(delta)),
        "rowHash": hashlib.sha256(row).hexdigest(),
        "constraints": int(np.count_nonzero(signs)),
        "protected": first(g + h @ decoded),
        "removed": removed,
        "scalePercent": list(range(95, 106)),
        "stress": grid,
    }


def build():
    sys.path.insert(0, str(ROOT / "benchmark"))
    from efficiency import decode, digest
    from final_methods import static_edit
    from short_h16 import development, refinements
    from short_margins import quantize

    archive, seq = archive_tokens()
    h, g, c, base, mask, _, labels, times = development()
    a, da = quantize(c, next(refinements(h, g, mask, base))[1])
    b, audit = static_edit(h, g, c, base, mask, labels, times)
    if (
        digest(a) != ROWS["H16.3"]
        or digest(b) != ROWS["H37"]
        or audit["stable"] != [1, 2]
    ):
        raise ValueError("Endpoint identity or anchor mismatch")
    folds = [gate_data(x, states) for x, states in zip(seq, h, strict=True)]
    deps = [
        HERE / name
        for name in (
            "future_weights.py",
            "anticipation.py",
            "blocks.py",
            "transport.py",
            "stop.py",
            "sky.py",
            "ceilings.py",
            "challengers.py",
        )
    ]
    deps += [
        ROOT / "benchmark" / name
        for name in (
            "efficiency.py",
            "short_h16.py",
            "short_margins.py",
            "final_methods.py",
            "ultima_diagnostics.py",
        )
    ]
    db = decode(b).ravel() - c
    mix = stop_planes(h, g, c, da, db, audit["stable"], 80, quantize)
    return {
        "version": 1,
        "split": "development",
        "archive": archive,
        "seed": SEED,
        "endpoints": ROWS,
        "sources": {
            str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in deps
        },
        "P101": replay(folds, seq.size),
        "P102": mix,
        "P103": protect(h, g, c, (da + db) / 2, mix["h37"]),
    }


if __name__ == "__main__":
    print(json.dumps(build(), allow_nan=False, separators=(",", ":")))
