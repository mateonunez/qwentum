"""Causal P086, with equal-sized pairs from a fixed four-follower vocabulary."""

import hashlib
import json
from collections import Counter, defaultdict
from itertools import combinations

import numpy as np

from research.screen.ceilings import archive_tokens
from research.screen.sky import DENSE, GGUF, offsets, rows, unit


def regret(scores, pair, interior=True):
    """The upper envelope minus a fixed line is convex on each subinterval."""
    a, b = pair
    left, right = scores
    points = [left, right]
    d0 = left[a] - left[b]
    d1 = right[a] - right[b]
    if interior and d0 * d1 < 0:
        t = d0 / (d0 - d1)
        points.append((1 - t) * left + t * right)
    return max(float(max(z) - max(z[a], z[b])) for z in points)


def proposals(scores):
    pairs = list(combinations(range(len(scores[0])), 2))

    def select(interior):
        return min(pairs, key=lambda p: regret(scores, p, interior))

    return {
        "robust": select(True),
        "endpoints": select(False),
        "midpoint": tuple(sorted(np.argsort(-scores.mean(axis=0), kind="stable")[:2])),
        "recent": (0, 1),
    }


def opportunities(x, h, w):
    visits = defaultdict(list)
    for t, token in enumerate(x):
        past = visits[token]
        if len(past) >= 2:
            distinct = list(dict.fromkeys(x[j + 1] for j in reversed(past)))[:4]
            if len(distinct) >= 2:
                endpoints = h[np.array(past[-2:]) + 1]
                scores = endpoints @ w[distinct].T
                yield t, distinct, proposals(scores)
        past.append(t)


def evaluate(x, h, w):
    counts = Counter()
    for t, candidates, pairs in opportunities(x[:-1], h[:-1], w):
        target = x[t + 1]
        counts["eligible"] += 1
        counts["pool"] += int(target in candidates)
        hits = {
            k: int(target in (candidates[i], candidates[j]))
            for k, (i, j) in pairs.items()
        }
        counts.update(hits)
        if len(candidates) > 2:
            counts["informative"] += 1
            counts.update({"active" + k.title(): v for k, v in hits.items()})
        for key in ["midpoint", "endpoints", "recent"]:
            counts["diff" + key.title()] += int(pairs["robust"] != pairs[key])
            counts["win" + key.title()] += int(hits["robust"] > hits[key])
            counts["loss" + key.title()] += int(hits["robust"] < hits[key])
    return counts


def main():
    digest, seq = archive_tokens()
    ids = np.unique(seq)
    with GGUF.open("rb") as f:
        out, _ = offsets(f)
        w = rows(f, out, ids).astype(float)
    indexes = np.searchsorted(ids, seq)
    with np.load(DENSE, allow_pickle=False) as data:
        states = data["h"]
    results = []
    for x, hs in zip(indexes, states, strict=True):
        h = unit(hs[:512].astype(float))
        if not np.all(np.argmax(h @ w.T, axis=1) == x):
            raise ValueError("Unexpected state/token alignment")
        results.append(evaluate(x, h, w))
    total = Counter()
    for r in results:
        total.update(r)
    print(
        json.dumps(
            {
                "archive": digest,
                "rows": hashlib.sha256(w.astype("<f8").tobytes()).hexdigest(),
                "perTrace": results,
                "total": total,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
