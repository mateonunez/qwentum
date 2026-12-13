"""Upper bounds for five proposed readouts. All future IDs are evaluation-only challengers."""

import hashlib
import itertools
import json
import struct
from pathlib import Path

import numpy as np

from research.screen.ceilings import archive_tokens, pack

OFFSET = 11026432
GGUF = (
    Path.home()
    / ".local/share/strata/Strata-data/models/qwen4-35b-a3b/metal/compact/Compact.gguf"
)


def unit(x):
    n = np.linalg.norm(x, axis=1, keepdims=True)
    if not (np.isfinite(n) & (n > 0)).all():
        raise ValueError("Invalid weight row")
    return x / n


def load_rows(ids):
    with GGUF.open("rb") as f:
        header = f.read(OFFSET)
        digest = hashlib.sha256()

        def tensor(name, width, height, code, indices):
            key = struct.pack("<Q", len(name)) + name.encode()
            if header.count(key) != 1:
                raise ValueError(name)
            *shape, offset = struct.unpack_from(
                "<IQQIQ", header, header.index(key) + len(key)
            )
            if shape != [2, width, height, code]:
                raise ValueError((name, shape))
            length = 2 * width if code == 30 else 34 * (width // 32)
            rows = np.empty((len(indices), width))
            for i, index in enumerate(indices):
                f.seek(OFFSET + offset + length * int(index))
                buf = f.read(length)
                digest.update(buf)
                if code == 30:
                    rows[i] = (np.frombuffer(buf, "<u2").astype("<u4") << 16).view(
                        "<f4"
                    )
                else:
                    blocks = np.frombuffer(buf, dtype=[("s", "<f2"), ("v", "i1", 32)])
                    rows[i] = (blocks["s"].astype(float)[:, None] * blocks["v"]).ravel()
            return rows

        e = tensor("token_embd.weight", 2048, 248320, 30, ids)
        w = tensor("output.weight", 2048, 248320, 8, ids)
        g = tensor("blk.39.ffn_gate_shexp.weight", 2048, 512, 8, range(512))
        d = tensor("blk.39.ffn_down_shexp.weight", 512, 2048, 8, range(2048))
    return e, w, g, d, digest.hexdigest()


def contenders(scores, k=1):
    # Keep ties and a numerical cushion in favor of the candidate.
    cutoff = np.partition(scores, -k, axis=1)[:, -k, None]
    return scores >= cutoff - 1e-8


def audit():
    digest, tokens = archive_tokens()
    ids = np.union1d(tokens, np.arange(4))
    if ids[0] < 0 or ids[-1] >= 248320:
        raise ValueError("Invalid vocabulary index")
    seq = np.searchsorted(ids, tokens)
    e, w, g, d, stamp = load_rows(ids)
    out = {"sha256": digest, "weights": stamp, "rows": len(ids), "bounds": {}}

    def tally(label, eligible):
        hits = eligible[seq[:, :-1], seq[:, 1:]]
        out["bounds"][label] = {
            "possible": int(hits.sum()),
            "pairs": [pack(x, h.__getitem__) for x, h in zip(seq, hits, strict=True)],
        }

    # Multiply in float64. Permit an oracle to choose any branch at each position.
    normalized = unit(e)
    base = normalized @ w.T
    tally("P087", contenders(e @ w.T, 4))
    blocks = e.reshape(len(ids), 64, 32)
    norms = np.linalg.norm(blocks, axis=2)
    best = norms.argmax(axis=1)
    axis = np.zeros_like(blocks)
    axis[np.arange(len(ids)), best] = blocks[np.arange(len(ids)), best]
    delta = (unit(axis.reshape(e.shape)) @ w.T) / 2
    possible = contenders(base + delta) | contenders(base - delta)
    possible[(norms >= norms.max(axis=1, keepdims=True) - 1e-8).sum(axis=1) > 1] = True
    tally("P092", possible)
    distance = np.abs(normalized @ unit(g).T)
    channels = distance.argmin(axis=1)
    delta = (unit(d.T[channels]) @ w.T) / 4
    possible = contenders(base + delta) | contenders(base - delta)
    possible[
        (distance <= distance.min(axis=1, keepdims=True) + 1e-8).sum(axis=1) > 1
    ] = True
    tally("P093", possible)
    possible = np.zeros_like(base, dtype=bool)
    for start in range(0, 2048, 128):
        cols = slice(start, start + 128)
        possible |= contenders(e[:, cols] @ w[:, cols].T)
    tally("P094", possible)
    possible.fill(False)
    axes = unit(e[:4] - w[:4]) @ w.T
    for signs in itertools.product([-1, 1], repeat=4):
        possible |= contenders(base + np.array(signs) @ axes / 8)
    tally("P095", possible)
    return out


if __name__ == "__main__":
    print(json.dumps(audit(), indent=2))
