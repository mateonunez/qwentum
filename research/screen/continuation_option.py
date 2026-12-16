"""Cross-fitted continuation values on existing pilot outcomes. No calls to the model."""

import json
from functools import cache
from itertools import combinations, permutations

import numpy as np

from .convergence_contract import require
from .option_correspondence import projections
from .prefix_charts import first_exit, performance, summary, threshold_bound
from .repair_direction import CLOCKS, EPS, PACKETS, STUDY, load_pilot

ENDPOINTS = (*CLOCKS, None)
GRID = len(CLOCKS)
PRICE = 1 / 4096


def stop_times(x, utility, groups, *, step=False):
    """Nested grouped recursion. Neither the outer nor an inner holdout sets its own continuation target."""
    n = len(x)
    require(
        x.shape == (n, GRID)
        and utility.shape == (n, GRID + 1)
        and len(groups) == n
        and np.isfinite(x).all()
        and np.isfinite(utility).all(),
        "Missing payoff or feature",
    )
    full = frozenset(groups)
    require(len(full) > GRID, "Insufficient groups for nested fitting")

    @cache
    def clock_actions(training, k):
        test = np.array([q not in training for q in groups])
        if k == GRID:
            return np.full(n, k)
        # A path's future action must be determined without that path's own group.
        ix = np.flatnonzero(~test)
        after = [
            k + 1 if step or k == GRID - 1 else clock_actions(training - {groups[i]}, k + 1)[i] for i in ix
        ]
        y = utility[ix, k] - utility[ix, after]
        h = x[ix, k]
        mean = h.mean()
        scale = h.std()
        z = (h - mean) / scale if scale > EPS else np.zeros(len(ix))
        slope = z @ (y - y.mean()) / (1 + z @ z)
        advantage = y.mean() + slope * (x[test, k] - mean) / (scale if scale > EPS else 1)
        result = clock_actions(training, k + 1).copy()
        result[test] = np.where(advantage > EPS, k, result[test])
        return result

    # Start at every eligible checkpoint, even if an earlier exit would skip it.
    return np.array([[clock_actions(full - {g}, k)[i] for k in range(GRID)] for i, g in enumerate(groups)])


def timing(path, groups, seeds, correct, tokens):
    """Permute complete exit schedules within question using synchronized seed permutations."""
    index = {pair: i for i, pair in enumerate(zip(groups, seeds, strict=True))}
    qs, ss = sorted(set(groups)), sorted(set(seeds))
    require(len(index) == len(qs) * len(ss) == len(path), "Incomplete timing grid")
    cells = np.array([[index[q, s] for s in ss] for q in qs])

    def audit(p):
        decision = path[cells[:, p]]
        return (correct[cells, decision].sum(axis=1), tokens[cells, decision].sum(axis=1))

    all_rows = [audit(p) for p in permutations(range(cells.shape[1]))]
    current = np.array(all_rows[0])
    diff = current - np.array(all_rows).mean(axis=0)
    return {
        "permutations": len(all_rows),
        "correctDelta": round(float(diff[0].sum()), 6),
        "emittedDelta": round(float(diff[1].sum()), 6),
        "correctDropStrongest": round(float(diff[0].sum() - diff[0].max()), 6),
    }


