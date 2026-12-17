"""Prepare or inspect a reviewed question panel without moving the pilot's parent."""
import argparse
from collections import defaultdict
import json
import os
from pathlib import Path
import tempfile

import ud_clock_pilot as pilot
import ud_clocks as u
from transfer import check, sha, stamp
from transfer_night import read

# Hash of the sorted stem digests marked hold, review or separate in the first blind review.
RETIREMENT = "f504a4db6012488d03478d6aa27ce4cd9fe223a2248507aa5a293730735cfd8c"


def retirements(review):
    retired = review["retired"]
    check(len(retired) == len(set(retired)) == 54 and stamp(sorted(retired)) == RETIREMENT,
          "Different retirement list")
    return set(retired)


def refill(parent, retired, cleared, selection):
    """Keep the original slot, subject and phase. Use the next eligible hash, never a score."""
    earlier = {r["group"] for phase in u.PHASES for r in parent[phase]}
    check(retired and retired <= earlier and not earlier & cleared, "Invalid replacement scope")
    available = {r["group"]: r for p in u.PHASES for r in selection["groups"][p]}
    added = set(available) - earlier
    check(earlier - set(available) == retired and len(added) == len(retired) and added <= cleared,
          "Unexpected or unreviewed replacement")
    queues = defaultdict(list)
    for key in sorted(added, key=lambda g: sha((u.SPEC["id"] + "/" + g).encode()), reverse=True):
        queues[available[key]["subject"]].append(available[key])
    groups = {phase: [] for phase in u.PHASES}
    for phase in u.PHASES:
        for row in parent[phase]:
            if row["group"] in retired:
                check(queues[row["subject"]], "Replacement subject mismatch")
                row = queues[row["subject"]].pop()
            groups[phase].append(row)
    return groups


def rebuild(parent, seal, packet, review):
    retired = retirements(review)
    check(review["parent"] == seal == packet["parent"] and review["pilot"] == packet["seal"] and
          packet["seal"] == stamp({k: v for k, v in packet.items() if k != "seal"}), "Stale review")
    history, reserved = u.pool.archive()
    sources = {s: u.pool.subject(s, u.BASE / "sources") for s in u.SPEC["sources"]}
    quota = u.SPEC["eachPhasePerSubject"]
    expanded = u.pool.select(sources, history, reserved, quota + 1)
    check(packet["groups"] == pilot.extra_groups(parent, expanded), "Pilot groups changed")
    held = {r["group"] for r in packet["groups"]}
    original = {r["group"] for phase in u.PHASES for r in parent[phase]}
    reviewed = review["reviews"]
    universe = {u.fresh_pool.group(r["question"]) for rows in sources.values() for r in rows}
    check(set(reviewed) <= universe - original - held - set(expanded["excluded"]) and
          all(isinstance(v, list) and len(v) == 3 and all(type(b) is bool for b in v)
              for v in reviewed.values()), "Invalid blind review")
    cleared = {g for g, flags in reviewed.items() if all(flags)}
    blocked = held | retired | (set(reviewed) - cleared)
    selection = u.pool.select(sources, history, reserved | blocked, quota)
    groups = refill(parent, retired, cleared, selection)
    chosen = {r["group"] for p in u.PHASES for r in groups[p]}
    # Reserve unused reviewed items too. The eligible counts describe the pool before reservation.
    selection.update(groups=groups, excluded=sorted(set(selection["excluded"]) | (cleared - chosen)))
    bank = u.prompts(groups)[1]
    plan = u.manifest(selection, bank, parent["design"]["picked"], parent["design"]["revision"] + 1, seal)
    check(not {r["seed"] for p in u.PHASES for r in plan[p]} & {r["seed"] for r in packet["groups"]},
          "Pilot seed collision")
    for claim in plan["claims"]:
        claim["revision"] += "-reviewed"
    plan["design"]["panelReview"] = dict(digest=stamp(review), pilot=packet["seal"], retired=RETIREMENT,
                                         implementation=sha(Path(__file__).read_bytes()),
                                         reviewed=len(reviewed), replaced=len(retired))
    return plan


def panel(review_path=None):
    parent, seal = u.inspect()
    base = u.private(u.BASE / f"r{parent['design']['revision']}")
    packet = read(u.private(u.private(base / "pilot") / "plan.json"))
    # A roster revision would invalidate a paused pilot. Stage the new panel alongside it.
    target = base / "reviewed"
    if review_path is not None:
        u.unused(u.BASE)
        u.unused(u.PRIOR)
        check(not target.exists() and not target.is_symlink(), "Panel already prepared")
        review = read(u.private(review_path.absolute()))
    else:
        review = read(u.private(u.private(target) / "selection.json"))
    plan = rebuild(parent, seal, packet, review)
    if review_path is not None:
        with tempfile.TemporaryDirectory(dir=base) as tmp:
            path = u.private(Path(tmp) / "panel", True)
            u.runner.save(path / "selection.json", review)
            u.runner.save(path / "plan.json", plan)
            u.runner.save(path / "seal.json", dict(seal=u.freeze(path / "plan.json")))
            path.rename(target)
    path = u.private(target / "plan.json")
    verified = u.freeze(path)
    check(read(path) == plan and read(u.private(target / "seal.json")) == {"seal": verified},
          "Reviewed panel changed")
    return plan, verified


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    mode = args.add_mutually_exclusive_group(required=True)
    mode.add_argument("--prepare", type=Path, metavar="BLIND_REVIEW")
    mode.add_argument("--inspect", action="store_true")
    options = args.parse_args()
    os.umask(0o077)
    with u.planning_lock():
        plan, seal = panel(options.prepare)
    print(json.dumps(dict(seal=seal, replaced=plan["design"]["panelReview"]["replaced"],
                          trials=len(u.schedule(plan)), launched=False, attested=False)))
