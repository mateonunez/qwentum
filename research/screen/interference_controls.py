"""Causal donor controls for the UD development replay. No model or task labels needed."""

import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

import numpy as np

DIGEST = "3058f3cd830bac1c5367508f22ca4f7b13d6c57d37fcbdcb6bfb8ae7430784e4"
SOURCE = "8cdd47c63760fee2a5220f4501e0fefa22d3dfaf8f61bbc29c4abfa0660d11a6"
SEED = 74112
SHUFFLES = 128
LAGS = (0, 1, 2, 4, 8)
SUBSETS = 32
KEY_BITS = 256


def load(folder):
    folder = Path(folder)
    audit = json.loads((folder / "audit.json").read_text())
    with (folder / "observations.npz").open("rb") as f:
        if not (
            hashlib.file_digest(f, "sha256").hexdigest()
            == audit["observations"]
            == DIGEST
            and audit["plan"] == SOURCE
            and audit["projection"] == "hidden"
        ):
            raise ValueError("Wrong development capture")
        f.seek(0)
        with np.load(f, allow_pickle=False) as data:
            h, x, sample = (data[key] for key in ("h", "seq", "sample"))
    if h.shape != (6, 513, 2048) or x.shape != sample.shape or x.shape != h.shape[:2]:
        raise ValueError("Unexpected capture dimensions")
    return h, x, sample


def prefixes(x, sample):
    """Emit positions, causal suffix lengths and the clean-prefix flag through x[t]."""
    diff = np.flatnonzero(x != sample)
    end = int(diff[0]) if diff.size else len(x)
    suffix = np.zeros(end, dtype=int)
    seen, clean = set(), True
    for t in range(1, end - 4):
        # Only prior positions are compared. Suffix lengths shift by one per committed token.
        suffix[1:t] = (suffix[: t - 1] + 1) * (x[1:t] == x[t])
        suffix[0] = x[0] == x[t]
        if t >= 7:
            block = tuple(x[t - 7 : t + 1])
            clean = clean and block not in seen
            seen.add(block)
        if t >= 8:
            yield t, suffix[: t - 3].copy(), clean


def candidates(tokens, suffix, minimum=0):
    """Restrict the donor pool before maximizing. Most recent first resolves every tie."""
    if len(suffix) != len(tokens) - 4:
        raise ValueError("Incomplete donor window")
    best = suffix[minimum:].max(initial=0)
    if not best:
        return None
    d = (np.flatnonzero(suffix[minimum:] == best) + minimum)[::-1]
    blocks = [tuple(tokens[s + 1 : s + 5]) for s in d]
    if len(set(blocks)) < 2:
        return None
    return d, blocks, int(best)


def shuffles(scores, donors, t, rng, width):
    """Reassign observed donor scores within each query, never across prefixes.

    Permuting scores equals permuting keys with the query held fixed. In the timed
    control only keys from the same donor age bin may exchange places.
    """
    bins = (t - 4 - donors) // width if width else np.zeros_like(donors)
    out = np.broadcast_to(scores, (SHUFFLES, len(scores))).copy()
    for b in np.unique(bins):
        idx = np.flatnonzero(bins == b)
        if idx.size > 1:
            out[:, idx] = rng.permuted(out[:, idx], axis=1)
    return out.argmax(axis=1)


def lag_indices(bits, d):
    """Both the query and each donor use the pre-draw hidden state at the same lag."""
    if min(d) < max(LAGS):
        raise ValueError("Lag would wrap before the prefix")
    return {
        "recent": 0,
        **{
            f"lag{lag}": np.count_nonzero(
                bits[d - lag] == bits[-1 - lag], axis=1
            ).argmax()
            for lag in LAGS
        },
    }


def aligned32(tokens, d, length):
    """Index into newest-first donors with most matching offsets before the common suffix."""

    def score(i):
        donor_end = d[i] + 1 - length
        n = min(donor_end, 32)
        query_end = len(tokens) - length
        return sum(
            a == b
            for a, b in zip(
                tokens[donor_end - n : donor_end], tokens[query_end - n : query_end]
            )
        )

    return max(range(len(d)), key=score)


def indices(tokens, h, bits, d, blocks, length):
    """All candidates have the longest matching suffix. Break ties with one signal only."""
    t = len(tokens) - 1
    counts = Counter(blocks)
    followers = Counter(b[0] for b in blocks)

    # Compare the lexical sets immediately before the common suffix, ignoring order.
    def context(s):
        return set(tokens[max(0, s + 1 - length - 32) : s + 1 - length])

    current = context(t)
    bag = [len(current & context(s)) / max(1, len(current | context(s))) for s in d]
    norms = np.linalg.norm(h[d], axis=1)
    magnitude = np.linalg.norm(h[t])
    if not magnitude or not np.all(norms):
        raise ValueError("Undefined cosine")
    matches = bits[d] == bits[t]
    scores = matches.sum(axis=1)
    chosen = {
        "recent": 0,
        "nextVote": np.argmax([followers[b[0]] for b in blocks]),
        "blockVote": np.argmax([counts[b] for b in blocks]),
        "aligned32": aligned32(tokens, d, length),
        "bag32": np.argmax(bag),
        "nearestNorm": np.abs(norms - magnitude).argmin(),
        "cosine": ((h[d] @ h[t]) / (norms * magnitude)).argmax(),
        "sign": scores.argmax(),
    }
    return chosen, scores, matches


