"""Rehearse the current Redux roster on disjoint groups. Never dispatch confirmation."""
import argparse
import fcntl
import json
import os
from pathlib import Path
import secrets
import tempfile
import time

import ud_clocks as u
from ud_clock_run import ClockStudy, execute
from transfer import check, sha, stamp
from transfer_night import read

ID = "redux-pilot-v1"
SIZE = 12


def extra_groups(parent, expanded):
    """Reserve rank 51 in every subject, then two rank-52 groups in global hash order."""
    earlier = [r for phase in u.PHASES for r in parent[phase]]
    used = {r["group"] for r in earlier}
    seeds = {r["seed"] for r in earlier}
    extras = []
    check(expanded["eligible"] == parent["design"]["eligible"] and
          expanded["excluded"] == [x["group"] for x in parent["exposed"]], "Exposure drift")
    for phase in u.PHASES:
        rows = expanded["groups"][phase]
        kept = [row for row in rows if row["group"] in used]
        check(kept == [{k: v for k, v in r.items() if k != "seed"} for r in parent[phase]],
              "Reserved phase changed")
        additional = [r for r in rows if r["group"] not in used]
        check(sorted(x["subject"] for x in additional) == sorted(u.SPEC["sources"]), "Pilot strata drift")
        extras.extend(sorted(additional, key=lambda x: sha((u.SPEC["id"] + "/" + x["group"]).encode())))
    selected = []
    for row in extras[:SIZE]:
        group = row["group"]
        seed = 1 + int(sha((ID + "/seed/" + group).encode())[:12], 16) % (2**32-2)
        check(group not in used and group not in expanded["excluded"] and seed not in seeds, "Pilot overlap")
        used.add(group)
        seeds.add(seed)
        selected.append(dict(row, seed=seed))
    check(len(selected) == len({r["id"] for r in selected}) == SIZE, "Incomplete pilot")
    return selected


def schedule(parent, groups):
    layout = dict(parent, validation=groups, repeat=[])
    return [dict(j, phase="pilot") for j in u.schedule(layout)]


def prepare(parent, seal, create):
    u.unused(u.PRIOR)
    u.unused(u.BASE)
    u.check_history()
    u.weights()
    history, reserved = u.pool.archive()
    sources = {s: u.pool.subject(s, u.BASE / "sources") for s in u.SPEC["sources"]}
    expanded = u.pool.select(sources, history, reserved, u.SPEC["eachPhasePerSubject"] + 1)
    groups = extra_groups(parent, expanded)
    tok, bank = u.prompts(dict(validation=groups, repeat=[]))
    jobs = schedule(parent, groups)
    body = dict(id=ID, parent=seal, groups=groups, jobs=stamp(jobs), inputs=stamp(bank),
                implementation=u.metal.digest(Path(__file__)), trials=len(jobs),
                diagnostic=u.metal.digest(u.ROOT / "research/screen/confirmationEndpoints.js"),
                autoStart=False, autoTransfer=False)
    folder = u.private(u.BASE / f"r{parent['design']['revision']}") / "pilot"
    packet = dict(body, seal=stamp(body))
    if create and not folder.exists():
        with tempfile.TemporaryDirectory(dir=folder.parent) as tmp:
            path = u.private(Path(tmp) / "pilot", True)
            u.runner.save(path / "plan.json", packet)
            check(not folder.is_symlink(), "Unsafe pilot folder")
            path.rename(folder)
    check(read(u.private(u.private(folder) / "plan.json")) == packet, "Pilot freeze changed")
    return folder, packet, jobs, tok, bank, sources


def pilot_answers(groups, sources, bank):
    """Only materialize answers for this authorized pilot. Never convert the whole column."""
    import pyarrow as pa

    wanted = {r["group"]: r["id"] for r in groups}
    check(set(wanted.values()) == set(bank) and len(bank) == SIZE, "Unknown pilot inputs")
    for subject, rows in sources.items():
        indices = {i: wanted[g] for i, row in enumerate(rows)
                   if (g := u.fresh_pool.group(row["question"])) in wanted}
        if not indices:
            continue
        path = u.private(u.BASE / "sources" / (subject + ".arrow"))
        raw = path.read_bytes()
        check(sha(raw) == u.SPEC["sources"][subject], "Pilot source drift")
        options = pa.ipc.IpcReadOptions(included_fields=[2])
        answers = pa.ipc.open_stream(raw, options=options).read_all()["answer"].take(list(indices))
        for key, target in zip(indices.values(), answers.to_pylist(), strict=True):
            check(type(target) is int and target in range(4) and "expected" not in bank[key], "Invalid target")
            bank[key]["expected"] = target
    check(all("expected" in q for q in bank.values()), "Missing pilot answer")


