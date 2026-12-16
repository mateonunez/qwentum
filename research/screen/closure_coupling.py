"""Local changes from coupling two categorical draws. Dev capture only, no outcomes inferred."""

import json
from collections import Counter
from itertools import groupby

import numpy as np

from .convergence import OUTPUT, STRIDE, q6
from .convergence_contract import PLAN, require, sha, stamp, support
from .native_receipts import CLOSE, DRAW, EOS, Reader
from .repair_direction import CLOCKS, STUDY
from .ud_draw_audit import quantiles

ARCHIVE = "7f7d2164c70b3303209470bdc6ef294f6e00f082ae4b3f25c276ae9323581b4a"
BANK = "5962aaa6f0ffe2ea347207b9de40e4fa5d40fab12c3537c93e45fb56ad855e79"
EDIT = "7226b81e16092a28b3b5da3c1321c89b6f02332419909a1b8a125962f8a85504"


def filtered(other, c):
    """Ordinary token rank indexes are shared. CLOSE occupies the last slot."""
    z = np.r_[np.asarray(other, dtype=float), c]
    require(np.isfinite(z).all() and np.all(np.diff(other) <= 0), "Unordered logits")
    order = np.argsort(-z, kind="stable")[:-1]
    mass = np.exp(z[order] - z[order[0]])
    n = 1 + int(np.searchsorted(mass.cumsum(), 0.95 * mass.sum()))
    law = np.zeros_like(z)
    law[order[:n]] = mass[:n] / mass[:n].sum()
    return law


def coupled(p, q):
    """Same sorted quantile, versus maximal agreement and independent residual draws."""
    require(
        p.shape == q.shape
        and p.ndim == 1
        and min(p.min(), q.min()) >= 0
        and abs(p.sum() - 1) < 1e-10
        and abs(q.sum() - 1) < 1e-10,
        "Bad categorical law",
    )

    def right(x):
        order = np.argsort(-x, kind="stable")
        ends = np.empty_like(x)
        ends[order] = x[order].cumsum()
        return ends

    a, b = right(p)[:, None], right(q)
    joint = np.maximum(0, np.minimum(a, b) - np.maximum(a - p[:, None], b - q))
    shared = np.minimum(p, q)
    diagonal = np.diag(shared)
    miss = (p - shared).sum()
    if miss > 0:
        diagonal += np.outer(p - shared, q - shared) / miss
    return joint, diagonal


def route(joint, continues):
    """The original draw survives unless the edit closes while Original continues."""
    moved = joint[:, -1] * continues
    result = joint.sum(axis=1) - moved
    result[-1] += moved.sum()
    return result, joint.diagonal() @ continues


def draw(law, u):
    order = np.argsort(-law, kind="stable")
    return order[np.searchsorted(law[order].cumsum(), u, side="left")]


def route_from_prefix(top, c, x, u):
    """The two intervals needed for P119. Requires sorted unfiltered ordinary logits, plus the same draw."""
    top = np.asarray(top, dtype=float)
    require(
        0 <= x <= len(top)
        and 0 <= u < 1
        and np.isfinite(c)
        and np.isfinite(top).all()
        and (top != c).all()
        and (np.diff(top) < 0).all(),
        "Missing or ambiguous ranks",
    )
    if x == len(top):
        return "original"
    scale = max(c, float(top[0]))
    sums = np.r_[0.0, np.cumsum(np.exp(top - scale))]
    pos = int(np.searchsorted(-top, -c))
    weight = np.exp(c - scale) if pos < len(top) else 0.0
    total = sums[len(top) - int(pos < len(top))] + weight
    retained = sums[pos] < 0.95 * total
    if not retained:
        weight = 0.0
    n = int(np.searchsorted(sums, 0.95 * total - weight))
    if retained:
        n = max(n, pos)
    bound = u * (sums[n] + weight)
    if retained and (bound > sums[pos] or pos == 0) and bound <= sums[pos] + weight:
        return "edit"
    if x < n:
        shift = weight if x >= pos else 0.0
        if (bound > sums[x] + shift or (x == 0 and shift == 0)) and bound <= sums[x + 1] + shift:
            return "shared"
    return "original"


