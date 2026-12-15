"""Causal four-token associative readouts on recorded Unsloth development prefixes.

Each completed block y owns a one-hot row. At t, add e_y b_s^T with s=t-4,
y=x[s+1:t+1], b_s=sign(h_s) in {-1,+1}. Query with b_t after committing x_t.
The global matrix is prompt-local. The suffix versions mask the writes at read
time to occurrences tied for the longest same-token suffix. No future states,
model calls, answer grades or prompt-to-prompt transfer enter a prediction.
"""

import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

SOURCE = "3058f3cd830bac1c5367508f22ca4f7b13d6c57d37fcbdcb6bfb8ae7430784e4"
WIDTH = 4
START = 8
POLICIES = (
    "latest", "frequency", "binary", "suffixSum", "suffixMean", "globalSum", "globalMean",
    "globalBinary", "fallbackMean", "positionSum", "positionFrequency",
)


def _suffix(x, s, t):
    length = 1  # x[s] == x[t] already
    while length <= s and x[s - length] == x[t - length]:
        length += 1
    return length


def _read(blocks, scores):
    """Exact Mq = V(Kq), with integer signed dot products and sparse one-hot V.

    The value of each activated row is the sum of all its donor scores.
    Normalization divides each row by its write count. Resolve all ties by
    the latest occurrence of a block. Only previously written rows compete.
    """
    total, count, last = defaultdict(int), defaultdict(int), {}
    for i, (block, score) in enumerate(zip(blocks, scores, strict=True)):
        total[block] += score
        count[block] += 1
        last[block] = i
    summed = max(total, key=lambda y: (total[y], last[y]))
    mean = max(total, key=lambda y: (total[y] / count[y], last[y]))
    frequent = max(total, key=lambda y: (count[y], last[y]))
    return summed, mean, frequent


class BlockMemory:
    """Incremental, factorized storage. Token histories and keys reset per prompt."""

    def __init__(self, dimensions):
        self.dimensions = dimensions
        self.x, self.keys, self.blocks = [], [], []
        self.donors = defaultdict(list)

    def commit(self, token, hidden):
        if hidden.shape != (self.dimensions,) or not np.isfinite(hidden).all():
            raise ValueError("Invalid key")
        t = len(self.x)
        self.x.append(int(token))
        self.keys.append(int.from_bytes(np.packbits(hidden >= 0), "little"))
        if t >= WIDTH:
            s = t - WIDTH
            self.blocks.append(tuple(self.x[s + 1 : t + 1]))
            self.donors[self.x[s]].append(s)

    def predict(self):
        if not self.blocks:
            return {}, set()
        t = len(self.x) - 1
        q = self.keys[t]
        scores = [self.dimensions - 2 * (q ^ self.keys[s]).bit_count() for s in range(len(self.blocks))]
        global_sum, global_mean, _ = _read(self.blocks, scores)
        nearest = max(range(len(scores)), key=lambda s: (scores[s], s))
        offers = {"globalSum": global_sum, "globalMean": global_mean, "globalBinary": self.blocks[nearest]}
        candidates = self.donors.get(self.x[t])
        if not candidates:
            offers["fallbackMean"] = global_mean
            return offers, set()
        lengths = {s: _suffix(self.x, s, t) for s in candidates}
        longest = max(lengths.values())
        tied = [s for s in candidates if lengths[s] == longest]
        blocks = [self.blocks[s] for s in tied]
        selected = [scores[s] for s in tied]
        summed, mean, frequency = _read(blocks, selected)
        best = max(tied, key=lambda s: (scores[s], s))
        # Exploratory: allow a new block by decoding each offset independently.
        positions = [_read(column, selected) for column in zip(*blocks, strict=True)]
        offers.update(latest=blocks[-1], frequency=frequency, binary=self.blocks[best],
                      suffixSum=summed, suffixMean=mean, fallbackMean=self.blocks[best],
                      positionSum=tuple(col[0] for col in positions),
                      positionFrequency=tuple(col[2] for col in positions))
        return offers, set(blocks)


