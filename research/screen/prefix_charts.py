"""Prefix-only geometry experiments on the sealed P118 development pilot."""

import json
from itertools import combinations, product

import numpy as np

from .convergence_contract import STATUSES, output_plane, require
from .repair_direction import CLOCKS, EPS, PACKETS, STUDY, load_pilot

SEED = 517350
MASKS = (np.arange(256)[:, None] >> np.arange(8)) & 1


def influence(wins):
    require(wins.shape == (256,) and wins.dtype == bool, "Expected 256 decisions")
    switched = wins[:, None] != wins[np.arange(256)[:, None] ^ (1 << np.arange(8))]
    changes = switched.mean(axis=0)
    return {
        "vote": float(wins.mean()),
        "robust": float(wins.mean() - changes.max() / 2),
        "average": float(wins.mean() - changes.mean() / 2),
    }


def perturb(halves, leader):
    """Reuse the same 256 block choices across the three Boolean controls."""
    if leader is None:
        return influence(np.zeros(256, dtype=bool))
    trials = halves[np.arange(8), MASKS].sum(axis=1)
    return influence(trials[:, leader] > np.delete(trials, leader, axis=1).max(axis=1) + EPS)


def mean_width(gram, normal):
    """Eight points in any dimension. Normalize the expected Gaussian range to unit segment width."""
    s, basis = np.linalg.eigh(gram)
    require(s[0] >= -1e-10 * max(1.0, s[-1]), "Invalid Gram matrix")
    # Use the symmetric square root so axis signs cannot change the deterministic quadrature.
    root = (basis * np.sqrt(s.clip(min=0))) @ basis.T
    return float(np.ptp(normal @ root, axis=1).mean() * np.sqrt(np.pi / 2))


def scores(x, plane, random_basis, normal):
    """Read only t−31…t, including the state before drawing token t."""
    weights, basis = plane
    require(x.shape == (32, weights.shape[1]) and np.isfinite(x).all(), "Missing projection input")
    blocks = x.astype(float).reshape(8, 2, 2, -1).mean(axis=2)
    halves = blocks @ weights.T
    z = halves.mean(axis=(0, 1))
    m = int(z.argmax())
    gap = float(z[m] - np.sort(z)[-2])
    others = np.delete(np.arange(4), m)
    distances = (z[m] - z[others]) / np.linalg.norm(weights[m] - weights[others], axis=1)
    margin = float(distances.min()) if gap > EPS else 0.0
    h = blocks.mean(axis=1)
    h -= h.mean(axis=0)
    coords = h @ basis
    plane_gram = coords @ coords.T
    s, u = np.linalg.eigh(plane_gram)
    pca = (u[:, -2:] * s[-2:]) @ u[:, -2:].T
    full = h @ h.T
    random = h @ random_basis
    ranges = {
        "pca2": mean_width(pca, normal),
        "width3": mean_width(plane_gram, normal),
        "half": mean_width(0.75 * plane_gram + 0.25 * full, normal),
        "full": mean_width(full, normal),
        "random": mean_width(random @ random.T, normal),
    }
    length = np.linalg.norm(coords[:, None] - coords, axis=-1)[np.triu_indices(8, 1)]
    ranges.update(diameter=length.max(), meanDistance=length.mean(), rms=np.sqrt(plane_gram.trace() / 8))
    # A degenerate cloud supplies no evidence for a stop.
    ratios = {name: margin / float(scale) if scale > EPS else 0.0 for name, scale in ranges.items()}
    return {
        "gap": gap,
        "margin": margin,
        **ratios,
        **perturb(halves, m if gap > EPS else None),
    }, m if gap > EPS else None


def performance(pairs, values):
    """Pairs are oriented toward the correct branch. Equal weight per informative question."""
    counts = {}
    for group, i, j in pairs:
        diff = values[i] - values[j]
        counts.setdefault(group, []).append(0.5 if abs(diff) <= EPS else float(diff > 0))
    per_group = [sum(v) / len(v) for v in counts.values()]
    return {
        "credit": sum(map(sum, counts.values())) if pairs else None,
        "macro": sum(per_group) / len(per_group) if pairs else None,
    }, per_group


