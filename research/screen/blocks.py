"""Causal four-token copy windows. Fit a scalar admission cutoff on other traces."""

import json
from collections import defaultdict

import numpy as np

from research.screen.anticipation import sketch
from research.screen.ceilings import archive_tokens
from research.screen.sky import DENSE, SEED, unit
from research.screen.transport import donors, suffix

HORIZON = 4
PRICE = 1.0  # hypothetical incremental cost per attempted window, in serial steps


def offers(x, h):
    compact = unit(sketch(h))
    past = defaultdict(list)
    through = 0
    for t, choices in donors(x, h):
        while through < t:
            past[x[through]].append(through)
            through += 1
        indices = np.asarray(past[x[t]][::-1])
        sims = h[indices] @ h[t]
        lengths = np.asarray([suffix(x, t, j) for j in indices])
        coherence = np.minimum(sims, h[np.maximum(indices - 1, 0)] @ h[t - 1])
        coherence[indices == 0] = -1
        k = np.argmax(coherence)
        # A whole suffix token has strict priority over every possible cosine difference.
        blend = lengths + 0.25 * sims
        b = np.argmax(blend)
        js, jc, jt = (choices[k] for k in ("state", "compact", "suffix"))
        for key, j, confidence in (
            ("state", js, h[js] @ h[t]),
            ("compact", jc, compact[jc] @ compact[t]),
            ("suffix", jt, suffix(x, t, jt)),
            ("textGate", js, suffix(x, t, jt)),
            ("coherence", indices[k], coherence[k]),
            ("tieBreak", indices[b], blend[b]),
            ("tieGateOnly", jt, blend[b]),
        ):
            yield key, t, float(confidence), x[j + 1 : min(j + HORIZON, t) + 1].copy()


def score(x, h):
    """Evaluator only. Confidence and the entire offer precede access to the target."""
    data = {}
    for key, t, confidence, draft in offers(x[:-1], h[:-1]):
        target = x[t + 1 : t + 1 + len(draft)]
        hits = 0
        for a, b in zip(target, draft, strict=False):
            if a != b:
                break
            hits += 1
        data.setdefault(key, []).append((t, confidence, len(draft), hits))
    return data


def simulate(table, cutoff):
    through = attempts = proposed = accepted = 0
    for t, confidence, size, hits in table:
        if t < through or confidence < cutoff:
            continue
        attempts += 1
        proposed += size
        accepted += hits
        through = t + hits + 1
    return {"attempts": attempts, "proposed": proposed, "accepted": accepted}


def fit(tables):
    values = [c for table in tables for _, c, _, _ in table]
    cuts = np.unique(np.quantile(values, np.arange(10) / 10))
    # Prefer fewer verification calls on ties. The empty policy is always available.
    choices = [(0, 0, np.inf)]
    for c in cuts:
        stats = [simulate(table, c) for table in tables]
        n = sum(r["attempts"] for r in stats)
        choices.append((sum(r["accepted"] for r in stats) - PRICE * n, -n, float(c)))
    return max(choices)[2]


def evaluate(tables, tokens):
    result = []
    for i, table in enumerate(tables):
        cutoff = fit(tables[:i] + tables[i + 1 :])
        result.append(
            dict(cutoff=None if np.isinf(cutoff) else cutoff, **simulate(table, cutoff))
        )
    total = {k: sum(q[k] for q in result) for k in ("attempts", "proposed", "accepted")}
    savings = total["accepted"] - PRICE * total["attempts"]
    total["scenarioPercent"] = 100 * savings / tokens
    total["maxWindowCostFor10"] = (
        (total["accepted"] - 0.10 * tokens) / total["attempts"]
        if total["attempts"]
        else None
    )
    return {"perTrace": result, "total": total}


def main():
    digest, seq = archive_tokens()
    with np.load(DENSE, allow_pickle=False) as data:
        traces = [
            score(x, unit(h[: len(x)].astype(float)))
            for x, h in zip(seq, data["h"], strict=True)
        ]
    policies = {k: evaluate([q[k] for q in traces], seq.size) for k in traces[0]}
    print(
        json.dumps(
            {
                "archive": digest,
                "seed": SEED,
                "window": HORIZON,
                "assumedPrice": PRICE,
                "policies": policies,
            },
            indent=2,
            allow_nan=False,
        )
    )


if __name__ == "__main__":
    main()