def evaluate_policies(records, features):
    groups = np.array([r["group"] for r in records])
    seeds = np.array([r["seed"] for r in records])
    targets = [[r["branches"][t] for t in CLOCKS] + [r["original"]] for r in records]
    correct = np.array([[int(a["status"] == "correct") for a in row] for row in targets])
    tokens = np.array([[a["emitted"] for a in row] for row in targets])
    result = {}
    for name, x in features.items():
        for price, label in (
            [(PRICE, ""), (0, "CorrectOnly"), (0.1 * PRICE, "LowPrice")] if name == "gap" else [(PRICE, "")]
        ):
            policies = []
            for step in (False, True):
                plan = stop_times(x, correct - price * tokens, groups, step=step)
                policies.append(plan)
                times = plan[:, 0]
                actions = [ENDPOINTS[t] for t in times]
                row = summary(records, actions)
                row["stops"] = [actions.count(t) for t in ENDPOINTS]
                row["timing"] = timing(times, groups, seeds, correct, tokens)
                result[name + label + ("Next" if step else "Later")] = row
            require(np.array_equal(policies[0][:, -1], policies[1][:, -1]), "Final policy mismatch")
            if name == "gap" and price == PRICE:
                result["actualDifferent"] = int(np.sum(policies[0][:, 0] != policies[1][:, 0]))
                result["decisionDifferent"] = [
                    int(np.sum((policies[0][:, k] == k) != (policies[1][:, k] == k))) for k in range(GRID)
                ]
    return result


def gap(z):
    s = np.sort(z, axis=-1)
    return s[..., -1] - s[..., -2]


def controls(states, op, terms, vectors, records, groups, scores):
    """Distinguish the raw text gap from amplitude, length and arbitrary partitions."""
    pairs = []
    for i, j in combinations(range(len(records)), 2):
        if groups[i] == groups[j]:
            for k, t in enumerate(CLOCKS):
                a, b = (records[m]["branches"][t]["status"] == "correct" for m in (i, j))
                if a != b:
                    u, v = (i, j) if a else (j, i)
                    pairs.append((groups[i], u * GRID + k, v * GRID + k))

    def rank(r):
        return performance(pairs, r.ravel())

    norm = np.linalg.norm(states, axis=2)
    unit = op / np.linalg.norm(op, axis=2, keepdims=True)
    radii = np.linalg.norm(op[groups], axis=-1)[:, None, :]
    cosine = (states @ unit[groups].transpose(0, 2, 1)) / norm[..., None]
    by_feature = {
        "raw": gap(scores),
        "stateNorm": norm,
        "range": np.ptp(scores, axis=2),
        "normedState": gap(scores) / norm,
        "unitRows": gap(cosine * norm[..., None]),
        "normsOnly": gap(radii * cosine.mean(axis=-1, keepdims=True)),
        "bothUnit": gap(cosine),
        "fixedPrompt": np.zeros_like(norm),
    }
    # Swap which direction owns each length while preserving every length and direction.
    directions = cosine * norm[..., None]
    require(np.allclose(directions * radii, scores, atol=1.0e-10, rtol=0), "Norm control drift")
    swaps = [rank(gap(radii * directions[:, :, list(p)]))[0]["macro"] for p in permutations(range(4))]
    unit_swaps = [rank(gap(radii * cosine[:, :, list(p)]))[0]["macro"] for p in permutations(range(4))]
    results = {k: rank(x) for k, x in by_feature.items()}
    avg = results["raw"][0]["macro"]
    d = np.array(results["raw"][1])
    rng = np.random.default_rng(517350)
    shuffled = []
    # Null deforms which words belong together but preserves length and the count of each token.
    # Sum token projections rather than projecting a new 2048-vector for every shuffle.
    blocks = [
        states[groups == q] @ np.stack([vectors[i] for o in opts for i in o]).T
        for q, opts in enumerate(terms)
    ]
    sizes = [np.array(list(map(len, opts))) for opts in terms]
    null = np.empty_like(scores)
    for rep in range(257):
        for q, (block, size) in enumerate(zip(blocks, sizes, strict=True)):
            order = rng.permutation(block.shape[-1]) if rep else np.arange(block.shape[-1])
            null[groups == q] = (
                np.add.reduceat(block[..., order], np.r_[0, np.cumsum(size[:-1])], axis=-1) / size
            )
        if not rep:
            require(np.allclose(null, scores, atol=1.0e-10, rtol=0), "Token reconstruction")
        else:
            shuffled.append(rank(gap(null))[0]["macro"])

    def subset(pred):
        sub = [(q, i, j) for q, i, j in pairs if pred(i, j)]
        return {
            "pairs": len(sub),
            "questions": len({q for q, _, _ in sub}),
            **performance(sub, by_feature["raw"].ravel())[0],
        }

    who = scores.argmax(-1).ravel()
    errors = [r["branches"][t]["status"] for r in records for t in CLOCKS]
    # The same seeds recur across questions. The six common permutations are descriptive.
    seeds = np.array([r["seed"] for r in records])
    order = np.array([np.flatnonzero(seeds == s) for s in sorted(set(seeds))])
    require(np.all(groups[order] == groups[order[0]]), "Unmatched seed panel")
    timings = []
    for p in permutations(range(len(order))):
        values = np.empty_like(by_feature["raw"])
        values[order] = by_feature["raw"][order[list(p)]]
        timings.append(rank(values)[0]["macro"])
    return {
        "pairs": len(pairs),
        "questions": len(d),
        "rank": {k: v[0] for k, v in results.items()},
        "minWithoutOne": float((d.sum() - d.max()) / (len(d) - 1)) if len(d) > 1 else None,
        "postHoc": {
            "sameLeader": subset(lambda i, j: who[i] == who[j]),
            "againstWrong": subset(lambda i, j: errors[j] == "wrong"),
            "byClock": [subset(lambda i, j, k=k: i % GRID == k) for k in range(GRID)],
            "sharedPermutations": timings,
            "unitStateSwapsAtLeastIdentity": sum(r >= unit_swaps[0] - EPS for r in unit_swaps)
            if avg is not None
            else None,
            "normSwapsAtLeastIdentity": sum(r >= swaps[0] - EPS for r in swaps) if avg is not None else None,
        },
        "shuffles": len(shuffled),
        "matchedOrHigher": sum(r >= avg - EPS for r in shuffled) if avg is not None else None,
    }