def contrasts(cells, features):
    pairs = []
    for i, j in combinations(range(len(cells)), 2):
        a, b = cells[i], cells[j]
        if (a["group"], a["clock"]) != (b["group"], b["clock"]):
            continue
        win = a["status"] == "correct"
        if win != (b["status"] == "correct"):
            pairs.append((a["group"], i if win else j, j if win else i))
    tables = {name: performance(pairs, series) for name, series in features.items()}

    def weakest(primary, control):
        differences = np.subtract(tables[primary][1], tables[control][1])
        if len(differences) < 2:
            return None
        return float((differences.sum() - differences.max()) / (len(differences) - 1))

    return {
        "pairs": len(pairs),
        "questions": len({g for g, _, _ in pairs}),
        "scores": {k: v[0] for k, v in tables.items()},
        "dropBest": {
            name: {k: weakest(name, k) for k in controls}
            for name, controls in (
                ("width3", ("margin", "gap", "diameter", "meanDistance", "rms", "random")),
                ("robust", ("average", "vote", "gap")),
            )
        },
    }


def summary(records, actions):
    """Cloned branches are archived potential outcomes, not fresh or timed interventions."""
    require(len(records) == len(actions) and len(records) > 0, "Path mismatch")
    original = [r["original"] for r in records]
    chosen = [
        r["branches"][t] if t is not None else r["original"] for r, t in zip(records, actions, strict=True)
    ]
    outcomes = [(a["status"], b["status"]) for a, b in zip(original, chosen, strict=True)]
    require(all(a in STATUSES and b in STATUSES for a, b in outcomes), "Missing grade")
    return {
        "exits": sum(t is not None for t in actions),
        "grades": {k: sum(b == k for _, b in outcomes) for k in STATUSES},
        "fixes": outcomes.count(("wrong", "correct")),
        "recoveries": sum(a in ("invalid", "unfinished") and b == "correct" for a, b in outcomes),
        "lost": sum(a == "correct" and b != "correct" for a, b in outcomes),
        "wrongExits": sum(
            t is not None and b == "wrong" for t, (_, b) in zip(actions, outcomes, strict=True)
        ),
        "emitted": sum(r["emitted"] for r in chosen),
        "reasoning": sum(r["reasoning"] for r in chosen),
    }


def first_exit(values, threshold=1):
    require(len(values) % len(CLOCKS) == 0 and np.isfinite(values).all(), "Incomplete threshold data")
    return [
        next((t for t, z in zip(CLOCKS, seq, strict=True) if z > threshold), None)
        for seq in np.reshape(values, (-1, len(CLOCKS)))
    ]


def eligible(result):
    return not any((result["lost"], result["wrongExits"], result["grades"]["invalid"]))


def threshold_bound(records, values):
    """Retrospective lower bound on tokens for a shared strict cutoff. Ties cannot split."""
    outcomes = [summary(records, first_exit(values, x)) for x in sorted(set(values) | {0.0})]
    best = min((s for s in outcomes if eligible(s)), key=lambda s: s["emitted"])
    return {"emitted": best["emitted"], "exits": best["exits"], "correct": best["grades"]["correct"]}


def oracle(records, limit_identical):
    """With zero invalid natural answers, every allowed exit must be strictly correct."""
    require(
        not any(
            r["original"]["status"] == "invalid"
            or any(b["status"] == "unfinished" for b in r["branches"].values())
            for r in records
        ),
        "Oracle requires pilot status assumptions",
    )
    decisions = [None] * len(records)
    for group in sorted({r["group"] for r in records}):
        ix = [i for i, r in enumerate(records) if r["group"] == group]
        require(len(ix) == 3, "Incomplete question")
        paths = [records[i] for i in ix]

        def possible(row):
            return [None] + [t for t in CLOCKS if row["branches"][t]["status"] == "correct"]

        def conflicts(a, b, x, y):
            for t in CLOCKS:
                if a["prefixes"][t] != b["prefixes"][t] or x == y:
                    return False
                if x == t or y == t:
                    return True
            return False

        candidates = []
        for choices in product(*(possible(r) for r in paths)):
            if limit_identical and any(
                conflicts(paths[i], paths[j], choices[i], choices[j]) for i, j in combinations(range(3), 2)
            ):
                continue
            result = summary(paths, choices)
            candidates.append((-result["grades"]["correct"], result["emitted"], choices))
        picks = min(candidates, key=lambda result: result[:2])[2]
        for i, t in zip(ix, picks, strict=True):
            decisions[i] = t
    return summary(records, decisions)


