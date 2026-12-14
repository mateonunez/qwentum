"""Conditional stability of four-way decisions. Offline, with frozen score archives."""

import json
from hashlib import sha256
from itertools import permutations
from math import sqrt

import numpy as np

from research.screen.ceilings import archive_tokens
from research.screen.historical_rival import (
    GRID,
    ROOT,
    center,
    digest,
    read,
    require,
    restore,
    rival,
)
from research.screen.sky import DENSE, GGUF, decode, offsets


def weights():
    with GGUF.open("rb") as f:
        start, _ = offsets(f)
        require(
            read("benchmark/h33-plan-v1.json")["letters"] == [32, 33, 34, 35],
            "Unexpected letter order",
        )
        f.seek(start + 32 * 2176)
        raw = f.read(4 * 2176)
    require(
        sha256(raw).hexdigest()
        == read("research/screen/historical-rival-v1.json")["head"],
        "Unknown head",
    )
    return decode(raw).astype(float)


def features(before, after, distances):
    """No label inputs. Positive scores consistently denote predicted reliability."""
    z, edit = np.asarray(before), np.asarray(after)
    require(
        z.shape == edit.shape == (4,) and np.isfinite([z, edit]).all(),
        "Bad score vector",
    )
    order = np.argsort(-z)
    require(z[order[0]] > z[order[1]] > z[order[2]], "Ambiguous competing pair")
    a, b = order[:2]
    delta = center(edit - z)
    radii = (z[a] - z[order[1:]]) / distances[a, order[1:]]
    p = np.exp(z - z[a])
    q = p[order[1:]] / p[order[1:]].sum()
    return {
        "a": int(a),
        "b": int(b),
        "confidence": float(1 / p.sum()),
        "gap": float(z[a] - z[b]),
        "radius": float(min(radii)),
        "entropy": float(-q @ np.log2(q)),
        "stability": -float(np.linalg.norm(delta)),
        "boundary": -float(abs(delta[a] - delta[b])),
        "other": -float(np.linalg.norm(center(delta[order[1:]]))),
        "flip": int(edit.argmax() != a),
        "alt": int(radii.argmin() != 0),
    }


def matched(rows, eps=0.02, runner=False, winner=True, field="confidence"):
    """Match closest correct/wrong pairs without replacement, independent of movement."""
    candidates = []
    for i, x in enumerate(rows):
        if not x["ok"]:
            continue
        for j, y in enumerate(rows):
            gap = abs(x[field] - y[field])
            if (
                not y["ok"]
                and gap <= eps
                and (not winner or x["a"] == y["a"])
                and (not runner or x["b"] == y["b"])
            ):
                candidates.append((gap, i, j))
    used = set()
    pairs = []
    for _, i, j in sorted(candidates):
        if i not in used and j not in used:
            used.update([i, j])
            pairs.append((rows[i], rows[j]))
    return pairs


def comparisons(rows):
    return [(x, y) for x in rows if x["ok"] for y in rows if not y["ok"]]


def tally(pairs, fields):
    return {
        "pairs": len(pairs),
        **{
            field: sum(
                1 if x[field] > y[field] else 0.5 if x[field] == y[field] else 0
                for x, y in pairs
            )
            for field in fields
        },
    }


def interval(successes, n):
    if not n:
        return None
    p = successes / n
    z = 1.96
    d = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return [
        round((p + z * z / (2 * n) + sign * d) / (1 + z * z / n), 4) for sign in (-1, 1)
    ]


def off(name, before, after, distances):
    n = 198 if name == "diamond" else 250
    require(len(before) == len(after) == n, "Incomplete score set")
    rows = []
    for x, y in zip(before, after, strict=True):
        require(
            x["input"] == y["input"] and type(x["correct"]) is bool, "Unpaired record"
        )
        rows.append(
            dict(ok=x["correct"], **features(x["logits"], y["logits"], distances))
        )
    fields = [
        "confidence",
        "gap",
        "radius",
        "entropy",
        "stability",
        "boundary",
        "other",
    ]

    def summary(pairs):
        counts = tally(pairs, fields)
        counts["band"] = interval(counts["stability"], len(pairs))
        return counts

    results = {
        "sameWinner": summary(matched(rows)),
        "samePair": summary(matched(rows, runner=True)),
        "onePoint": summary(matched(rows, 0.01)),
        "fivePoints": summary(matched(rows, 0.05)),
        "anyWinner": summary(matched(rows, winner=False)),
        "gapMatch": summary(matched(rows, 0.05, field="gap")),
    }
    if name == "main":
        results["without157"] = summary(matched(rows[:156] + rows[157:]))
    return {
        "n": n,
        "correct": sum(x["ok"] for x in rows),
        "changed": sum(x["flip"] for x in rows),
        "differentBoundary": sum(x["alt"] for x in rows),
        "all": tally(comparisons(rows), fields),
        "matched": results,
    }


