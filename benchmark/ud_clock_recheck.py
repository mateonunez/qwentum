"""Rehearse the six-arm clock revision. This command can only execute pilot jobs."""
import argparse
import fcntl
import json
import os
from pathlib import Path
import re
import secrets
import tempfile
import time

import ud_clocks as u
import ud_clock_pilot as prior
import ud_clock_release as release
from transfer import check, sha, stamp
from transfer_night import read
from ud_clock_run import ClockStudy, execute

SPEC = read(u.HERE / "redux-pilot-v2.json")
ID = SPEC["id"]


def select(sources, history, reserved, parent, previous):
    """Reuse the original lexical filters and also veto matches after masking numbers."""
    used = [r for phase in u.PHASES for r in parent[phase]] + previous["groups"]
    blocked = reserved | {r["group"] for r in used + parent["exposed"]}
    seeds = {r["seed"] for r in used}
    stems = [r["question"] for s in sorted(sources) for r in sources[s]]
    def masked(q):
        return re.sub(r"\d+(?:\.\d+)?", "zznumber", u.fresh_pool.normalize(q))
    veto = u.pool.veto(list(map(masked, stems)), list(map(masked, history)))
    blocked.update(u.fresh_pool.group(stems[i]) for i in veto)
    pool = u.pool.select(sources, history, blocked, 2)
    rows = [r for phase in u.PHASES for r in pool["groups"][phase]]
    def rank(r):
        return sha((u.SPEC["id"] + "/" + r["group"]).encode())
    chosen, extras = [], []
    for subject in sorted(sources):
        a, b, c, fourth = sorted((r for r in rows if r["subject"] == subject), key=rank)
        chosen.extend([a, b, c])
        extras.append(fourth)
    chosen.extend(sorted(extras, key=rank)[:2])
    chosen.sort(key=lambda r: sha((ID + "/order/" + r["group"]).encode()))
    for r in chosen:
        seed = 1 + int(sha((ID + "/seed/" + r["group"]).encode())[:12], 16) % (2**32-2)
        check(seed not in seeds and r["group"] not in blocked, "Reserved group or seed")
        r["seed"] = seed
        seeds.add(seed)
        blocked.add(r["group"])
    check(len(chosen) == SPEC["groups"] == 32, "Incomplete pilot")
    return chosen


def layout(parent):
    arms, clocks = u.roster(SPEC["picked"])
    clocks["long"]["FixedClock"] = 352
    check(arms == SPEC["arms"] and clocks == SPEC["clocks"] and
          SPEC["costTolerancePercent"] == u.SPEC["costTolerancePercent"] == 10 and
          not any(SPEC[k] for k in ("confirmationEnabled", "autoStart", "autoTransfer")),
          "Unexpected pilot revision")
    # Keep only the execution identities needed by ClockStudy. Do not inherit the old claims.
    design = dict(arms=arms, picked=SPEC["picked"], implementation=parent["design"]["implementation"])
    panels = {k: dict(cap=cap, clocks=clocks[k]) for k, cap in u.SPEC["caps"].items()}
    return dict(design=design, panels=panels, claims=[dict(environment=parent["claims"][0]["environment"])])


def prepare(create):
    u.unused(u.BASE)
    parent, reviewed, old_path, previous, _ = release.study()
    old = release.progress(old_path, previous)
    check(old["state"] == "complete" and parent["design"]["revision"] == SPEC["panelRevision"]
          and sha(reviewed["seal"].encode()) == release.PIN["reviewedSealHash"], "Expected reviewed r2")
    history, reserved = u.pool.archive()
    sources = {s: u.pool.subject(s, u.BASE / "sources") for s in u.SPEC["sources"]}
    groups = select(sources, history, reserved, parent, previous)
    plan = layout(parent)
    tok, bank = u.prompts(dict(validation=groups, repeat=[]))
    jobs = prior.schedule(plan, groups)
    check(len(jobs) == SPEC["trials"] == 384 and all(j["phase"] == "pilot" for j in jobs),
          "Unexpected pilot schedule")
    # Record the proposed comparison as a digest only. No confirmation entry point or keys.
    proposal = u.schedule(dict(plan, **{k: parent[k] for k in u.PHASES}))
    check(len(proposal) == 6000, "Incomplete comparison design")
    body = dict(id=ID, parent=reviewed["seal"], previous=previous["seal"], previousChain=old["chain"],
                spec=SPEC, groups=groups, jobs=stamp(jobs), inputs=stamp(bank), trials=len(jobs),
                comparison=dict(jobs=stamp(proposal), trials=len(proposal), enabled=False),
                implementation=u.metal.digest(Path(__file__)), runtime=plan["design"]["implementation"],
                autoStart=False, autoTransfer=False)
    packet = dict(body, seal=stamp(body))
    folder = u.BASE / ID
    if create and not folder.exists():
        with tempfile.TemporaryDirectory(dir=u.BASE) as tmp:
            path = u.private(Path(tmp) / ID, True)
            u.runner.save(path / "plan.json", packet)
            check(not folder.is_symlink(), "Unsafe pilot directory")
            path.rename(folder)
    check(read(u.private(u.private(folder) / "plan.json")) == packet, "Pilot freeze changed")
    return folder, packet, plan, jobs, tok, bank, sources