def sensitivity(records, features, leaders):
    """Only matched counts and alternative scales. Never feed these results back into the rule."""
    n = len(CLOCKS)
    acts = first_exit(features["meanDistance"])
    selected = [(i, CLOCKS.index(t)) for i, t in enumerate(acts) if t is not None]

    def outcome(i, k):
        return records[i]["branches"][CLOCKS[k]]["status"]

    def gap_at_equal_coverage(within_group):
        # Exposed t=128 only. Require strict cutoff separation to avoid seed-order tie breaking.
        require(all(CLOCKS[k] == 128 for _, k in selected), "Exploratory matched clock changed")
        times = [None] * len(records)
        groups = [None] if not within_group else sorted({r["group"] for r in records})
        for g in groups:
            pool = [i for i, r in enumerate(records) if g is None or r["group"] == g]
            count = sum(acts[i] == 128 for i in pool)

            def gap(i):
                return features["gap"][n * i + CLOCKS.index(128)]

            order = sorted(pool, key=gap, reverse=True)
            if 0 < count < len(pool) and gap(order[count - 1]) - gap(order[count]) <= EPS:
                return None
            for i in order[:count]:
                times[i] = 128
        return {
            "pathsChanged": sum(t != a for t, a in zip(times, acts, strict=True)),
            **summary(records, times),
        }

    return {
        "groups": len({records[i]["group"] for i, _ in selected}),
        "projectedLeaderKey": sum(leaders[n * i + k] == records[i]["key"] for i, k in selected),
        "correctEarlier": sum(k > 0 and outcome(i, k - 1) == "correct" for i, k in selected),
        "correctLater": sum(k + 1 < n and outcome(i, k + 1) == "correct" for i, k in selected),
        "gapSameClock": gap_at_equal_coverage(False),
        "gapSameClockAndQuestion": gap_at_equal_coverage(True),
        "thresholds": {
            str(x): summary(records, first_exit(features["meanDistance"], x)) for x in (0.95, 1.05)
        },
        "cutoffCeilings": {name: threshold_bound(records, s) for name, s in features.items()},
    }


def replay():
    records, inputs, weights, _, keys = load_pilot()
    plane = output_plane(weights)
    _, random = output_plane(weights, random=True)
    directions = np.random.default_rng(SEED).normal(size=(8192, 8))
    check = np.random.default_rng(SEED + 1).normal(size=(8192, 8))
    cells, primary, replicate, leaders = [], [], [], []
    for record, history in zip(records, inputs, strict=True):
        for t in CLOCKS:
            result, leader = scores(history[t], plane, random, directions)
            other, _ = scores(history[t], plane, random, check)
            primary.append(result)
            replicate.append(other["width3"])
            leaders.append(leader)
            cells.append({"group": record["group"], "clock": t, **record["branches"][t]})
    features = {name: [p[name] for p in primary] for name in primary[0]}
    features["secondSeed"] = replicate

    actions = first_exit(features["width3"])
    return {
        "revision": "answer-width.v1",
        "development": True,
        "study": STUDY,
        "packets": PACKETS,
        "clocks": CLOCKS,
        "directions": len(directions),
        "seed": SEED,
        "branches": {s: sum(r["status"] == s for r in cells) for s in STATUSES},
        "projectedLeaderKey": sum(m == keys[c["group"]] for m, c in zip(leaders, cells, strict=True)),
        "leaderVsReadable": sum(
            m is not None and m == c["option"] for m, c in zip(leaders, cells, strict=True)
        ),
        "readable": sum(c["option"] is not None for c in cells),
        "comparison": contrasts(cells, features),
        "clocksOnly": {str(t): summary(records, [t] * len(records)) for t in CLOCKS},
        "postHoc": sensitivity(records, features, leaders),
        "forcedOnlyUpper": sum(
            any(b["status"] == "correct" for b in r["branches"].values()) for r in records
        ),
        "oracleWithFallback": oracle(records, False),
        "oracleWithSharedPrefixes": oracle(records, True),
        "policies": {
            "original": summary(records, [None] * len(records)),
            "width3": summary(records, actions),
            "diameter": summary(records, first_exit(features["diameter"])),
            "meanDistance": summary(records, first_exit(features["meanDistance"])),
            "secondSeedChanges": sum(a != b for a, b in zip(actions, first_exit(replicate), strict=True)),
        },
    }


if __name__ == "__main__":
    print(json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False))