def allocation(records, t, score):
    """One continuation in each pair. The two mixed outcomes are both observed."""

    def value(r):
        return np.array(
            [int(r["status"] == s) for s in ("correct", "wrong", "invalid", "unfinished")] + [r["emitted"]]
        )

    total = np.zeros(5)
    matched = np.zeros(5)
    uniform = np.zeros(5)
    by_group = {}
    pairs = same = discordant = ties = 0
    for i, j in combinations(range(len(records)), 2):
        a, b = records[i], records[j]
        if a["group"] != b["group"]:
            continue
        fi, fj = value(a["branches"][t]), value(b["branches"][t])
        ci, cj = value(a["original"]), value(b["original"])
        direction = 0 if abs(score[i] - score[j]) <= EPS else (1 if score[i] > score[j] else -1)
        diff = direction * ((fi + cj) - (fj + ci))
        uniform += (fi + cj + fj + ci) / 2
        total += diff
        pairs += 1
        ties += direction == 0
        q = a["group"]
        by_group.setdefault(q, np.zeros(3))[0] += diff[0]
        if fi[0] == fj[0]:
            matched += diff
            same += 1
            by_group[q][1] += diff[0]
            if ci[0] != cj[0]:
                discordant += 1
                by_group[q][2] += 1
    require(pairs > 0, "No matched opportunities")
    groups = np.array(list(by_group.values()))
    return {
        "pairs": pairs,
        "ties": ties,
        "sameImmediate": same,
        "informative": discordant,
        "informativeQuestions": int((groups[:, 2] > 0).sum()),
        "uniform": uniform.tolist(),
        "difference": total.tolist(),
        "differenceSame": matched.tolist() if same else None,
        "dropBest": (groups[:, :2].sum(axis=0) - groups[:, :2].max(axis=0)).tolist()
        if len(groups) > 1
        else None,
    }


