"""Reconstruct local Q6_K edits offline. Only the original UD output head is read."""

import json
import subprocess
from pathlib import Path

import numpy as np

import bench_metal as metal
from transfer import ROOT, check, sha
from transfer_agent import OPEN, CLOSE

CACHE = ROOT / ".bench-cache/ud-study-v1"
HERE = Path(__file__).parent
PROFILE = json.loads((HERE / "bench-ud-v1.json").read_bytes())
STRIDE = 1680
OUTPUT = 11006560 + 16500715008


class Codec:
    def __init__(self, path):
        self.path = path
        check(path.is_file() and path.resolve() == path, "Missing native codec")

    def convert(self, op, data):
        return subprocess.run([self.path, op], input=data, capture_output=True, check=True).stdout

    def decode(self, row):
        check(len(row) == STRIDE, "Q6_K length")
        values = np.frombuffer(self.convert("unpack", row), dtype="<f4").astype(float)
        check(values.shape == (2048,) and np.all(np.isfinite(values)), "Q6_K decode")
        return values

    def encode(self, x):
        x = np.asarray(x, dtype="<f4")
        check(x.shape == (2048,) and np.all(np.isfinite(x)), "Q6_K input")
        row = self.convert("pack", x.tobytes())
        check(len(row) == STRIDE, "Q6_K pack")
        return row


def original_rows(home=metal.HOME):
    metal.identity(PROFILE)
    source = home / PROFILE["shards"][0]["file"]
    with source.open("rb") as f:
        f.seek(OUTPUT + OPEN * STRIDE)
        opening, closing = f.read(STRIDE), f.read(STRIDE)
    check(CLOSE == OPEN + 1 and sha(closing) == PROFILE["arms"]["Original"], "CLOSE drift")
    return closing, opening


def scale_only(original, ratio):
    # Q6_K stores a half-precision scale at the end of each 256-value block.
    blocks = np.frombuffer(original, dtype="u1").reshape(8, 210).copy()
    old = blocks[:, -2:].copy().view("<f2")
    blocks[:, -2:] = (old.astype(float) * ratio).astype("<f2").view("u1")
    return blocks.tobytes()


def native_rows(codec, original, opening):
    c = codec.decode(original)
    o = codec.decode(opening)
    norm = np.linalg.norm
    h1 = codec.encode(1.5 * c - 0.5 * o)
    a = codec.decode(h1)
    h2 = scale_only(original, norm(a) / norm(c))
    b = codec.decode(h2)
    check(abs(norm(b) / norm(a) - 1) < 0.001, "H2 norm drift")
    h3 = codec.encode(0.5 * (a + b))
    return {"Original": original, "H1": h1, "H2": h2, "H3": h3}


def describe(codec, rows):
    c = codec.decode(rows["Original"])
    audit = {}
    for name, row in rows.items():
        w = codec.decode(row)
        norm = np.linalg.norm
        audit[name] = dict(row=sha(row), delta=float(norm(w-c)), norm=float(norm(w)),
                           cosine=float(w @ c / (norm(w) * norm(c))))
    check(len({r["row"] for r in audit.values()}) == len(audit), "Duplicate Q6_K row")
    return audit
