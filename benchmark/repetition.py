"""Descriptive token diagnostics. Operate on finished reasoning only, never on scores or logits."""

import json

import numpy as np


def longest_repeat(tokens):
    """Longest exact run of at least three periods and 128 tokens. Prefer shorter periods on ties."""
    if len(tokens) < 128:
        return None
    ids = np.asarray(tokens, dtype=np.int32)
    best = None
    for period in range(1, len(ids) // 3 + 1):
        # A run of k matching comparisons at offset p spans k+p tokens.
        equal = ids[period:] == ids[:-period]
        threshold = max(128, 3 * period, best["length"] + 1 if best else 0)
        if np.count_nonzero(equal) + period < threshold:
            continue
        breaks = np.concatenate(([-1], np.flatnonzero(~equal), [len(equal)]))
        spans = np.diff(breaks) - 1 + period
        i = int(spans.argmax())
        length = int(spans[i])
        if length >= threshold:
            best = dict(start=int(breaks[i]) + 1, period=period, length=length, copies=length // period)
            if length == len(ids):
                break
    return best


def verified_observations(path, panel):
    """Keep only offline summaries from a lossless, hash-matched Original preview."""
    try:
        raw = json.loads(path.read_bytes())
    except (OSError, ValueError):
        return {}
    observations = {}
    for q, row in zip(panel["ids"], panel["arms"][0]["rows"], strict=True):
        item = raw.get(str(q)) if isinstance(raw, dict) else None
        if not (row and isinstance(item, dict) and item.get("sequence") == row["sequence"] and "repeat" in item):
            continue
        repeat = item["repeat"]
        if repeat is not None:
            keys = ("start", "length", "period", "copies")
            if not isinstance(repeat, dict) or not all(type(repeat.get(k)) is int for k in keys):
                continue
            start, length, period, copies = [repeat[k] for k in keys]
            if not (start >= 0 and length >= 128 and start + length <= row["reasoning"]
                    and period > 0 and length // period == copies >= 3):
                continue
            repeat = {k: repeat[k] for k in keys}
        observations[str(q)] = dict(sequence=row["sequence"], repeat=repeat)
    return observations
