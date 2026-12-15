"""Resume the sealed UD task pilot with a live VM guard and a bounded time window.

The GPQA release includes the original preflight source. Pin this supervisor
separately so the completed evidence and worker code keep their identities.
No model or guest runs during inspection.
"""

import argparse
import fcntl
import json
import os
import signal
import subprocess
import time
from pathlib import Path

import transfer_sandbox_live as sandbox
import ud_campaign as c
from transfer import check, sha, stamp
from transfer_night import read

STOP_LEAD = 20  # Includes the worker poll interval and its TERM grace period.


def protocol(release, plan, references):
    return stamp({"release": release, "plan": plan["digest"], "references": references})


def verify_screen(release):
    """Check all private receipts without opening a new GPQA session or projecting rows."""
    records = c.prior()
    reference = {str(r["index"]): stamp([r, trace]) for r, trace in records.values()}
    folder = c.ROOT / c.PIN
    digest = protocol(release, c.PLAN, reference)
    live = read(folder / "live.json")
    check(
        live["protocol"] == digest
        and read(folder / "protocol.json") == {"digest": digest}
        and read(folder / "references.json") == reference
        and read(folder / "plan.json") == c.PLAN,
        "GPQA receipt drift",
    )
    tok, bank = c.inputs()
    rows, items = [], {}
    for job in c.jobs(c.PLAN):
        key = job["variant"], job["id"]
        slot = folder / str(job["index"])
        check(slot.resolve() == slot and key not in items, "Unsafe GPQA record")
        if key in records:
            row, trace = records[key]
            row = dict(row, index=job["index"])
            expected = dict(
                trace, digest=c.PIN, index=job["index"], protocol=digest,
                reference={"source": c.first.PIN, "index": records[key][0]["index"], "hash": stamp(trace)},
            )
            check(read(slot / "reasoning.json") == expected and not (slot / "result.json").exists(),
                  "Reference projection drift")
            loop = None
        else:
            row, _, _, loop = c.first.validated_trace(slot, c.PLAN, job, digest, bank[job["id"]], tok)
        check(all(row[k] == v for k, v in job.items()), "Unpaired task source")
        rows.append(row)
        items[key] = dict(row, loop=loop)
    c.assert_closed(live, c.PLAN, rows)
    arms, panels = c.decide(items)
    decision = c.sealed(dict(source=c.PIN, protocol=digest, grades=stamp(rows), policy=c.transfer.PIN,
                             arms=arms, panels=panels))
    check(read(folder / "decision.json") == decision, "Qualification decision drift")
    return decision


def verify_previous(plan, release, references, hand, live):
    check(
        hand["source"] == c.first.PIN and hand["next"] == c.PIN
        and hand["session"] == read(c.first.DIRECTORY / "live.json")["session"]
        and hand["state"] in ("review", "finished"),
        "Unexpected handoff",
    )
    check(
        live["digest"] == plan["digest"] and live["protocol"] == protocol(release, plan, references)
        and not live["holds"] and (
            (live["state"] == "review" and not live["rows"] and live["current"] is None)
            or live["state"] in ("paused", "pressure", "storage")
        ),
        "Only an empty preflight review or suspended task pilot can resume",
    )


