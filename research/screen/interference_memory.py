"""Prefix-only Interference Memory replay. No model, labels or execution of proposed tokens.

The sampling probe stores the projection operand before each draw. We use its
signs once the token has been committed. A donor must have a complete value
already in that prompt. A four-token exact hit is a match to a recorded draw.
The round ledger counts anchor positions starting at x[8], including x[8]
itself. None of its hypothetical costs represent measured decode latency.
"""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

PLAN = "8cdd47c63760fee2a5220f4501e0fefa22d3dfaf8f61bbc29c4abfa0660d11a6"
OBSERVATIONS = "3058f3cd830bac1c5367508f22ca4f7b13d6c57d37fcbdcb6bfb8ae7430784e4"
START, K = 8, 4


def load_observations(folder):
    """Authenticate the capture before decoding only the three required numeric arrays."""
    folder = Path(folder)
    audit = json.loads((folder / "audit.json").read_bytes())
    expected = {
        "plan": PLAN,
        "observations": OBSERVATIONS,
        "projection": "hidden",
        "positions": 3078,
        "interventions": 1,
        "replayD1": True,
    }
    if any(audit.get(k) != v for k, v in expected.items()):
        raise ValueError("Unexpected capture metadata")
    with (folder / "observations.npz").open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != OBSERVATIONS:
            raise ValueError("Observation digest mismatch")
        stream.seek(0)
        with np.load(stream, allow_pickle=False) as data:
            h, seq, sample = (data[k] for k in ("h", "seq", "sample"))
    if h.shape != (6, 513, 2048) or seq.shape != (6, 513) or sample.shape != seq.shape:
        raise ValueError("Unexpected capture dimensions")
    return h, seq, sample


def packed_keys(states):
    # h[t] led to the sampled x[t]. The proposal is made *after* x[t] commits.
    return [int.from_bytes(row, "little") for row in np.packbits(states >= 0, axis=1)]


def choose(prefix, keys):
    """Return (length, tied indices, latest, nearest) using only the committed prefix."""
    t = len(prefix) - 1
    best, ties = 0, []
    for s in range(t - K + 1):
        if prefix[s] != prefix[t]:
            continue
        length = 1
        while length <= s and prefix[s - length] == prefix[t - length]:
            length += 1
        if length > best:
            best, ties = length, []
        if length == best:
            ties.append(s)
    if not ties:
        return 0, [], None, None
    nearest = min(ties, key=lambda s: ((keys[t] ^ keys[s]).bit_count(), -s))
    return best, ties, ties[-1], nearest


def matched(offer, target):
    """Only the prefix before the first difference can be accepted."""
    return next((i for i in range(K) if offer[i] != target[i]), K)


def counts(pairs):
    eligible = [(a, b) for a, b in pairs if a is not None]
    return {
        "anchors": len(pairs),
        "eligible": len(eligible),
        "textExact": sum(a == K for a, _ in eligible),
        "binaryExact": sum(b == K for _, b in eligible),
        "gained": sum(a < K and b == K for a, b in eligible),
        "lost": sum(a == K and b < K for a, b in eligible),
        "textMatched": sum(a for a, _ in eligible),
        "binaryMatched": sum(b for _, b in eligible),
    }


def rounds(lengths, positions):
    """Skip consumed anchors. None means abstention. Zero means a failed verification."""
    cursor = singles = 0
    histogram = [0] * (K + 1)
    while cursor < len(lengths):
        n = lengths[cursor]
        if n is None:
            singles += 1
        else:
            histogram[n] += 1
        cursor += 1 + (n or 0)
    return {
        "rounds": singles + sum(histogram),
        "singles": singles,
        "attempts": sum(histogram),
        "histogram": histogram,
        "tail": cursor - len(lengths),
        "tailSingles": positions - cursor,
        "fullRounds": singles + sum(histogram) + positions - cursor,
    }


def combine(prompts, name):
    records = [p[name] for p in prompts]
    return {
        **{k: sum(r[k] for r in records) for k in records[0] if k != "histogram"},
        "histogram": [sum(r["histogram"][i] for r in records) for i in range(K + 1)],
    }


def cost(prompts, anchors, positions):
    """Unit cost for a serial step or a text check. Caps exclude lookup and all other costs."""
    text, binary = (combine(prompts, name) for name in ("text", "binary"))
    attempts = binary["attempts"]

    def per_attempt(steps):
        return steps / attempts if attempts else None

    # Starting a final proposal near the horizon can consume up to K extra tokens.
    # fullRounds includes the remaining suffix as singles for an equal-length comparison.
    return {
        "text": text,
        "binary": binary,
        "savedRounds": text["rounds"] - binary["rounds"],
        "serialBreakEven": per_attempt(anchors - binary["singles"]),
        "binaryPremiumAtUnitText": per_attempt(text["rounds"] - binary["rounds"]),
        "fullPositions": positions,
        "fullSavedRounds": text["fullRounds"] - binary["fullRounds"],
        "fullSerialBreakEven": per_attempt(positions - binary["singles"] - binary["tailSingles"]),
        "fullBinaryPremiumAtUnitText": per_attempt(text["fullRounds"] - binary["fullRounds"]),
    }


