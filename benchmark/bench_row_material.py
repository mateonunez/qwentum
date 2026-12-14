"""Reproduce the registered H31.4 CLOSE row from frozen development inputs, offline.

The schedule is fixed by the public audit. No labels, GPQA scores, model files
or research programs are needed. Only --stage can create a private cache row.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path

import numpy as np

from ultima_diagnostics import first_hit, prefix_signs, solve_prefix


ROOT = Path(__file__).resolve().parents[1]
PLAN_SHA = "15fd099eb0c74fdc4d2b1027ad85da5e59e3f043cd66d50f1eb41f7ac615698f"
ROW_SHA = "863104248ffb89f3c66b9df09bef414b1ebf8bf62185b32f50d510aaca3a72f3"
BLOCK = np.dtype([("scale", "<f2"), ("q", "i1", 32)])
SIZE = 64 * BLOCK.itemsize


def _stamp(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()


def _check_row(row, expected):
    if len(row) != SIZE or hashlib.sha256(row).hexdigest() != expected:
        raise ValueError("Frozen CLOSE row mismatch")


def _decode(row):
    blocks = np.frombuffer(row, dtype=BLOCK)
    return (blocks["scale"].astype(float)[:, None] * blocks["q"]).ravel()


def _encode(values):
    # Match efficiency.encode without importing its private generation stack.
    x = values.reshape(64, 32)
    scales = np.abs(x).max(axis=1) / 127
    if not (np.isfinite(scales) & (scales > 0)).all():
        raise ValueError("Invalid Q8 block scale")
    blocks = np.empty(64, dtype=BLOCK)
    blocks["scale"] = scales
    blocks["q"] = np.rint(x / scales[:, None]).clip(-127, 127).astype("i1")
    return blocks.tobytes()


def _fit(h, gaps, original, audit):
    targets = audit["targets"]
    mask = prefix_signs(targets, gaps.shape[1])
    if np.count_nonzero(mask) != audit["constraints"]:
        raise ValueError("Prefix count mismatch")
    c = _decode(original)
    delta = solve_prefix(h, gaps, mask, 1.0)
    row = _encode(c + delta)
    _check_row(row, audit["hash"])
    if round(float(np.linalg.norm(_decode(row) - c)), 9) != audit["norm"]:
        raise ValueError("H31.4 decoded norm mismatch")
    for scale, expected in zip(np.linspace(0.95, 1.05, 21), audit["minMargins"], strict=True):
        decoded = _decode(_encode(c + scale * delta)) - c
        scores = gaps + h @ decoded
        minimum = float((scores * mask)[mask != 0].min())
        if minimum <= 0 or round(minimum, 6) != expected or [first_hit(g) for g in scores] != targets:
            raise ValueError("H31.4 prefix certificate mismatch")
    return row


def reproduce(root=ROOT):
    lib, cache = root / "benchmark", root / ".bench-cache"
    spec = json.loads((lib / "gpqa-temporal-v2.json").read_bytes())
    plan = json.loads((lib / "unified-plan.json").read_bytes())
    frozen = json.loads((lib / "unified-weights.json").read_bytes())
    if (
        _stamp(spec) != PLAN_SHA
        or _stamp(plan) != spec["parent"]
        or _stamp(frozen["configs"]) != spec["weights"]
        or frozen["profile"] != spec["profile"]
    ):
        raise ValueError("Frozen development protocol mismatch")
    source = frozen["configs"][0]
    audit = spec["audit"]["H31.4"]
    config = next(item for item in spec["configs"] if item["name"] == "H31.4")
    if (
        source["name"] != "Original"
        or config["matrix"] != source["matrix"]
        or not config["row"] == audit["hash"] == ROW_SHA
    ):
        raise ValueError("Frozen H31.4 identity mismatch")
    src = cache / "transfer-nights-v1" / "rows" / "Original.q8"
    dense = cache / ("unified-" + _stamp([plan, frozen["profile"]])) / "dense.npz"
    if any(p.resolve() != p for p in (src, dense)) or src.stat().st_size != SIZE:
        raise ValueError("Unexpected development cache path or size")
    original = src.read_bytes()
    _check_row(original, source["row"])
    with np.load(dense, allow_pickle=False) as data:
        h, gaps = data["h"], data["gaps"]
    if h.shape != (6, 513, 2048) or gaps.shape != h.shape[:2] or not (
        np.isfinite(h).all() and np.isfinite(gaps).all()
    ):
        raise ValueError("Invalid development arrays")
    return _fit(h, gaps, original, audit)


def stage(cache, row):
    """Create one digest-named file. Never follow symlinks or replace an existing entry."""
    _check_row(row, ROW_SHA)
    folder = cache / "bench-registry-v1" / "rows"
    for path in (cache, folder.parent, folder):
        if path.resolve() != path:
            raise ValueError("Unsafe cache directory")
        path.mkdir(mode=0o700, exist_ok=True)
    target = folder / (ROW_SHA + ".q8")
    try:
        fd = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600)
    except FileExistsError:
        if target.is_symlink() or not target.is_file() or target.stat().st_size != SIZE:
            raise ValueError("Unsafe existing cache row") from None
    else:
        with os.fdopen(fd, "wb") as stream:
            stream.write(row)
    _check_row(target.read_bytes(), ROW_SHA)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", action="store_true", help="Create only the pinned local row if missing")
    args = parser.parse_args()
    encoded = reproduce()
    if args.stage:
        stage(ROOT / ".bench-cache", encoded)
    print("H31.4", "staged" if args.stage else "verified in memory", ROW_SHA)
