"""Optimistic bounds for one extra token per round. No inference or fitted predictor."""

import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np


def pack(sequence, eligible):
    """Best count of disjoint (verified token, proposed successor) pairs."""
    best = [0] * (len(sequence) + 1)
    for t in range(len(sequence)):
        best[t + 1] = max(best[t + 1], best[t])
        if t + 1 < len(sequence) and eligible(t):
            best[t + 2] = max(best[t + 2], best[t] + 1)
    return best[-1]


def bounds(sequences):
    counts = defaultdict(Counter)
    copies, recent, repeat = [], [], []
    for x in sequences:
        seen, eligible = set(), []
        for t, y in enumerate(x[1:]):
            pair = (x[t], y)
            eligible.append(pair in seen)
            seen.add(pair)
            counts[x[t]][y] += 1
        copies.append(pack(x, eligible.__getitem__))
        recent.append(pack(x, lambda t, x=x: x[t + 1] in x[max(0, t - 15) : t + 1]))
        repeat.append(pack(x, lambda t, x=x: t >= 3 and x[t + 1] == x[t - 3]))
    return {
        "tokens": sum(map(len, sequences)),
        "traces": len(sequences),
        "copy": copies,
        "recent": recent,
        "repeat": repeat,
        "table": sum(max(followers.values()) for followers in counts.values()),
    }


def archive_tokens():
    root = Path(__file__).resolve().parents[2]
    archive = (
        root
        / ".bench-cache/unified-c118a61078edc636b3ddadbed653fc375c470c7dcbe0630e9dc0708c0c7564a9/dense.npz"
    )
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    if digest != "056a095d221969669d4ccd26eb699a41762b65b4ba1bd183166c351f72b8eb3d":
        raise ValueError("Unexpected development archive")
    with np.load(archive, allow_pickle=False) as data:
        tokens = data["seq"]
    if tokens.shape != (6, 513):
        raise ValueError("Unexpected trace lengths")
    return digest, tokens[:, :512]


if __name__ == "__main__":
    digest, tokens = archive_tokens()
    print(json.dumps({"sha256": digest, **bounds(tokens.tolist())}, indent=2))
