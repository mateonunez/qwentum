"""P118 scoring and calibration checks. Never invokes a sampler, a model or a scheduler."""

import hashlib
import json
from collections import Counter
from pathlib import Path

import numpy as np


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def stamp(data):
    return sha(json.dumps(data, sort_keys=True, separators=(",", ":")).encode())


HERE = Path(__file__).parent
PLAN_BYTES = (HERE / "convergence-plan-v1.json").read_bytes()
PLAN = json.loads(PLAN_BYTES)
RULE = PLAN["trigger"]
STATUSES = ("correct", "wrong", "invalid", "unfinished")


def support(seq, sample, fixed):
    """h[t] sees x[:t]. A replacement at t cannot enter that state's inputs."""
    require(seq.ndim == 2 and seq.shape == sample.shape, "Trace shape")
    replaced = seq != sample
    last = np.where(replaced.any(axis=1), replaced.argmax(axis=1), seq.shape[1] - 1)
    available = np.arange(seq.shape[1])[None, :] <= last[:, None]
    return available, available[:, fixed]


def masked_features(h, available, fixed, targets):
    """Mask unsupported targets and remove post-intervention states before computing means."""
    require(h.shape[:-1] == available.shape and available.dtype == bool, "Prefix shape")
    require(np.isfinite(h[available]).all() and len(targets) == len(h), "Invalid capture")
    early, late = h[:, :80][available[:, :80]], h[:, 80:][available[:, 80:]]
    require(len(early) and len(late), "Missing feature window")
    labels = []
    for mask, group in zip(available[:, fixed], targets, strict=True):
        row = [value if ok else None for ok, value in zip(mask, group, strict=True)]
        require(all(v in STATUSES for v, ok in zip(row, mask, strict=True) if ok), "Missing target")
        labels.append(row)
    return early.mean(axis=0, dtype=np.float64), late.mean(axis=0, dtype=np.float64), labels


def output_plane(rows, random=False):
    """Center four decoded A–D rows. The random control preserves their pairwise Gram matrix."""
    require(rows.ndim == 2 and len(rows) == 4 and np.isfinite(rows).all(), "Bad score rows")
    w = rows.astype(float) - rows.astype(float).mean(axis=0)
    _, s, axes = np.linalg.svd(w, full_matrices=False)
    rank = int(np.sum(s > s[0] * 1e-10))
    require(rank == RULE["rank"], "Unexpected option rank")
    basis = axes[:rank].T
    if random:
        rng = np.random.default_rng(RULE["controlSeed"])
        q, _ = np.linalg.qr(rng.standard_normal(basis.shape), mode="reduced")
        w, basis = (w @ basis) @ q.T, q
    return w, basis


def signal(prefix, plane):
    """Accept ONLY already observed states through h[t]. No branch, future or grade input."""
    n = RULE["window"]
    require(len(prefix) >= 2 * n, "Two complete windows required")
    x = prefix[-2 * n :].astype(float)
    require(np.isfinite(x).all(), "Nonfinite state")
    w, basis = plane
    a, b = x[:n].mean(axis=0), x[n:].mean(axis=0)
    z, y = w @ a, w @ b
    d = b - a
    perp = d - basis @ (basis.T @ d)
    scale = (np.linalg.norm(a) + np.linalg.norm(b)) / 2
    rms = float(np.sqrt(np.mean((z - y) ** 2)))
    residual = float(np.linalg.norm(perp) / scale) if scale > 0 else None
    unique = all(np.count_nonzero(row == row.max()) == 1 for row in (z, y))
    quiet = bool(unique and z.argmax() == y.argmax() and rms <= RULE["maxCenteredRms"])
    mass = np.exp(y - y.max())
    return {
        "quiet": quiet,
        "freeze": quiet and residual is not None and residual >= RULE["minOrthogonalRatio"],
        "rms": rms,
        "residual": residual,
        "margin": float(y.max() - np.sort(y)[-2]),
        "confidence": float(mass.max() / mass.sum()),
    }