def answers(groups, sources, bank):
    """Materialize only the selected pilot answers after operator approval and lock acquisition."""
    import pyarrow as pa
    wanted = {r["group"]: r["id"] for r in groups}
    check(len(wanted) == len(bank) == SPEC["groups"] and set(wanted.values()) == set(bank), "Pilot inputs")
    for subject, rows in sources.items():
        indices = {i: wanted[g] for i, row in enumerate(rows)
                   if (g := u.fresh_pool.group(row["question"])) in wanted}
        raw = u.private(u.BASE / "sources" / (subject + ".arrow")).read_bytes()
        check(sha(raw) == u.SPEC["sources"][subject], "Pilot source drift")
        options = pa.ipc.IpcReadOptions(included_fields=[2])
        selected = pa.ipc.open_stream(raw, options=options).read_all()["answer"].take(list(indices))
        for key, target in zip(indices.values(), selected.to_pylist(), strict=True):
            check(type(target) is int and target in range(4) and "expected" not in bank[key], "Invalid answer")
            bank[key]["expected"] = target
    check(all("expected" in q for q in bank.values()), "Missing answer")


def checks(rows):
    budgets = {}
    check(len(rows) == SPEC["trials"], "Incomplete receipts")
    for lane in u.SPEC["caps"]:
        samples = [(arm, m) for (panel, _, arm), (m, _) in rows.items() if panel == lane]
        def emitted(name):
            return sum(m["emitted"] for arm, m in samples if arm == name)
        target = emitted("H16.3")
        budgets[lane] = dict(ms=round(sum(m["ms"] for _, m in samples)),
                             gaps={"H16.3": 100 * (emitted("FixedClock") - target) / target})
    return dict(parity=True, loops=sum(m["loop"] for m, _ in rows.values()),
                measuredMs=sum(b["ms"] for b in budgets.values()), budgets=budgets)


class Recheck(ClockStudy):
    # The confirmation initializer would materialize all targets. Use only the private pilot bank.
    def __init__(self, folder, packet, plan, jobs, tok, bank, deadline, resume):
        self.manifest, self.protocol, self.jobs = plan, packet["seal"], jobs
        self.review = dict(purpose=ID, parent=packet["parent"], pilot=self.protocol)
        self.plan = dict(digest=self.protocol, context=u.SPEC["context"], execution=u.FLAGS,
                         capture=True, turnCap=max(u.SPEC["caps"].values()))
        self.folder, self.deadline = folder / "run", deadline
        self.session = secrets.token_hex(16)
        self.charge = self.interrupted = None
        self.stopping = False
        self.rows, self.peers, self.chain = {}, {}, ""
        self.tok, self.bank, self.weights = tok, bank, u.weights()
        self.arms = plan["design"]["arms"]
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
                      updated=round(time.time() * 1000), checks=checks(self.rows)))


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
        folder, packet, plan, jobs, tok, bank, sources = prepare(args.prepare)
        if args.approve_pilot is None:
            check(args.deadline is None and args.resume_session is None, "Unexpected release arguments")
            print(json.dumps(dict(id=ID, seal=packet["seal"], groups=len(packet["groups"]),
                                  trials=len(jobs), subjects=len(sources), launched=False)))
            return
        check(args.approve_pilot == packet["seal"] and args.deadline and time.time() < args.deadline,
              "Pilot approval and future cutoff required")
        check(u.runner.LOCK.is_file() and not u.runner.LOCK.is_symlink(), "Missing shared lock")
        with u.runner.LOCK.open() as lock:
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            check(not u.runner.safety(False)[0] and time.time() < args.deadline, "Expired or resource hold")
            if args.resume_session is None:
                u.unused(folder)
            answers(packet["groups"], sources, bank)
            run = Recheck(folder, packet, plan, jobs, tok, bank, args.deadline, args.resume_session)
            execute(run, lock)


if __name__ == "__main__":
    main()