def inspect(deadline):
    check(deadline > time.time() + STOP_LEAD, "Execution window closed")
    c.candidate_rows()
    release = c.release_id()
    decision = verify_screen(release)
    plan = c.tools_plan(decision["arms"])
    folder = c.ROOT / plan["digest"]
    refs = {"decision": decision["digest"]}
    check(
        folder.resolve() == folder and read(c.CACHE / "tasks.json") == plan
        and read(folder / "plan.json") == plan and read(folder / "references.json") == refs
        and read(folder / "protocol.json") == {"digest": protocol(release, plan, refs)},
        "Task plan or worker drift",
    )
    hand = read(c.CACHE / "handoff.json")
    live = read(folder / "live.json")
    verify_previous(plan, release, refs, hand, live)
    if live["state"] == "review":
        check(not (folder / "request.json").exists() and not (folder / "isolation.json").exists()
              and not any((folder / str(j["index"])).exists() for j in c.jobs(plan)),
              "A previous worker needs review")
    sources = [Path(__file__), Path(sandbox.__file__)]
    receipt = c.sealed(dict(revision="ud-live-preflight-v2", deadline=deadline, release=release,
                           sources={p.name: sha(p.read_bytes()) for p in sources},
                           decision=decision["digest"], plan=plan["digest"],
                           previous=stamp(live), handoff=stamp(hand)))
    return receipt, plan, refs, hand, live


class LiveTasks(c.Campaign):
    def __init__(self, plan, release, references, deadline):
        check(plan != c.PLAN and plan == c.tools_plan(plan["variants"]), "Expected a task pilot")
        self.deadline = deadline
        super().__init__(plan, release, references)

    def guard(self, active):
        if time.time() >= self.deadline - STOP_LEAD:
            return "paused"
        return super().guard(active)

    def heartbeat(self):
        if not self.await_ready(False):
            raise c.runner.PreparationStopped
        self.publish("preparing")

    def run(self, lock):
        signal.signal(signal.SIGTERM, self.interrupt)
        signal.signal(signal.SIGINT, self.interrupt)
        self.heartbeat()
        c.runner.verify_materials(self.folder, c.tools_template(), self.heartbeat)
        isolated = sandbox.smoke(self.heartbeat)
        check(isolated == c.runner.environment()["isolation"], "Isolation self-test failed")
        c.runner.bind(self.folder / "isolation.json", isolated)
        self.heartbeat()
        reason = self.execute_child(lock)
        if reason:
            self.publish(reason)
            return
        active = False
        for job in self.jobs:
            while not self.done(job):
                if not self.await_ready(active):
                    return
                reason = self.execute_child(lock, job)
                if reason and reason != "power":
                    self.publish(reason)
                    return
                active = reason != "power"
        self.publish("complete")


def run(approval, deadline):
    check(c.runner.LOCK.is_file() and not c.runner.LOCK.is_symlink(), "Missing benchmark lock")
    with c.runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        receipt, plan, refs, hand, live = inspect(deadline)
        check(approval == receipt["digest"], "Supervisor, worker, deadline or evidence drift")
        current = LiveTasks(plan, receipt["release"], refs, deadline)
        check(current.rows == live["rows"] and len(current.rows) < len(current.jobs), "Task history drift")
        records = current.folder / "preflight-v2"
        check(records.resolve() == records, "Unsafe preflight folder")
        records.mkdir(exist_ok=True, mode=0o700)
        c.runner.bind(records / (approval + ".json"),
                      dict(receipt=receipt, session=current.session, previous=live, handoff=hand))
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            c.queue("transfer", hand["session"])
            current.run(lock)
        except c.runner.PreparationStopped:
            pass
        except Exception:
            current.publish("review")
            c.queue("review", hand["session"])
            raise
        finally:
            awake.terminate()
            awake.wait()
        after = read(current.folder / "live.json")
        check(after["session"] == current.session, "Session changed")
        if after["state"] == "complete":
            c.assert_closed(after, plan, current.rows)
        c.runner.bind(records / (approval + "-result.json"),
                      c.sealed(dict(approval=approval, state=after["state"], snapshot=stamp(after),
                                    grades=stamp(after["rows"]), count=len(after["rows"]))))
        c.queue("review" if after["state"] == "review" else "finished", hand["session"])


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("--deadline", required=True, type=int, help="Unix timestamp for the end of inference")
    parser.add_argument("--approve")
    args = parser.parse_args()
    if args.approve:
        run(args.approve, args.deadline)
    else:
        print(json.dumps({"approval": inspect(args.deadline)[0], "launched": False}))