def first_hit(reads, policy):
    """Selection stops at the first qualifying read. Never backfill from a future success."""
    require(policy in ("freeze", "quiet", "random"), "Unknown policy")
    for t in PLAN["pilot"]["checkpoints"]:
        if t not in reads:
            return None
        if reads[t][policy]:
            return t
    return None


def matched_schedule(streams, counts, policy):
    """Retrospective coverage control only. At t, rank eligible groups using their prefix at t."""
    require(policy in ("time", "confidence", "margin"), "Bad comparator")
    selected = [None] * len(streams)
    for t, n in zip(PLAN["pilot"]["checkpoints"], counts, strict=True):
        require(type(n) is int and n >= 0, "Invalid quota")
        pool = [i for i, reads in enumerate(streams) if t in reads and selected[i] is None]
        if len(pool) < n:
            return None

        def rank(i, t=t):
            value = 0 if policy == "time" else streams[i][t][policy]
            return -value, stamp([RULE["controlSeed"], i])

        for i in sorted(pool, key=rank)[:n]:
            selected[i] = t
    return selected


def paired(rows):
    """Rows hold an opaque, canonical option or None and the independently supplied strict outcome.

    Semantics require an explicit unambiguous option and identical option identity. A key is used
    here for evaluation only. Unknown semantic observations stay in the all-outcome denominator.
    """
    counts = Counter()
    for before, after, key in rows:
        require(before["status"] in STATUSES and after["status"] in STATUSES, "Missing grade")
        require(before["mapping"] and before["mapping"] == after["mapping"], "Unaligned options")
        require(key is not None, "Missing reference option")
        a, b = before["option"], after["option"]
        for item in (before, after):
            if item["status"] in ("correct", "wrong") and item["option"] is not None:
                require((item["option"] == key) == (item["status"] == "correct"), "Grade conflict")
        counts["all"] += 1
        counts["originalCorrect"] += before["status"] == "correct"
        counts["correctAgreement"] += before["status"] == "correct" and a == b == key
        counts["unknownOnCorrect"] += before["status"] == "correct" and (a is None or b is None)
        counts["semanticCorrect"] += b == key
        counts["semanticWrong"] += b is not None and b != key
        counts["unknown"] += b is None
        counts["stableWrong"] += a is not None and a == b and a != key
        counts["rescuedByContinuing"] += b is not None and b != key and a == key
        counts["strictLost"] += before["status"] == "correct" and after["status"] != "correct"
        counts["strictGained"] += after["status"] == "correct" and before["status"] != "correct"
        counts[after["status"]] += 1
    if not counts:
        return None
    return {**counts, **{s: counts[s] for s in STATUSES}}


def restoration(receipts, required):
    """Check actual paired receipts before branch comparisons. Missing evidence cannot pass."""
    if not receipts:
        return "missing"
    names = ("cache", "tokens", "stop", "sampler", "filtered")
    seen = set()
    for row in receipts:
        point = row["point"]
        require(point in required and point not in seen, "Unexpected calibration receipt")
        seen.add(point)
        if row.get("drawAfterClose") != point[1] + 1:
            return "mismatch"
        for key in names:
            ref = row["uninterrupted"].get(key)
            if not ref or row["restored"].get(key) != ref:
                return "mismatch"
    return "matched" if seen == required else "incomplete"


def calibration_comparison(receipts, required):
    """Consume matched, independently verified r2 records only. One row per supported prefix."""
    result = restoration(receipts, required)
    if result != "matched":
        return {"restore": result, "cloneAfterDraw": None, "independent": None}
    r2 = PLAN["r2"]
    keys = [r2["clone"], *(str(seed) for seed in r2["independentSeeds"])]
    comparison = {}
    for name in keys:
        changed = flips = truncated = 0
        for row in receipts:
            a, b = row["reset"], row["branches"][name]
            for v in (a, b):
                require(
                    v["cap"] == r2["branchCap"]
                    and v["firstHash"]
                    and v["distribution"]
                    and v["status"] in STATUSES
                    and type(v["truncated"]) is bool,
                    "Incomplete branch",
                )
            require(
                a["distribution"] == b["distribution"] and a["seed"] == r2["resetSeed"] and a["draw"] == 0,
                "Different initial distribution",
            )
            clone = name == r2["clone"]
            require(
                b["draw"] == (row["drawAfterClose"] if clone else 0)
                and b["seed"] == (a["seed"] if clone else int(name)),
                "Wrong sampler position",
            )
            changed += a["firstHash"] != b["firstHash"]
            flips += a["status"] != b["status"]
            truncated += b["truncated"]
        comparison[name] = {
            "paired": len(receipts),
            "changedFirst": changed,
            "changedStatus": flips,
            "truncated": truncated,
        }
    clone = comparison.pop(r2["clone"])
    return {"restore": result, "cloneAfterDraw": clone, "independent": comparison}