def read_inputs():
    import ud_research as study

    folder = study.CACHE / "development" / PLAN["capture"]
    edit = folder / BANK / "H16.3.q6"
    packed = edit.read_bytes()
    require(len(packed) == STRIDE and sha(packed) == EDIT and not edit.is_symlink(), "Unbound edit")
    path = folder / "observations.npz"
    require(sha(path.read_bytes()) == PLAN["observations"], "Capture digest mismatch")
    with np.load(path, allow_pickle=False) as data:
        h, top, original, seq, sample = (data[k] for k in ("h", "top", "heads", "seq", "sample"))
    mask, _ = support(seq, sample, PLAN["r2"]["fixed"])
    # The edited distribution may include a rank absent from the recorded nucleus.
    # Check the two development end rows even when that rank's ID was not stored.
    shard = study.PROFILE["shards"][0]
    source = study.metal.HOME / shard["file"]
    require(source.stat().st_size == shard["bytes"] and not source.is_symlink(), "Missing output rows")
    endings = []
    with source.open("rb") as f:
        for i in (CLOSE, *EOS):
            f.seek(OUTPUT + i * STRIDE)
            endings.append(f.read(STRIDE))
    require(
        sha(b"".join(endings)) == "3cbfa14e628a1b3d4cb14cb5cccd4362a0bb58598cbc02d5576a970ee68522e1",
        "Changed output rows",
    )
    z = h.astype(float) @ np.stack([q6(r) for r in [*endings, packed]]).T
    require(np.max(np.abs(z[mask][:, [0, 2]] - original[mask][:, [0, 2]])) < 1.0e-4, "Unmatched projection")
    src = study.STUDY / STUDY
    receipts = [json.loads((src / f"calibration-{q}.json").read_bytes()) for q in range(6)]
    require(stamp(receipts) == ARCHIVE, "Calibration receipts changed")
    for group, receipt in enumerate(receipts):
        packet = (src / f"calibration-{group}.bin").read_bytes()
        require(
            sha(packet) == receipt["data"] and receipt["groupIndex"] == group and receipt["seed"] == 74112,
            "Packet mismatch",
        )
        reader = Reader(packet)
        for t in np.flatnonzero(mask[group]):
            i = group, t
            offset = reader.file.tell()
            token, _ = reader.draw()
            require(token == sample[i], "Original prefix mismatch")
            _, n, *row = DRAW.unpack_from(packet, offset)
            ids = np.array(row[:n])
            probs = np.array(row[20 : 20 + n], dtype=float)
            if t in PLAN["r2"]["fixed"]:
                reader.take(32)
            yield (
                group,
                t,
                top[i],
                float(original[i][0]),
                float(np.float32(z[i][3])),
                max(z[i][1:3]),
                ids,
                probs / probs.sum(),
                token,
            )


def survival(rows, defer):
    """Given the Original tokens, integrate route hazards over compatible draw intervals."""
    at_risk = 1.0
    edits = reads = 0.0
    for p, same, switch in rows:
        require(p > 0 and min(same, switch) >= 0 and same + switch <= p + 1.0e-12, "Ill-defined route")
        reads += at_risk
        edits += at_risk * switch / p
        at_risk *= max(0.0, 1 - switch / p) if defer else same / p
    return np.array([edits, 1 - edits - at_risk, at_risk, reads])


def displaced(rows, close_available, terminal):
    """Attribute the defer-minus-lock difference to the first ordinary mismatch, by CLOSE support."""
    future = np.array([0.0, float(terminal)])  # edit opportunities, dual reads until the capture boundary
    change = np.zeros((2, 2))
    for (p, same, switch), available in zip(reversed(rows), reversed(close_available), strict=True):
        require(p > 0 and min(same, switch) >= 0 and same + switch <= p + 1e-12, "Invalid joint mass")
        a, b = switch / p, same / p
        change *= b
        change[int(available)] += max(0.0, 1 - a - b) * future
        future = [a, 1.0] + (1 - a) * future
    return change


