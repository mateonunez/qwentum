"""Reproduce the question reservation without reading Redux answers or approving a run."""
import json
import re

import ud_clock_pilot as pilot
import ud_clocks as u
from transfer import check, stamp
from transfer_night import read


def structural_flags(sources, history, panels):
    """Same similarity cutoffs as selection, with numbers hidden. Flags are for review only."""
    def masked(items):
        return [re.sub(r"\d+(?:\.\d+)?", "zznumber", q) for q in items]

    stems = [u.fresh_pool.normalize(row["question"]) for rows in sources.values() for row in rows]
    prior = [u.fresh_pool.normalize(q) for q in history]
    blocked = u.pool.veto(masked(stems), masked(prior))
    flagged = {u.fresh_pool.group(stems[i]) for i in blocked}
    return {phase: [i for i, r in enumerate(rows, 1) if r["group"] in flagged]
            for phase, rows in panels.items()}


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
                reviewRowsOneBased=structural_flags(sources, history, panels),
                independentAttestation=False, launched=False)


if __name__ == "__main__":
    print(json.dumps(audit()))