def high(panel):
    rows = []
    arm = next(a for a in panel["arms"] if a["name"] == "H36")
    require(
        panel["status"] == "complete" and len(arm["rows"]) == panel["n"],
        "Incomplete H36",
    )
    for row in arm["rows"]:
        signal = row["signalWindow"]
        if signal is None:
            continue
        require(
            row["baseStatus"] in ("correct", "wrong")
            and len(signal) == 3
            and np.isfinite(signal).all(),
            "Unusable window",
        )
        cosine, repeats, movement = signal
        rows.append(
            {
                "ok": row["baseStatus"] == "correct",
                "cosine": cosine,
                "noRepeat": -repeats,
                "stability": -movement,
                "shorter": -row["reasoning"],
            }
        )
    return {
        "n": panel["n"],
        "ids": ["E" + str(x) for x in panel["ids"]],
        "available": len(rows),
        "correct": sum(r["ok"] for r in rows),
        "all": tally(comparisons(rows), ["cosine", "noRepeat", "stability", "shorter"]),
    }


def windows(logits, t):
    require(
        64 <= t <= len(logits)
        and logits.shape[1] == 4
        and np.isfinite(logits[t - 64 : t]).all(),
        "Incomplete history",
    )
    recent = logits[t - 32 : t].mean(0)
    previous = logits[t - 64 : t - 32].mean(0)
    return recent, recent - previous


def drift(logits, t, a, b):
    """The candidate pair is supplied by the endpoint. Neither window includes that endpoint."""
    require(a != b, "Identical letters")
    recent, velocity = windows(logits, t)
    return {
        "direction": float(velocity[a] - velocity[b]),
        "stability": -float(np.linalg.norm(center(velocity))),
        "recent": float(recent[a] - recent[b]),
    }


def decompose(h, w):
    """Orthogonal projection onto the null space of the centered four-letter head."""
    c = w - w.mean(0)
    _, s, basis = np.linalg.svd(c, full_matrices=False)
    require(s[2] > 1e-8 and s[3] < 1e-10, "Unexpected centered rank")
    visible = h @ c.T
    residual = h - (h @ basis[:3].T) @ basis[:3]
    require(np.max(np.abs(residual @ c.T)) < 1e-9, "Projection failed")
    return visible, residual


def ridge(x, y, query):
    """The penalty is the mean squared centered state norm. No held-out statistics."""
    x = x.reshape(-1, x.shape[-1])
    y = y.reshape(len(x), 4)
    a = x - x.mean(0)
    gram = a @ a.T
    penalty = np.trace(gram) / len(x)
    require(penalty > 0, "Empty direction")
    rows = a.T @ np.linalg.solve(gram + np.eye(len(x)) * penalty, y - y.mean(0))
    return y.mean(0) + (query - x.mean(0)) @ rows


def predict_history(visible, residual, history, i):
    train = np.arange(len(visible)) != i
    x, y = visible[train], history[train]
    base = ridge(x, y, visible[i])
    errors = y - ridge(x, y, x)
    result = {"scores": base, "prior": y.mean(0)}
    for key, labels in [("null", errors), ("shift", np.roll(errors, 1, axis=0))]:
        result[key] = base + ridge(residual[train], labels, residual[i])
    for order in permutations(range(len(x))):
        if all(j != k for j, k in enumerate(order)):
            result[order] = base + ridge(
                residual[train], errors[list(order)], residual[i]
            )
    return result


def hidden_screen(h, w, probes):
    visible, residual = decompose(h[:, GRID[1:]], w)
    history = np.stack([probes[:, :j].mean(1) for j in range(1, len(GRID))], axis=1)
    output = []
    for i in range(len(h)):
        predictions = predict_history(visible, residual, history, i)
        winners = probes[i, 1:-1].argmax(1)
        target = history[i]
        counts = {}
        for key, z in predictions.items():
            counts[key] = {
                "matches": sum(
                    rival(x, a) == rival(y, a)
                    for x, y, a in zip(z, target, winners, strict=True)
                ),
                "allExclusions": sum(
                    rival(x, a) == rival(y, a)
                    for x, y in zip(z, target, strict=True)
                    for a in range(4)
                ),
                "mse": round(float(np.mean((z - target) ** 2)), 6),
            }
        controls = [counts.pop(k) for k in list(counts) if isinstance(k, tuple)]
        require(len(controls) == 44, "Incomplete derangement set")
        counts["controlHistogram"] = [
            sum(r["matches"] == n for r in controls) for n in range(5)
        ]
        output.append(counts)
    return output