def checks(parent, rows):
    """Control parity is checked by ClockStudy.audit at the end of each arm block."""
    arms = parent["design"]["arms"]
    check(len(rows) == SIZE * len(arms) * len(u.SPEC["caps"]), "Incomplete pilot receipts")
    budgets = {}
    for lane in u.SPEC["caps"]:
        samples = [(arm, m) for (panel, _, arm), (m, _) in rows.items() if panel == lane]
        emitted = {a: sum(m["emitted"] for arm, m in samples if arm == a) for a in arms}
        gaps = {a: 100 * (emitted[u.MEMBERS[a]["control"]] - emitted[a]) / emitted[a]
                for a in parent["design"]["picked"] if u.MEMBERS[a]["goal"] == "speed"}
        budgets[lane] = dict(ms=round(sum(m["ms"] for _, m in samples)), gaps=gaps)
    return dict(parity=True, loops=sum(m["loop"] for m, _ in rows.values()),
                measuredMs=sum(b["ms"] for b in budgets.values()), budgets=budgets)


class Pilot(ClockStudy):
    """Same trial, audit, resume and resource guards. Separate store and no confirmation submission."""

    def __init__(self, parent, folder, packet, jobs, tok, bank, deadline, resume):
        self.manifest, self.protocol, self.jobs = parent, packet["seal"], jobs
        self.review = dict(purpose=ID, parent=packet["parent"], pilot=self.protocol)
        self.plan = dict(digest=self.protocol, context=u.SPEC["context"], execution=u.FLAGS,
                         capture=True, turnCap=max(u.SPEC["caps"].values()))
        self.folder, self.deadline = folder / "run", deadline
        self.session = secrets.token_hex(16)
        self.charge = self.interrupted = None
        self.stopping = False
        self.rows, self.peers, self.chain = {}, {}, ""
        self.tok, self.bank, self.weights = tok, bank, u.weights()
        self.arms = parent["design"]["arms"]
        if resume is None:
            u.unused(folder)
            u.private(self.folder, True)
            u.runner.bind(self.folder / "review.json", self.review)
        else:
            self.restore(resume)
        self.publish("preparing")

    def publish(self, state, current=None):
        if state != "complete":
            return super().publish(state, current)
        check(len(self.rows) == len(self.jobs) and not self.peers, "Incomplete pilot")
        u.runner.save(self.folder / "live.json", dict(digest=self.protocol, session=self.session,
                      state=state, current=None, completed=len(self.rows), chain=self.chain,
                      updated=round(time.time() * 1000), checks=checks(self.manifest, self.rows)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--prepare", action="store_true")
    mode.add_argument("--inspect", action="store_true")
    mode.add_argument("--approve-pilot", metavar="PILOT_SEAL")
    parser.add_argument("--deadline", type=int)
    parser.add_argument("--resume-session")
    args = parser.parse_args()
    os.umask(0o077)
    with u.planning_lock():
        parent, seal = u.inspect()
        folder, packet, jobs, tok, bank, sources = prepare(parent, seal, args.prepare)
        if args.approve_pilot is None:
            check(args.deadline is None and args.resume_session is None, "Unexpected release arguments")
            print(json.dumps(dict(id=ID, seal=packet["seal"], groups=SIZE, trials=len(jobs),
                                  parent=seal, subjects=len(sources), launched=False)))
            return
        check(args.approve_pilot == packet["seal"] and args.deadline and time.time() < args.deadline,
              "Pilot approval and future cutoff required")
        check(u.runner.LOCK.is_file() and not u.runner.LOCK.is_symlink(), "Missing shared lock")
        with u.runner.LOCK.open() as lock:
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            check(not u.runner.safety(False)[0] and time.time() < args.deadline, "Expired or resource hold")
            if args.resume_session is None:
                u.unused(folder)
            pilot_answers(packet["groups"], sources, bank)
            run = Pilot(parent, folder, packet, jobs, tok, bank, args.deadline, args.resume_session)
            execute(run, lock)


if __name__ == "__main__":
    main()