def _matched(candidate, target):
    if candidate is None:
        return 0
    return next((i for i in range(WIDTH) if candidate[i] != target[i]), WIDTH)


def _trace(h, seq):
    bank = BlockMemory(h.shape[1])
    next_round = dict.fromkeys(POLICIES, START)
    stats = {
        p: dict(offers=0, full=0, ambiguousFull=0, prefix=0, rounds=0, attempts=0, novelOffers=0,
                gainsVsBinary=0, lossesVsBinary=0, novelFull=0, outsideSuffixFull=0)
        for p in POLICIES
    }
    counts = dict(anchors=0, eligible=0, ambiguous=0, novel=0, outsideSuffix=0, positionalNovelReach=0)
    seen = set()
    for t in range(len(seq) - WIDTH):
        bank.commit(seq[t], h[t])
        if t >= WIDTH - 1:
            seen.add(tuple(bank.x[-WIDTH:]))  # includes the block starting at zero
        if t < START:
            continue
        offers, slate = bank.predict()
        target = tuple(seq[t + 1 : t + WIDTH + 1])
        novel, outside = target not in seen, target not in slate
        counts["anchors"] += 1
        counts["eligible"] += int(bool(slate))
        counts["ambiguous"] += int(len(slate) > 1)
        counts["novel"] += int(novel)
        counts["outsideSuffix"] += int(outside)
        if novel and all(any(y[j] == token for y in slate) for j, token in enumerate(target)):
            counts["positionalNovelReach"] += 1
        base = _matched(offers.get("binary"), target) == WIDTH
        for policy, row in stats.items():
            emitted = policy in offers
            length = _matched(offers.get(policy), target)
            full = length == WIDTH
            row["offers"] += int(emitted)
            row["novelOffers"] += int(emitted and offers[policy] not in seen)
            row["full"] += int(full)
            row["prefix"] += length
            row["ambiguousFull"] += int(full and len(slate) > 1)
            row["novelFull"] += int(full and novel)
            row["outsideSuffixFull"] += int(full and outside)
            row["gainsVsBinary"] += int(full and not base)
            row["lossesVsBinary"] += int(base and not full)
            if t == next_round[policy]:
                row["rounds"] += 1
                row["attempts"] += int(emitted)
                next_round[policy] += 1 + length
    return counts, stats


def evaluate(h, seq, sample):
    """Return only aggregates. Exclude the first forced token and everything after it."""
    if (seq.ndim != 2 or not len(seq) or h.ndim != 3 or h.shape[:2] != seq.shape
            or not h.shape[2] or sample.shape != seq.shape):
        raise ValueError("Misaligned input")
    counts, stats = [], []
    for states, tokens, draws in zip(h, seq, sample, strict=True):
        forced = np.flatnonzero(tokens != draws)
        end = int(forced[0]) if len(forced) else len(tokens)
        if end <= START + WIDTH:
            raise ValueError("No complete windows")
        n, rows = _trace(states[:end], tokens[:end])
        counts.append(n)
        stats.append(rows)

    def totals(rows):
        return {key: sum(r[key] for r in rows) for key in rows[0]}

    return {
        **totals(counts),
        "policies": {
            p: {
                **totals([r[p] for r in stats]),
                "fullPerPrompt": [r[p]["full"] for r in stats],
                "roundsPerPrompt": [r[p]["rounds"] for r in stats],
            }
            for p in POLICIES
        },
    }


def replay(path):
    with Path(path).open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != SOURCE:
            raise ValueError("Observation digest mismatch")
        stream.seek(0)
        with np.load(stream, allow_pickle=False) as data:
            return evaluate(data["h"], data["seq"], data["sample"])


if __name__ == "__main__":
    print(json.dumps(replay(sys.argv[1]), indent=2))