def envelope(records, x):
    """Threshold fitted on other questions only. Report optimistic reuse as a separate comparator."""
    groups = np.array([r["group"] for r in records])
    bad = np.array([[r["branches"][t]["status"] != "correct" for t in CLOCKS] for r in records])
    require(x.shape == bad.shape and np.isfinite(x).all(), "Missing prediction")
    maxima = {g: float(np.max(x[bad & (groups == g)[:, None]], initial=-np.inf)) for g in set(groups)}
    cuts = np.array([max(m for q, m in maxima.items() if q != g) for g in groups])
    over = x > cuts[:, None] + EPS
    actions = [next((t for t, eligible in zip(CLOCKS, row, strict=True) if eligible), None) for row in over]
    net = []
    savings = []
    for group in maxima:
        idx = np.flatnonzero(groups == group)
        subset = [records[i] for i in idx]
        baseline = summary(subset, [None] * len(idx))
        chosen = summary(subset, [actions[i] for i in idx])
        net.append(chosen["grades"]["correct"] - baseline["grades"]["correct"])
        savings.append(baseline["emitted"] - chosen["emitted"])
    return actions, {
        "heldOut": summary(records, actions),
        "groupsWithExit": len(set(groups[over.any(axis=1)])),
        "groupsWithRisk": len(set(groups[(over & bad).any(axis=1)])),
        "dropBestNet": sum(net) - max(net),
        "dropBestEmittedSaving": sum(savings) - max(savings),
        "pooled": summary(records, first_exit(x.ravel(), max(maxima.values()) + EPS)),
        "stops": [actions.count(t) for t in ENDPOINTS],
    }


def risk_check(records, features, prompt):
    candidates = {k: envelope(records, z) for k, z in {**features, "prompt": prompt}.items() if k != "clock"}
    text = candidates["gap"][0]
    # The observed exits all occurred at 64. Deliberately match that clock after the fact.
    matched = [64 if t is not None else None for t in candidates["prompt"][0]]
    return {
        "revision": "unsafe-envelope.v1",
        "thresholds": {k: r for k, (_, r) in candidates.items()},
        "strictCutoffHindsight": threshold_bound(records, features["gap"].ravel().tolist()),
        "promptAt64": {
            "changed": sum(a != b for a, b in zip(text, matched, strict=True)),
            "outcome": summary(records, matched),
        },
    }


def replay():
    import ud_research as study

    records, inputs, w, initial, _ = load_pilot()
    tok = study.Tokenizer.from_file(str(study.metal.HOME / "tokenizer.json"))
    terms, op, _, digest, vectors = projections(tok, study, w)
    groups = np.array([r["group"] for r in records])
    states = np.array([[h[t].astype(float).mean(axis=0) for t in CLOCKS] for h in inputs])
    scores = states @ op[groups].transpose(0, 2, 1)
    z = gap(scores)
    prompt = np.broadcast_to(gap(np.einsum("qd,qnd->qn", initial, op))[groups, None], z.shape)
    features = {
        "gap": z,
        "clock": np.zeros_like(z),
        "letters": gap(states @ w.T),
        "norm": np.linalg.norm(states, axis=2),
    }
    angles = (scores / np.linalg.norm(op[groups], axis=-1)[:, None, :]) / features["norm"][..., None]
    common = gap(angles.mean(axis=-1, keepdims=True) * np.linalg.norm(op[groups], axis=-1)[:, None, :])
    comparison = {"text": z, "letters": features["letters"], "common": common}
    return {
        "revision": "continuation-option.v1",
        "study": STUDY,
        "packets": PACKETS,
        "development": True,
        "rows": digest,
        "price": PRICE,
        "clocks": ENDPOINTS,
        "controls": controls(states, op, terms, vectors, records, groups, scores),
        "policies": evaluate_policies(records, features),
        "marginAudit": risk_check(records, features, prompt),
        "allocation": {
            "revision": "time-allocation.v1",
            "order": ["correct", "wrong", "invalid", "unfinished", "emitted"],
            "primary": 128,
            "vsReverse": {
                name: {str(t): allocation(records, t, v[:, k]) for k, t in enumerate(CLOCKS)}
                for name, v in comparison.items()
            },
        },
    }


if __name__ == "__main__":
    print(json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False))