def pilot_score(traces, policy="freeze"):
    """Score only complete, externally authenticated development panels in shadow mode.

    The return has no promotion path. Caller supplies a resolved canonical option (or None),
    separately graded status, matched prefix digests, and prior eligibility reads. Deployment
    time cannot be estimated from the cost of collecting multiple disposable branches.
    """
    pilot = PLAN["pilot"]
    expected = {(q, s) for q in range(pilot["groups"]) for s in pilot["seeds"]}
    if not traces:
        return None
    require(
        len(traces) == len(expected) and {(r["group"], r["seed"]) for r in traces} == expected,
        "Incomplete development clusters",
    )
    traces = sorted(traces, key=lambda row: (row["group"], row["seed"]))
    streams = [row["reads"] for row in traces]
    if policy in ("time", "margin", "confidence"):
        quotas = Counter(first_hit(reads, "freeze") for reads in streams)
        exits = matched_schedule(streams, [quotas[t] for t in pilot["checkpoints"]], policy)
        if exits is None:
            return None
    else:
        exits = [first_hit(reads, policy) for reads in streams]
    comparisons, triggered, ceiling, reached, saved = [], [], 0, 0, 0
    saved_reasoning = 0
    branches = {t: [] for t in pilot["checkpoints"]}
    delta = [0] * pilot["groups"]
    for row, t in zip(traces, exits, strict=True):
        baseline = row["original"]
        # Eligibility is causal. Validate alignment, reach and grades only after choosing the first hit.
        points = {k for k in pilot["checkpoints"] if k <= baseline["reasoning"]}
        require(points == set(row["branches"]) == set(row["reads"]), "Missing or unreachable probe")
        for k, branch in row["branches"].items():
            require(
                branch["prefix"]
                and branch["prefix"] == row["prefixes"][k]
                and branch["draw"] == k + 1
                and branch["mapping"] == baseline["mapping"],
                "Branch misalignment",
            )
            require(
                branch["status"] in STATUSES and branch["reasoning"] == k and branch["emitted"] > k,
                "Missing forced CLOSE",
            )
            branches[k].append((baseline, branch, row["key"]))
        for trial in [baseline, *row["branches"].values()]:
            require(
                0 <= trial["reasoning"] <= trial["emitted"] <= trial["cap"] == pilot["cap"], "Budget mismatch"
            )
        reached += len(points)
        ceiling += any(b["status"] == "correct" for b in row["branches"].values())
        answer = baseline if t is None else row["branches"][t]
        comparison = baseline, answer, row["key"]
        comparisons.append(comparison)
        if t is not None:
            triggered.append(comparison)
        saving = baseline["emitted"] - answer["emitted"]
        saved_reasoning += baseline["reasoning"] - answer["reasoning"]
        delta[row["group"]] += saving
        saved += saving
    return {
        "pairs": paired(comparisons),
        "triggered": paired(triggered),
        "reached": reached,
        "missing": len(traces) * len(pilot["checkpoints"]) - reached,
        "oracleWithCorrectBranch": ceiling,
        "byCheckpoint": {
            k: {"pairs": paired(v), "missing": len(traces) - len(v)} for k, v in branches.items()
        },
        "savedEmitted": saved,
        "savedReasoning": saved_reasoning,
        "withoutBest": saved - max(delta),
        "nativeSeconds": None,
        "eligible": False,
    }
