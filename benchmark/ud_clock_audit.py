"""Reproduce the question reservation without reading Redux answers or approving a run."""
import json
import re

import ud_clock_pilot as pilot
import ud_clocks as u
from transfer import check, stamp
from transfer_night import read


def structural_review(sources, history, panels):
    """Locate both sides of each masked match without exporting text or changing selection."""
    locations = [(s, i) for s in sorted(sources) for i in range(1, len(sources[s]) + 1)]
    n = len(locations)
    stems = [sources[s][i - 1]["question"] for s, i in locations] + history
    locations.extend(("archive", i) for i in range(1, len(history) + 1))
    groups = [u.fresh_pool.group(q) for q in stems]
    masked = [re.sub(r"\d+(?:\.\d+)?", "zznumber", u.fresh_pool.normalize(q)) for q in stems]
    blocked = sorted(u.pool.veto(masked[:n], masked[n:]))
    selected = {row["group"]: (phase, i) for phase, rows in panels.items()
                for i, row in enumerate(rows, 1)}
    flagged = {i: selected[groups[i]] for i in blocked if groups[i] in selected}
    pairs, fingerprints = [], []
    neighbors = blocked + list(range(n, len(stems)))
    for i, left in flagged.items():
        # Both endpoints of an in-source match are blocked. Only selected pairs can recur.
        for j in neighbors:
            if (j in flagged and j <= i) or not u.pool.veto([masked[i]], [masked[j]]):
                continue
            pairs.append([left, flagged.get(j, locations[j])])
            fingerprints.append(sorted([groups[i], groups[j]]))
    positions = {phase: sorted(i for p, i in flagged.values() if p == phase) for phase in panels}
    return dict(reviewRowsOneBased=positions, reviewPairsOneBased=pairs,
                reviewPairsDigest=stamp(sorted(fingerprints)))


def audit():
    plan, seal = u.inspect()
    history, reserved = u.pool.archive()
    sources = {s: u.pool.subject(s, u.BASE / "sources") for s in u.SPEC["sources"]}
    selected = u.pool.select(sources, history, reserved, u.SPEC["eachPhasePerSubject"] + 1)
    extra = pilot.extra_groups(plan, selected)
    root = u.private(u.BASE / f"r{plan['design']['revision']}" / "pilot")
    packet = read(u.private(root / "plan.json"))
    digest = packet.pop("seal")
    jobs = pilot.schedule(plan, extra)
    check(stamp(packet) == digest and packet["id"] == pilot.ID and packet["parent"] == seal and
          packet["groups"] == extra and packet["jobs"] == stamp(jobs) and packet["trials"] == len(jobs),
          "Pilot, schedule or parent mismatch")
    panels = dict(validation=plan["validation"], repeat=plan["repeat"], pilot=extra)
    items = [r for panel in panels.values() for r in panel]
    check(len(items) == len({r["group"] for r in items}) == len({r["seed"] for r in items}),
          "Duplicate group or seed")
    return dict(sources=sum(map(len, sources.values())), eligible=sum(selected["eligible"].values()),
                excludedGroups=len(selected["excluded"]), groups={k: len(v) for k, v in panels.items()},
                **structural_review(sources, history, panels),
                independentAttestation=False, launched=False)


if __name__ == "__main__":
    print(json.dumps(audit()))