def analyze(source, offset, *, audit=None):
    u = quantiles(513)
    counts = Counter({"lockEdit": 0, "deferEdit": 0, "deferOnFullCheckpoint": 0})
    all_local = []
    shared_local = []
    max_error = 0.0
    expected = np.zeros((2, 2, 4))
    gains = []
    intervals = Counter()
    for _, records in groupby(source, lambda row: row[0]):
        histories = [[], []]
        available, observed = [], []
        x = None
        selected = [False, False]
        counts["groups"] += 1
        for _, t, top, c, d, end_score, ids, prob, token in records:
            require(x != 20, "Past the supported end")
            p = filtered(top, c)
            edit = float(np.float32(d + offset))
            q = filtered(top, edit)
            n_retained = np.count_nonzero(q[:-1])
            require(n_retained == 0 or end_score + 1.0e-4 < top[n_retained - 1], "Potential edited end token")
            rank = np.argsort(-p, kind="stable")[: len(ids)]
            require(
                np.count_nonzero(p) == len(ids) and np.array_equal(rank == 20, ids == CLOSE), "Support drift"
            )
            require(not np.isin(ids, EOS).any(), "Original end tokens require explicit masking")
            require(
                np.count_nonzero(top == c) == 0
                and not np.any(top.astype(float) == edit)
                and np.all(np.diff(top[: max(len(ids), np.count_nonzero(q))]) < 0),
                "Unresolved rank tie",
            )
            max_error = max(max_error, float(np.max(abs(prob - p[rank]))))
            x, y = draw(p, u[t]), draw(q, u[t])
            require(ids[np.where(rank == x)[0][0]] == token and p[x] > 0, "Seed mismatch")
            counts["parity"] += 1
            event = route_from_prefix(top, edit, x, u[t])
            target = "original" if x == 20 else "shared" if x == y else "edit" if y == 20 else "original"
            require(event == target, "Interval classifier differs from the two laws")
            intervals[event] += 1
            intervals["neverEntersTopK"] += int(edit < top[-1])
            intervals["retained"] += int(q[-1] > 0)
            keep = np.arange(len(p)) != 20
            joint = coupled(p, q)
            (left, active), (right, ceiling) = [route(j, keep) for j in joint]
            local = [left[-1] - max(p[-1], q[-1]), np.linalg.norm(left - right, 1) / 2, ceiling - active]
            all_local.append(local)
            if not selected[0]:
                shared_local.append(local)
                if audit is not None and not p[-1] and not q[-1] and np.count_nonzero(p) != n_retained:
                    require(edit > c, "Expected a raised, excluded CLOSE")
                    audit["events"].append((*absent_close(p, q), x != y))
            if audit is not None and x != 20:
                available.append(max(p[-1], q[-1]) > 0)
                observed.append((1.0, float(x == y), float(y == 20)))
            for history, j in zip(histories, joint, strict=True):
                if x != 20:
                    history.append((p[x], j[x, x], j[x, -1]))
            # The proposed deferral ignores uncommitted alternate tokens other than CLOSE.
            for k, mode in enumerate(("lock", "defer")):
                if selected[k]:
                    continue
                counts[mode + "Reads"] += 1
                if x == 20 or (x != y and (k == 0 or y == 20)):
                    selected[k] = True
                    if k == 1 and x != 20 and y == 20 and t in CLOCKS:
                        counts["deferOnFullCheckpoint"] += 1
                    counts[mode + ("OriginalEnd" if x == 20 else "Edit" if y == 20 else "Mismatch")] += 1
        if audit is not None:
            for h, history in enumerate([*histories, observed]):
                audit["change"][h] += displaced(history, available, x == 20)
        gains.append(survival(histories[0], True)[0] - survival(histories[0], False)[0])
        for h, history in enumerate(histories):
            for k in (0, 1):
                out = survival(history, bool(k))
                if x == 20:
                    # Common end of the conditioned path takes one final dual read.
                    out += np.array([0, out[2], -out[2], out[2]])
                expected[h, k] += out
        for k, mode in enumerate(("lock", "defer")):
            counts[mode + "Censored"] += int(not selected[k])
    require(max_error < 1.0e-6 and counts["parity"] == 3020 and counts["groups"] == 6, "Replay drift")
    if audit is not None:
        forward = (expected[:, 1] - expected[:, 0])[:, [0, 3]]
        observed_delta = [counts["defer" + k] - counts["lock" + k] for k in ("Edit", "Reads")]
        delta = audit["change"].sum(axis=1) - np.vstack([forward, observed_delta])
        require(np.max(np.abs(delta)) < 1e-8, "Forward and backward accounting disagree")

    def stats(table):
        z = np.array(table)
        return {
            "reads": len(z),
            "aboveBoth": int(sum(z[:, 0] > 1.0e-10)),
            "changedLaw": int(sum(z[:, 1] > 1.0e-10)),
            "moreAgreement": int(sum(z[:, 2] > 1.0e-10)),
            "maxTV": round(float(z[:, 1].max()), 8),
            "maxAgreementGain": round(float(z[:, 2].max()), 8),
        }

    expected[abs(expected) < 1.0e-10] = 0
    return {
        "rankCheck": dict(intervals),
        "maxKernelError": max_error,
        "gainDroppingBest": round(float(sum(gains) - max(gains)), 7),
        "all": stats(all_local),
        "shared": stats(shared_local),
        "reconstructed": dict(counts),
        "conditional": expected.round(7).tolist(),
    }


