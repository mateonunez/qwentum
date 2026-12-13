"""Development probe. Learn residual successor scores from other questions only."""

import itertools
import json
from collections import Counter, defaultdict

import numpy as np

from research.screen.ceilings import archive_tokens
from research.screen.sky import DENSE, SEED, unit


def sketch(h):
    """Fixed signed feature hashing into 64 coordinates."""
    rng = np.random.default_rng(SEED)
    perm = rng.permutation(h.shape[1])
    signs = rng.choice([-1.0, 1.0], size=h.shape[1])
    return ((unit(h)[:, perm] * signs).reshape(len(h), 64, -1)).sum(axis=2)


def simplex(scores):
    ordered = np.sort(scores, axis=1)[:, ::-1]
    theta = (ordered.cumsum(axis=1) - 1) / np.arange(1, scores.shape[1] + 1)
    i = (ordered > theta).sum(axis=1) - 1
    return np.maximum(scores - theta[np.arange(len(i)), i, None], 0)


def forecast(train, z, query, h):
    """Query contains only x0..x510 and aligned features. Targets are scored separately."""
    prev = train[:, :-1].ravel()
    following = train[:, 1:].ravel()
    vocab = np.unique(following)
    keys, inverse = np.unique(prev, return_inverse=True)
    index = {x: i for i, x in enumerate(keys)}
    counts = np.bincount(inverse)
    freq = np.zeros((len(keys) + 1, len(vocab) + 1))
    np.add.at(freq, (inverse, np.searchsorted(vocab, following)), 1)
    prior = (freq.sum(0) + 1) / (len(prev) + len(vocab) + 1)
    lookup = (freq + 4 * prior) / (freq.sum(axis=1, keepdims=True) + 4)
    seen = np.array([index.get(x, -1) for x in query])
    baseline = lookup[seen]
    features = z.reshape(len(prev), -1)
    center = np.zeros((len(keys) + 1, features.shape[1]))
    np.add.at(center, inverse, features)
    center[:-1] /= counts[:, None]
    x = features - center[inverse]
    test = h - center[seen]
    test[seen < 0] = 0
    gram = x.T @ x
    ridge = gram + np.eye(x.shape[1]) * np.trace(gram) / x.shape[1]

    def residual(a):
        sums = np.zeros((len(vocab) + 1, a.shape[1]))
        np.add.at(sums, np.searchsorted(vocab, following), a)
        # Within-token centering makes the contribution of the base probabilities zero.
        return test @ np.linalg.solve(ridge, sums.T)

    ctrl = x.copy()
    for q, row in enumerate(train[:, :-1]):
        for token in np.unique(row):
            idx = np.flatnonzero(row == token) + q * len(row)
            ctrl[idx] = np.roll(x[idx], 1, axis=0)
    d = residual(x)
    return vocab, {
        "identity": baseline,
        "state": simplex(baseline + d),
        "shift": simplex(baseline + residual(ctrl)),
        "reverse": simplex(baseline - d),
    }


def suffix(train, query):
    db = defaultdict(Counter)
    for row in train:
        for i in range(len(row) - 1):
            for size in range(1, min(4, i + 1) + 1):
                db[tuple(row[i - size + 1 : i + 1])][row[i + 1]] += 1
    default = Counter(train[:, 1:].ravel()).most_common(1)[0][0]
    out = []
    for i in range(len(query)):
        for size in range(min(4, i + 1), 0, -1):
            votes = db.get(tuple(query[i - size + 1 : i + 1]))
            if votes:
                out.append(votes.most_common(1)[0][0])
                break
        else:
            out.append(default)
    return np.array(out)


def novel_indices(train, query):
    seen = {(a, b) for row in train for a, b in itertools.pairwise(row)}
    known = set(train.ravel())
    first = []
    for i, (a, b) in enumerate(itertools.pairwise(query)):
        if a in known and b in known and (a, b) not in seen:
            first.append(i)
        seen.add((a, b))
    return np.asarray(first, dtype=int)


def matched_pairs(train, query, size):
    """Disjoint pairs within each suffix length, using labels for scoring only."""
    known = set(train.ravel())
    pending = {}
    pairs = []
    for i, token in enumerate(query[:-1]):
        if i + 1 < size or token not in known or query[i + 1] not in known:
            continue
        key = tuple(query[i + 1 - size : i + 1])
        if key not in pending:
            pending[key] = i
        elif query[pending[key] + 1] != query[i + 1]:
            pairs.append((pending.pop(key), i))
    return np.asarray(pairs, dtype=int).reshape(-1, 2)


def fold(train, z, query, h):
    vocab, methods = forecast(train, z, query[:-1], h)
    ids = {x: i for i, x in enumerate(vocab)}
    y = query[1:]
    targets = np.array([ids.get(v, len(vocab)) for v in y])
    first = novel_indices(train, query)
    first = first[targets[first] != len(vocab)]
    naive = suffix(train, query[:-1]) == y
    out = {
        "n": len(y),
        "unknown": int((targets == len(vocab)).sum()),
        "novel": len(first),
        "suffix": int(naive.sum()),
        "novelSuffix": int(naive[first].sum()),
    }
    matched = {}
    for size, name in [(1, ""), (2, "2"), (3, "3")]:
        pairs = matched_pairs(train, query, size)
        matched[name] = pairs[(targets[pairs] < len(vocab)).all(axis=1)].T
        out["pairs" + name] = len(matched[name][0])
    for key, p in methods.items():
        rank = p.argmax(axis=1)
        hits = (rank == targets) & (targets < len(vocab))
        brier = (p * p).sum(axis=1) + 1 - 2 * p[np.arange(len(targets)), targets]
        out[key] = {
            "top1": int(hits.sum()),
            "novelHits": int(hits[first].sum()),
            "brier": round(float(brier.mean()), 8),
        }
        for name, (left, right) in matched.items():
            a, b = targets[left], targets[right]
            delta = p[left, a] + p[right, b] - p[left, b] - p[right, a]
            out[key]["win" + name] = int((delta > 1e-10).sum())
            out[key]["loss" + name] = int((delta < -1e-10).sum())
    return out


def main():
    digest, seq = archive_tokens()
    with np.load(DENSE, allow_pickle=False) as data:
        states = data["h"]
    z = np.stack([sketch(a[:511]) for a in states])
    del states
    result = []
    for i in range(len(seq)):
        keep = np.arange(len(seq)) != i
        result.append(fold(seq[keep], z[keep], seq[i], z[i]))
    total = {
        k: sum(r[k] for r in result) for k, v in result[0].items() if isinstance(v, int)
    }
    for k in ("identity", "state", "shift", "reverse"):
        total[k] = {field: sum(r[k][field] for r in result) for field in result[0][k]}
        total[k]["brier"] = round(total[k]["brier"] / len(seq), 8)
    print(
        json.dumps(
            {"archive": digest, "seed": SEED, "perTrace": result, "total": total},
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
