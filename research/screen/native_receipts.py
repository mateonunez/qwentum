"""Parse private records from ud_research.cpp. Decisions use the prefix only."""

import io
import struct
from collections import Counter

import numpy as np

from . import convergence_contract as contract
from .convergence_contract import PLAN, require, sha, stamp
from .ud_draw_audit import TOLERANCE, lower_edge, quantiles

CLOSE, EOS, VOCAB = 248069, (248044, 248046), 248320
CAP = PLAN["pilot"]["cap"]
DRAW = struct.Struct("<ii20i20f")
HEADER = struct.Struct("<id")
ARMS = ("reset", PLAN["r2"]["clone"], *(str(i) for i in PLAN["r2"]["independentSeeds"]))


class Reader:
    def __init__(self, packet):
        self.file = io.BytesIO(packet)
        n, self.seconds = HEADER.unpack(self.take(HEADER.size))
        require(n == len(packet) - HEADER.size and 0 < self.seconds < 3600, "Invalid native frame")

    def take(self, n):
        value = self.file.read(n)
        require(len(value) == n, "Truncated native frame")
        return value

    def finish(self):
        require(not self.file.read(1), "Unexpected native output")

    def token(self):
        token = int.from_bytes(self.take(4), "little")
        require(token < VOCAB, "Invalid token")
        return token

    def draw(self):
        payload = self.take(DRAW.size)
        token, size, *support = DRAW.unpack(payload)
        ids, probs = support[:size], support[20 : 20 + size]
        require(
            0 < size <= 20
            and len(set(ids)) == size
            and token in ids
            and min(ids) >= 0
            and max(ids) < VOCAB
            and all(0 < p <= 1 for p in probs)
            and abs(sum(probs) - 1) < 1e-5,
            "Incomplete filtered distribution",
        )
        return token, sha(payload[4:])

    def branch(self, cap, diagnostic):
        raw = self.take(16)
        require(np.isfinite(np.frombuffer(raw, "<f4")).all(), "Bad A-D scores")
        ids, support = [], []
        for i in range(cap):
            if diagnostic or i == 0:
                x, filtered = self.draw()
                support.append(filtered)
            else:
                x = self.token()
            ids.append(x)
            if x in EOS:
                break
        return ids, raw, support


def calibration(packet, group, expected, checkpoints, classify):
    """Compare two complete trajectories before interpreting any branch grades."""
    stream = Reader(packet)
    controls, caches, probes = [], {}, []
    for restored in (False, True):
        tokens, filtered = [], []
        for t in range(517):
            x, support = stream.draw()
            tokens.append(x)
            filtered.append(support)
            if t in checkpoints:
                cache = stream.take(32).hex()
                if restored:
                    require(caches.get(t) == cache, "Control and restored cache differ")
                    arms = [stream.branch(PLAN["r2"]["branchCap"], True) for _ in ARMS]
                    probes.append((t, arms))
                else:
                    caches[t] = cache
            if x in (*EOS, CLOSE):
                break
        require(tokens[: len(expected)] == expected, "Original r1 prefix changed")
        controls.append(
            {
                "tokens": stamp(tokens),
                "filtered": stamp(filtered),
                "stop": stamp([len(tokens), tokens[-1]]),
                "sampler": stamp([74112, len(tokens), filtered]),
            }
        )
    stream.finish()
    require(controls[0] == controls[1] and set(caches) == set(checkpoints), "Restoration parity failed")
    results = []
    for t, arms in probes:
        anchor, details = checkpoints[t], {}
        require(arms[0][0] == anchor["ids"], "Reset did not reproduce r1")
        require(all(letters == arms[0][1] for _, letters, _ in arms), "Post-CLOSE scores changed")
        for arm, (ids, letters, filters) in zip(ARMS, arms, strict=True):
            seed = 74112 if arm in ARMS[:2] else int(arm)
            details[arm] = {
                "seed": seed,
                "draw": t + 1 if arm == ARMS[1] else 0,
                "cap": 8,
                "status": classify([CLOSE] + ids),
                "firstHash": stamp(ids[0]),
                "distribution": filters[0],
                "truncated": ids[-1] not in EOS,
                "sequence": stamp(ids),
            }
        require(details["reset"]["status"] == anchor["status"], "Reset grade drift")
        letter = anchor["ids"][0] - 32
        direct = 0 <= letter < 4
        quantile = quantiles(t + 2)
        edge = lower_edge(np.frombuffer(arms[0][1], "<f4"), letter, quantile[0]) if direct else None
        predicted = direct and bool(quantile[t + 1] + TOLERANCE < edge)
        results.append(
            {
                "point": (group, t),
                "direct": direct,
                "predicted": predicted,
                "drawAfterClose": t + 1,
                "uninterrupted": dict(controls[0], cache=caches[t]),
                "restored": dict(controls[1], cache=caches[t]),
                "reset": details.pop("reset"),
                "branches": details,
            }
        )
    return results