class Panel:
    def __init__(self):
        self.size = self.reachable = 0
        self.results = {}

    def add(self, choices, lengths):
        self.size += 1
        self.reachable += int(max(lengths) == 4)
        for key, i in choices.items():
            n = int(lengths[i])
            item = self.results.setdefault(
                key, {"exact": 0, "matched": 0, "gains": 0, "losses": 0}
            )
            item["matched"] += n
            item["exact"] += int(n == 4)
            item["gains"] += int(n == 4 and lengths[0] < 4)
            item["losses"] += int(n < 4 and lengths[0] == 4)

    def totals(self):
        return {
            "anchors": self.size,
            "reachable": self.reachable,
            "policies": self.results,
        }


def evaluate(h, seq, sample):
    if (
        seq.ndim != 2
        or seq.shape != sample.shape
        or h.ndim != 3
        or h.shape[:2] != seq.shape
        or not np.isfinite(h).all()
    ):
        raise ValueError("Unusable records")
    # Fixed feature subsets, reused across every position, without choosing a winner.
    subsets = None
    if h.shape[2] >= KEY_BITS:
        subsets = np.stack(
            [
                np.random.default_rng(SEED + i).permutation(h.shape[2])[:KEY_BITS]
                for i in range(SUBSETS)
            ]
        )
    compressed = np.zeros(SUBSETS, int)
    streams = {width: np.random.default_rng(SEED + width) for width in (0, 32)}
    nulls = {width: np.zeros(SHUFFLES, int) for width in streams}
    mutable = {
        width: {"changed": 0, "signExact": 0, "shuffledExact": 0} for width in streams
    }
    cosine_only = sign_only = 0
    full, lagged, clean = Panel(), Panel(), Panel()
    deltas = []
    for states, tokens, drawn in zip(h, seq, sample, strict=True):
        bits = states >= 0
        delta = 0
        for t, suffix, pristine in prefixes(tokens, drawn):
            prefix = tokens[: t + 1]
            restricted = candidates(prefix, suffix, minimum=max(LAGS))
            if restricted:
                d, blocks, _ = restricted
                choices = lag_indices(bits[: t + 1], d)
                lagged.add(choices, lengths(blocks, tokens[t + 1 : t + 5]))
            all_donors = candidates(prefix, suffix)
            if not all_donors:
                continue
            d, blocks, length = all_donors
            choices, scores, matches = indices(
                prefix, states[: t + 1], bits[: t + 1], d, blocks, length
            )
            if subsets is not None:
                low_bits = (
                    matches[:, subsets].sum(axis=-1, dtype=np.int16).argmax(axis=0)
                )
            shuffled = {w: shuffles(scores, d, t, rng, w) for w, rng in streams.items()}
            hits = lengths(blocks, tokens[t + 1 : t + 5])
            full.add(choices, hits)
            if pristine:
                clean.add(choices, hits)
            win = hits[choices["sign"]] == 4
            cosine = hits[choices["cosine"]] == 4
            cosine_only += int(cosine and not win)
            sign_only += int(win and not cosine)
            delta += int(win) - int(hits[0] == 4)
            if subsets is not None:
                compressed += hits[low_bits] == 4
            for w, ranks in shuffled.items():
                nulls[w] += hits[ranks] == 4
                # Some age bins are singletons and some permutations preserve the same block.
                if any(blocks[i] != blocks[choices["sign"]] for i in np.unique(ranks)):
                    mutable[w]["changed"] += 1
                    mutable[w]["signExact"] += int(win)
                    mutable[w]["shuffledExact"] += float(np.mean(hits[ranks] == 4))
        deltas.append(delta)

    return {
        "ambiguous": full.totals(),
        "lagged": lagged.totals(),
        "beforeRepeated8": clean.totals(),
        "signNetByPrompt": deltas,
        "seed": SEED,
        "shuffles": SHUFFLES,
        "signOnly": sign_only,
        "cosineOnly": cosine_only,
        "compressed": {
            "bits": KEY_BITS,
            "subsets": SUBSETS,
            "minExact": int(compressed.min()),
            "meanExact": float(compressed.mean()),
            "maxExact": int(compressed.max()),
        }
        if full.size and subsets is not None
        else None,
        "shuffled": [
            {
                "ageBin": width,
                "affected": mutable[width],
                "minExact": int(totals.min()),
                "meanExact": float(totals.mean()),
                "maxExact": int(totals.max()),
                "atLeastSign": int(np.sum(totals >= full.results["sign"]["exact"])),
            }
            for width, totals in nulls.items()
        ]
        if full.size
        else [],
    }


def lengths(blocks, target):
    """Score only the consecutive matching prefix after choosing donors."""
    return np.cumprod(np.asarray(blocks) == target, axis=1).sum(axis=1)


def report(path):
    return evaluate(*load(path))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    print(json.dumps(report(parser.parse_args().directory), sort_keys=True))