def coverage(x):
    """Oracle availability only. A 2+2 chain requires both transitions in the original prefix."""
    novel = chainable = unrestricted = longest = 0
    pairs, triples, locations = set(), set(), {}
    for t in range(len(x) - K):
        locations.setdefault(x[t], []).append(t)
        if t >= 1:
            pairs.add(x[t - 1 : t + 1])
        if t >= 2:
            triples.add(x[t - 2 : t + 1])
        if t < START:
            continue
        target = x[t + 1 : t + K + 1]
        span = 0
        for start in locations.get(target[0], []):
            i = 1
            while start + i <= t and t + 1 + i < len(x) and x[start + i] == x[t + 1 + i]:
                i += 1
            span = max(span, i)
        longest = max(longest, span)
        if span < K:
            novel += 1
            chainable += (x[t], *target[:2]) in triples and target[1:] in triples
            unrestricted += target[:2] in pairs and target[2:] in pairs
    return {
        "novel": novel,
        "chainable": chainable,
        "unrestrictedPairs": unrestricted,
        "longest": longest,
    }


def evaluate(h, seq, sample):
    """Reconstruct causal choices, then score each against the unseen four-token suffix."""
    if (
        seq.ndim != 2
        or not len(seq)
        or h.ndim != 3
        or h.shape[:2] != seq.shape
        or sample.shape != seq.shape
        or not h.shape[2]
        or seq.dtype.kind not in "iu"
        or sample.dtype.kind not in "iu"
    ):
        raise ValueError("Invalid input arrays")
    dimensions = h.shape[2]
    all_pairs, contested, early, late, prompts, ends = [], [], [], [], [], []
    example = None
    for i, tokens in enumerate(seq):
        # The probe substitutes a continuation for a sampled stop. Censor that draw and all later data.
        interventions = np.flatnonzero(tokens != sample[i])
        end = int(interventions[0]) if interventions.size else len(tokens)
        if not np.isfinite(h[i, :end]).all():
            raise ValueError("Invalid projection state")
        ends.append(end)
        x = tuple(tokens[:end].tolist())
        keys = packed_keys(h[i, :end])
        pairs = []
        for t in range(START, end - K):
            prefix = x[: t + 1]
            length, ties, text, binary = choose(prefix, keys[: t + 1])
            offers = {s: prefix[s + 1 : s + 1 + K] for s in ties}
            target = x[t + 1 : t + 1 + K]
            pair = (
                (matched(offers[text], target), matched(offers[binary], target))
                if ties
                else (None, None)
            )
            pairs.append(pair)
            (early if t + 128 < end else late).append(pair)
            if len(set(offers.values())) > 1:
                contested.append(pair)
            if i == 4 and t == 148:  # The discovery example uses one-based positions.
                example = {
                    "prompt": "D5",
                    "end": t + 1,
                    "suffix": length,
                    "donors": [
                        {
                            "end": s + 1,
                            "agreement": dimensions - (keys[t] ^ keys[s]).bit_count(),
                            "matched": matched(offers[s], target),
                        }
                        for s in ties
                    ],
                }
        all_pairs.extend(pairs)
        positions = max(0, end - START)
        prompts.append(
            {
                "prompt": f"D{i + 1}",
                "pairs": counts(pairs),
                "coverage": coverage(x),
                "text": rounds([a for a, _ in pairs], positions),
                "binary": rounds([b for _, b in pairs], positions),
            }
        )
    reach = [p["coverage"] for p in prompts]
    return {
        "dimensions": dimensions,
        "horizon": K,
        "ends": ends,
        "overall": counts(all_pairs),
        "ambiguous": counts(contested),
        "early": counts(early),
        "late": counts(late),
        "example": example,
        "perPrompt": [
            dict(
                prompt=p["prompt"],
                **p["pairs"],
                textRounds=p["text"]["rounds"],
                binaryRounds=p["binary"]["rounds"],
                textTail=p["text"]["tail"],
                binaryTail=p["binary"]["tail"],
            )
            for p in prompts
        ],
        "nonOverlap": cost(prompts, len(all_pairs), sum(max(0, n - START) for n in ends)),
        "coverage": {k: (max if k == "longest" else sum)(r[k] for r in reach) for k in reach[0]},
    }


def report(folder):
    result = evaluate(*load_observations(folder))
    return dict(schema="interference-memory-v1", observations=OBSERVATIONS, **result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Local development capture directory")
    args = parser.parse_args()
    try:
        print(json.dumps(report(args.folder), indent=2, allow_nan=False))
    except (OSError, KeyError, ValueError):
        parser.exit(1, "The authenticated development capture is missing or invalid.\n")