def calibration_report(all_points, required):
    result = contract.calibration_comparison(all_points, required)
    require(
        result["restore"] == "matched" and len(all_points) == PLAN["r2"]["support"], "Calibration incomplete"
    )

    def row(record, arm):
        return record["reset"] if arm == "reset" else record["branches"][arm]

    def changed(r):
        return row(r, "reset")["firstHash"] != row(r, ARMS[1])["firstHash"]

    summary = {}
    for arm in ARMS:
        counts = Counter(row(r, arm)["status"] for r in all_points)
        summary[arm] = dict(
            **{s: counts[s] for s in contract.STATUSES},
            lost=sum(
                r["reset"]["status"] == "correct" and row(r, arm)["status"] != "correct" for r in all_points
            ),
            gained=sum(
                r["reset"]["status"] != "correct" and row(r, arm)["status"] == "correct" for r in all_points
            ),
            truncated=sum(row(r, arm)["truncated"] for r in all_points),
        )
    return dict(
        **result,
        outcomes=summary,
        receipt=stamp(all_points),
        direct=sum(r["direct"] for r in all_points),
        changedDirect=sum(changed(r) for r in all_points if r["direct"]),
        predicted=sum(r["predicted"] for r in all_points),
        confirmed=sum(changed(r) for r in all_points if r["predicted"]),
        changedStatusPredicted=sum(
            row(r, "reset")["status"] != row(r, ARMS[1])["status"] for r in all_points if r["predicted"]
        ),
        stableStatus=sum(len({row(r, a)["status"] for a in ARMS}) == 1 for r in all_points),
    )


def pilot(packet, group, seed, prompt, key, planes, classify, semantic, check_loop):
    """Collect all reached branches. Fix decisions before decoding text or scoring any answers."""
    stream = Reader(packet)
    reads, prefixes, probes, tokens = {}, {}, {}, []
    closed = False
    for t in range(CAP):
        x = stream.token()
        if not closed and t in PLAN["pilot"]["checkpoints"]:
            cache = stream.take(32).hex()
            window = np.frombuffer(stream.take(32 * 2048 * 4), "<f4").reshape(32, 2048)
            point = contract.signal(window, planes[0])
            point["random"] = contract.signal(window, planes[1])["freeze"]
            reads[t] = point
            prefixes[t] = stamp([prompt, tokens, cache])
            ids, _, _ = stream.branch(CAP - t - 1, False)
            probes[t] = tokens + [CLOSE] + ids
        tokens.append(x)
        if x == CLOSE:
            closed = True
        if x in EOS:
            break
    stream.finish()
    first = contract.first_hit(reads, "freeze")

    def grade(ids):
        end = ids.index(CLOSE) if CLOSE in ids else len(ids)
        check_loop(ids[:end])
        return {
            "mapping": prompt,
            "option": semantic(ids),
            "status": classify(ids),
            "cap": CAP,
            "emitted": len(ids),
            "reasoning": end,
            "sequence": stamp(ids),
        }

    branches = {t: dict(grade(ids), prefix=prefixes[t], draw=t + 1) for t, ids in probes.items()}
    return {
        "group": group,
        "seed": seed,
        "reads": reads,
        "first": first,
        "prefixes": prefixes,
        "original": grade(tokens),
        "branches": branches,
        "key": key,
        "seconds": stream.seconds,
    }


def pilot_report(rows):
    require(rows, "No development data")
    primary = contract.pilot_score(rows)
    policies = {}
    for name in ("freeze", "quiet", "random", "time", "confidence", "margin"):
        score = primary if name == "freeze" else contract.pilot_score(rows, name)
        policies[name] = (
            {k: score[k] for k in ("pairs", "triggered", "savedEmitted", "savedReasoning", "withoutBest")}
            if score
            else None
        )
    status = Counter(r["original"]["status"] for r in rows)
    first = Counter(r["first"] for r in rows)
    return {
        "original": {k: status[k] for k in contract.STATUSES},
        "emitted": sum(r["original"]["emitted"] for r in rows),
        "reasoning": sum(r["original"]["reasoning"] for r in rows),
        "policies": policies,
        "perStep": {str(t): values for t, values in primary["byCheckpoint"].items()},
        "reached": primary["reached"],
        "missing": primary["missing"],
        "oracle": primary["oracleWithCorrectBranch"],
        "sameWithoutMotion": sum(r["first"] == contract.first_hit(r["reads"], "quiet") for r in rows),
        "first": [first[t] for t in PLAN["pilot"]["checkpoints"]],
        "groups": PLAN["pilot"]["groups"],
        "clusterDrop": [
            sum(
                r["original"]["emitted"] - r["branches"][r["first"]]["emitted"]
                for r in rows
                if r["group"] != q and r["first"] is not None
            )
            for q in range(PLAN["pilot"]["groups"])
        ],
        "collectionSeconds": round(sum(r["seconds"] for r in rows), 3),
        "nativeSavings": None,
        "eligible": False,
    }


def exact(packet):
    stream = Reader(packet)
    n = stream.token()
    require(0 < n <= CAP, "Invalid exact length")
    tokens = [stream.token() for _ in range(n)]
    matches = list(struct.unpack("<5i", stream.take(20)))
    stream.finish()
    require(not set(tokens[:-1]).intersection(EOS) and (tokens[-1] in EOS or n == CAP), "Missing termination")
    require(
        min(matches) >= 0 and sum((i + 1) * v for i, v in enumerate(matches)) <= n,
        "Invalid speculation accounting",
    )
    return tokens, {
        "count": n,
        "histogram": matches,
        "seconds": round(stream.seconds, 6),
        "sequence": stamp(tokens),
    }