def absent_close(p, q):
    """Audit the special case where a raised, excluded CLOSE expands the ordinary nucleus."""
    r = np.count_nonzero(p)
    require(p[-1] == q[-1] == 0 and np.count_nonzero(q) == r + 1, "Expected one extra ordinary token")
    eps = q[r]
    ratio = p[:r].cumsum().sum()
    common, maximal = coupled(p, q)
    require(
        0 < eps <= 0.05 + 1e-12
        and abs(1 - maximal.trace() - eps) < 1e-10
        and abs(1 - common.trace() - eps * ratio) < 1e-10,
        "Tail displacement mismatch",
    )
    return eps, eps * ratio, ratio


def audit_tail():
    """Optional analytical appendix. Keep the primary report and its denominator unchanged."""
    raw = list(read_inputs())
    for offset in (0, -0.0001, 0.0001):
        audit = {"events": [], "change": np.zeros((3, 2, 2))}
        obs = analyze(raw, offset, audit=audit)
        events = audit["events"]
        require(events, "No supported change in the ordinary nucleus")
        maximal, common, ratio, split = np.asarray(events).T
        print(
            offset,
            obs["shared"]["reads"],
            len(events),
            int(split.sum()),
            *np.round([maximal.mean(), common.mean(), ratio.max()], 8),
        )
        for label, totals in zip(("common", "maximal", "reconstructed"), audit["change"], strict=True):
            print(label, "excluded / available", totals.round(6).tolist())


def replay():
    raw = list(read_inputs())
    p = np.array([0.50, 0.30, 0.20])
    q = np.array([0.40, 0.24, 0.36])
    toy = [route(j, np.array([1, 1, 0]))[0] for j in coupled(p, q)]
    return {
        "revision": "closure-coupling.v1",
        "policy": "defer-ordinary.v1",
        "implementation": "rank-routing.v1",
        "study": STUDY,
        "development": True,
        "packets": ARCHIVE,
        "observations": PLAN["observations"],
        "edit": EDIT,
        "toyExpectedReward": [round(float(x @ [1, 0, 0.5]), 6) for x in (p, *toy)],
        "conditionalAxes": [
            ["sameQuantile", "maximal"],
            ["lock", "defer"],
            ["editedClose", "original", "censored", "dualReads"],
        ],
        "offsets": {str(x): analyze(raw, x) for x in (0, -0.0001, 0.0001)},
    }


if __name__ == "__main__":
    print(json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False))
