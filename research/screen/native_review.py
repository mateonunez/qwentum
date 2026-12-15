"""Post-selection sensitivity of frozen schedules. No fitting or scoring keys."""

from collections import Counter

from .convergence_contract import PLAN, STATUSES, require


def unique_checks(tokens, first_difference):
    """Count speculation rounds up to a mismatch, stopping at the first possible tie.

    Only the *shared* prefix is needed. A draw at t+1 consumes the batch at t even
    on a rejection. A matched block of four also gets the normal fifth draw.
    """
    cap = PLAN["pilot"]["cap"]
    if first_difference is None:
        return None
    require(0 <= first_difference <= len(tokens) <= cap, "Bad divergence offset")
    t, checks = 8, 0
    while t < first_difference and t + 5 < cap:
        donors = [s for s in range(t - 4, -1, -1) if tokens[s] == tokens[t]]
        if not donors:
            t += 1
            continue
        length = 1
        while len(donors) > 1:
            longer = [s for s in donors if s >= length and tokens[s - length] == tokens[t - length]]
            if not longer:
                return {"checks": checks, "tieBeforeDifference": True}
            donors = longer
            length += 1
        checks += 1
        s = donors[0]
        for offset in range(1, 6):
            if t + offset == first_difference:
                return {"checks": checks, "tieBeforeDifference": False, "batchOffset": offset - 1}
            if offset == 5 or tokens[t + offset] != tokens[s + offset]:
                t += offset
                break
    return {"checks": checks, "tieBeforeDifference": False}


def schedule_sensitivity(points, targets):
    """Revisit exactly the targets selected on reset, without choosing replacement targets."""
    plan = PLAN["r2"]
    groups = range(PLAN["pilot"]["groups"])
    fixed = {(q, t) for q in groups for t in plan["fixed"]}
    arms = ["reset", plan["clone"], *(str(i) for i in plan["independentSeeds"])]
    grades = {}
    for point in points:
        key = point["point"]
        require(key in fixed and key not in grades, "Unexpected checkpoint")
        branches = {"reset": point["reset"], **point["branches"]}
        require(set(branches) == set(arms) and "reset" not in point["branches"], "Missing arm")
        grades[key] = {k: v["status"] for k, v in branches.items()}
        require(all(s in STATUSES for s in grades[key].values()), "Bad grade")
    require(len(grades) == plan["support"], "Incomplete calibration")

    def histogram(subset):
        hits = Counter(sum(v == "correct" for v in grades[p].values()) for p in subset)
        return [hits[i] for i in range(len(arms) + 1)]

    schedules = {}
    for name in ("H16", "H37", "H31"):
        require(len(targets[name]) == len(groups), "Wrong schedule length")
        selected = [(q, t) for q, t in enumerate(targets[name]) if t is not None]
        require(selected and all(p in grades for p in selected), "Unobserved schedule target")
        require(all(grades[p]["reset"] == "correct" for p in selected), "Unexpected reset result")
        counts = {}
        for arm in arms:
            tally = Counter(grades[p][arm] for p in selected)
            counts[arm] = {s: tally[s] for s in STATUSES}
        schedules[name] = {"selected": len(selected), "outcomes": counts, "agreement": histogram(selected)}
    return {
        "agreement": histogram(grades),
        "schedules": schedules,
        "sixCorrect": {
            arm: sum(
                all(grades.get((q, t), {}).get(arm) == "correct" for t in plan["fixed"]) for q in groups
            )
            for arm in arms
        },
    }
