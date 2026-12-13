"""Use past states to choose two of P086's last four followers. Development replay only."""

import json
from collections import Counter, defaultdict

import numpy as np

from research.screen.anticipation import sketch
from research.screen.ceilings import archive_tokens, pack
from research.screen.regret import opportunities
from research.screen.sky import DENSE, GGUF, SEED, offsets, rows, unit


def spectra(h):
    """Eight verified states ending at t. Pad with zeros at the start."""
    z = np.pad(sketch(h), ((7, 0), (0, 0)))
    windows = np.lib.stride_tricks.sliding_window_view(z, 8, axis=0)
    modes = np.fft.rfft(windows, axis=-1)
    f, g = modes[:, :, 1], modes[:, :, 2]
    cross = f**2 * g.conj()
    b = cross / (np.abs(cross) + 1e-6)
    return {
        "power": unit(np.abs(modes[:, :, 1:]).reshape(len(h), -1) ** 2),
        "phase": unit(np.column_stack([b.real, b.imag])),
    }


def suffix(x, t, j):
    n = 1
    while n <= j and x[t - n] == x[j - n]:
        n += 1
    return n


def policies(x, h, w):
    features = {"state": h, "compact": unit(sketch(h)), **spectra(h)}
    past = defaultdict(list)
    through = 0
    for t, candidates, pairs in opportunities(x, h, w):
        if len(candidates) <= 2:
            continue
        while through < t:
            past[x[through]].append(through)
            through += 1
        visits = np.asarray(past[x[t]])
        followers = x[visits + 1]
        groups = [followers == c for c in candidates]
        similarity = {k: z[visits] @ z[t] for k, z in features.items()}
        similarity["shift"] = np.roll(similarity["state"], 1)
        similarity["suffix"] = np.array([suffix(x, t, j) for j in visits])
        similarity["frequency"] = np.array([np.sum(followers == y) for y in followers])
        for name, scores in similarity.items():
            top = np.asarray([scores[group].max() for group in groups])
            pairs[name] = tuple(np.argsort(-top, kind="stable")[:2])
        yield t, {k: (candidates[i], candidates[j]) for k, (i, j) in pairs.items()}


def evaluate(x, h, w):
    counts = Counter()
    for t, choices in policies(x[:-1], h[:-1], w):
        hits = {name: int(x[t + 1] in pair) for name, pair in choices.items()}
        counts["decisions"] += 1
        counts.update(hits)
        for name in ("state", "compact", "suffix", "frequency", "shift"):
            counts[name + "Top1"] += int(x[t + 1] == choices[name][0])
        for name in ("frequency", "midpoint", "suffix", "shift"):
            counts["winVs" + name.title()] += int(hits["state"] > hits[name])
            counts["lossVs" + name.title()] += int(hits["state"] < hits[name])
    return dict(counts)


def donors(x, h):
    """Top one without limiting the candidate pool. Only already verified text can be copied."""
    past = defaultdict(list)
    compact = unit(sketch(h))
    for t, token in enumerate(x):
        js = np.asarray(past[token][::-1], dtype=int)
        if len(js):
            yield (
                t,
                {
                    "state": js[np.argmax(h[js] @ h[t])],
                    "compact": js[np.argmax(compact[js] @ compact[t])],
                    "suffix": max(js, key=lambda j: suffix(x, t, j)),
                    "recent": js[0],
                },
            )
        past[token].append(t)


def replay(x, h):
    match = {k: [0] * len(x) for k in ("state", "compact", "suffix", "recent")}
    starts = set()
    for t, choices in donors(x[:-1], h[:-1]):
        starts.add(t)
        for name, j in choices.items():
            end = min(4, t - j, len(x) - 1 - t)
            for d in range(1, end + 1):
                if x[t + d] != x[j + d]:
                    break
                match[name][t] += 1
    result = {"available": len(starts)}
    for name, hits in match.items():
        result[name + "Top1"] = sum(count > 0 for count in hits)
        result[name + "Oracle"] = pack(x, lambda i, hits=hits: hits[i] > 0)
        for horizon in (1, 4):
            t = offers = accepted = 0
            while t < len(x):
                k = min(horizon, hits[t])
                offers += int(t in starts)
                accepted += k
                t += k + 1
            result[f"{name}Offers{horizon}"] = offers
            result[f"{name}Accepted{horizon}"] = accepted
    return result


def main():
    digest, seq = archive_tokens()
    ids = np.unique(seq)
    with GGUF.open("rb") as f:
        w = rows(f, offsets(f)[0], ids).astype(float)
    with np.load(DENSE, allow_pickle=False) as data:
        states = data["h"]
    traces, serial = [], []
    for x, hs in zip(np.searchsorted(ids, seq), states, strict=True):
        h = unit(hs[:512].astype(float))
        traces.append(evaluate(x, h, w))
        serial.append(replay(x, h))

    def summarize(items):
        return {k: sum(q[k] for q in items) for k in items[0]}

    print(
        json.dumps(
            {
                "archive": digest,
                "seed": SEED,
                "perTrace": traces,
                "total": summarize(traces),
                "fullPrefix": serial,
                "fullTotal": summarize(serial),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