def development(w):
    # The frozen order restores the archive's anonymized slot. The key never enters drift.
    import sys

    require((ROOT / ".bench-cache/gpqa.zip").is_file(), "Local archive required")
    sys.path.insert(0, str(ROOT / "benchmark"))
    from efficiency import bank

    prompts, keys = bank("dev")
    dev = read("public/efficiency.json")["arms"][0]
    require(
        sha256(json.dumps(prompts).encode()).hexdigest() == dev["prompt"]
        and sha256(bytes(keys)).hexdigest() == dev["keys"],
        "Invalid order",
    )
    trajectories = read("public/trajectories.json")
    high_source = read("public/high.json")
    require(
        trajectories["promptSha256"] == high_source["promptSha256"]
        and trajectories["items"] == high_source["items"],
        "Mismatched development records",
    )
    data = trajectories["arms"][0]
    require(
        data["phi"] is None and data["sha256"] == dev["config"]["matrix"],
        "Expected Original",
    )
    with np.load(DENSE, allow_pickle=False) as cache:
        h = cache["h"]
        native = h @ w.T
    forced = []
    fields = ["direction", "stability", "recent", "gap"]
    groups = []
    for i, (scores, trace, key) in enumerate(
        zip(native, data["rows"], keys, strict=True)
    ):
        points = trace["points"]
        require(
            [p["t"] for p in points] == GRID + [trace["end"]]
            and trace["end"] == dev["rows"][i]["reasoning"] > 512,
            "Unaligned prefix",
        )
        probes = restore(points, key)
        forced.append(probes)
        observations = []
        checks = []
        for j, (t, z) in enumerate(zip(GRID[1:], probes[1:-1], strict=True), 1):
            a, b, c, _ = np.argsort(-z)
            require(z[a] > z[b] > z[c], "Ambiguous endpoint")
            signals = drift(scores, t, a, b)
            recent, velocity = windows(scores, t)
            # Direct checks never supply a terminal runner-up to the predictor.
            teacher = rival(probes[:j].mean(0), a)
            checks.append(
                {
                    "nextLeader": bool(velocity.argmax() == a),
                    "recentLeader": bool(recent.argmax() == a),
                    "candidate": bool(rival(velocity, a) == teacher),
                    "recentCandidate": bool(rival(recent, a) == teacher),
                    "nativeCandidate": bool(
                        rival(scores[GRID[:j]].mean(0), a) == teacher
                    ),
                    "top2": bool(b == teacher),
                }
            )
            observations.append(
                dict(ok=bool(a == key), gap=float(z[a] - z[b]), **signals)
            )
        groups.append(
            {
                "id": "dev-" + str(i + 1),
                "n": len(observations),
                "correct": sum(r["ok"] for r in observations),
                "all": tally(comparisons(observations), fields),
                "direct": {k: sum(r[k] for r in checks) for k in checks[0]},
            }
        )
    for group, results in zip(
        groups, hidden_screen(h, w, np.array(forced)), strict=True
    ):
        group["residual"] = results
    return groups


def audit():
    archive, _ = archive_tokens()
    w = weights()
    distances = np.linalg.norm(w[:, None] - w[None, :], axis=2)
    dpath, mpath = "benchmark/gpqa-scores.json", "benchmark/margin-scores.json"
    detail = read("benchmark/margin-detail.json")
    require(
        digest(dpath) == detail["diamondSource"] and digest(mpath) == detail["source"],
        "Changed score archive",
    )
    d, m = read(dpath), read(mpath)
    base, edits = d["runs"][0], m["runs"]
    require(
        base["phi"] is None
        and d["setup"]["idsSha256"] == m["setup"]["banks"]["diamond"]["ids"]
        and base["sha256"] == edits[3]["sha256"]
        and edits[3]["mode"] == "base"
        and edits[3]["split"] == "main"
        and m["setup"]["banks"]["main"]["ambiguous"] == [157],
        "Mismatched reference",
    )
    require(
        edits[0]["sha256"] == edits[4]["sha256"]
        and edits[0]["mode"] == edits[4]["mode"] == "contrast"
        and edits[0]["phi"] == edits[4]["phi"] == 294
        and (edits[0]["split"], edits[4]["split"]) == ("diamond", "main"),
        "Mismatched edit",
    )
    high_paths = {
        "short": "public/dimension-gpqa-final-v1.json",
        "long": "public/dimension-gpqa-focus-v1.json",
    }
    paths = [
        dpath,
        mpath,
        "benchmark/margin-detail.json",
        "benchmark/h33-plan-v1.json",
        "public/trajectories.json",
        "public/high.json",
        "public/efficiency.json",
        "research/screen/historical-rival-v1.json",
        "research/screen/historical_rival.py",
        "research/screen/sky.py",
        "research/screen/ceilings.py",
        "research/screen/stability.py",
        *high_paths.values(),
    ]
    return {
        "family": "answer-stability-v1",
        "split": "development",
        "archive": archive,
        "sources": {path: digest(path) for path in paths},
        "head": read("research/screen/historical-rival-v1.json")["head"],
        "exposed": [
            "Diamond 1–198",
            "Main 1–250",
            "H36 Short and Long",
            "dev-1 to dev-6",
        ],
        "extraReplayRequests": 0,
        "nativeMs": None,
        "nativeFixes": None,
        "off": {
            name: off(name, x["items"], y["items"], distances)
            for name, x, y in [
                ("diamond", base, edits[0]),
                ("main", edits[3], edits[4]),
            ]
        },
        "high": {
            name: high(read(path)["panels"][0]) for name, path in high_paths.items()
        },
        "grid": GRID[1:],
        "groups": development(w),
    }


if __name__ == "__main__":
    print(json.dumps(audit(), indent=2, allow_nan=False))
