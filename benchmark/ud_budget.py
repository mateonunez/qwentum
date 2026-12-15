"""One independently approved Original trial. Inspection never starts a guest or model."""

import argparse
import fcntl
import json
import os
import re
import secrets
import subprocess
import sys
import time
from pathlib import Path

import bench_runner as runner
import ud_campaign as c
import ud_live_tasks as live
from transfer import check, sha, stamp
from transfer_night import read

PLAN = read(c.HERE / "bench-ud-budget-v1.json")
PIN = "69f33d291ca3e7af6543a5333565fd0ab489c0e59a4f7829094e15b705b18bac"
FOLDER = c.ROOT / PIN


def budget_job(plan):
    """Match the completed pilot's first task and freeze every setting except its total allowance."""
    source = c.tools_plan(["Original"])
    lane = source["lanes"][0]
    expected = c.sealed(dict(
        {k: v for k, v in source.items() if k != "digest"},
        version=8, id="ud-original-budget-01", source=source["digest"],
        lanes=[dict(lane, caps=[131072])],
    ))
    check(plan == expected and expected["digest"] == PIN and stamp(plan) == stamp(expected), "Budget plan drift")
    job, = c.jobs(plan)
    return job


def reference(release):
    # Reuse the frozen VM, image, model and screening receipts. Only read the existing pilot.
    decision = live.verify_screen(release)
    parent = c.tools_plan(decision["arms"])
    path = c.ROOT / parent["digest"]
    refs = {"decision": decision["digest"]}
    protocol = live.protocol(release, parent, refs)
    check(parent["digest"] == PLAN["source"] and path.resolve() == path
          and read(c.CACHE / "tasks.json") == read(path / "plan.json") == parent
          and read(path / "references.json") == refs and read(path / "protocol.json") == {"digest": protocol},
          "Pilot identity drift")
    report = read(path / "live.json")
    check(report["digest"] == parent["digest"] and report["protocol"] == protocol
          and report["state"] in ("paused", "complete") and not report["holds"]
          and read(c.CACHE / "handoff.json")["state"] == "finished", "Pilot must be idle")
    previous = c.jobs(parent)[0]
    check(previous == dict(budget_job(PLAN), cap=65536), "Wrong reference task")
    original = object.__new__(c.Campaign)
    original.plan, original.folder, original.protocol, original.gpqa = parent, path, protocol, False
    row = original.verify(previous)
    check([r for r in report["rows"] if r["index"] == 0] == [row]
          and row["end"] == "limit" and row["generated"] == previous["cap"] and row["reward"] == 0,
          "Missing exhausted reference")
    return {"source": parent["digest"], "protocol": protocol, "reference": stamp(row),
            "result": read(path / "0" / "result.json")["seal"]}


def sources():
    return {p.name: sha(p.read_bytes()) for p in (Path(__file__), Path(live.__file__), Path(live.sandbox.__file__))}


def inspect(deadline):
    check(type(deadline) is int and deadline > time.time() + live.STOP_LEAD, "Execution window closed")
    job = budget_job(PLAN)
    release = c.release_id()
    refs = dict(reference(release), scripts=sources())
    check(FOLDER.resolve() == FOLDER and not (FOLDER / "0" / "result.json").exists(), "Unsafe or graded trial")
    before = read(FOLDER / "live.json") if (FOLDER / "live.json").exists() else None
    if before is not None:
        check(before["state"] in ("paused", "storage", "pressure") and not before["rows"]
              and not before["holds"] and before["digest"] == PIN
              and before["protocol"] == live.protocol(release, PLAN, refs), "Review previous attempt")
    return c.sealed(dict(plan=PIN, release=release, references=refs, job=job, previous=stamp(before),
                         deadline=deadline, watchdog=runner.MAX_SECONDS[job["suite"]]))


def worker(fd, approval):
    check(os.path.samestat(os.fstat(fd), runner.LOCK.stat()), "Missing inherited lock")
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    request = read(FOLDER / "request.json")
    report = read(FOLDER / "live.json")
    receipt = request["receipt"]
    tag, job = request["tag"], request["job"]
    protocol = live.protocol(receipt["release"], PLAN, receipt["references"])
    check(FOLDER.resolve() == FOLDER and re.fullmatch("qw-pilot-[0-9a-f]{16}", tag)
          and approval == receipt["digest"] == stamp({k: v for k, v in receipt.items() if k != "digest"})
          and receipt["deadline"] > time.time() + live.STOP_LEAD and receipt["plan"] == report["digest"] == PIN
          and receipt["job"] == budget_job(PLAN) and receipt["references"]["scripts"] == sources()
          and request["parent"] == os.getppid() and request["session"] == report["session"]
          and read(FOLDER / "plan.json") == PLAN and report["protocol"] == protocol
          and receipt["release"] == c.release_id(), "Unbound budget worker")
    if job is None:
        check(report["state"] == "preparing" and report["current"] is None, "Invalid probe")
        return c.context_check(FOLDER / "probe", fd, tag)
    check(job == receipt["job"] and report["state"] == "running"
          and report["current"] == dict(job, tag=tag, phase="starting")
          and read(FOLDER / "isolation.json") == runner.environment()["isolation"], "Wrong task")
    path = FOLDER / "0"
    check(path.resolve() == path and not (path / "result.json").exists(), "Unsafe trial")

    def publish(phase, **metrics):
        runner.save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

    def capture(turns):
        runner.save(path / "reasoning.json", dict(digest=PIN, index=0, protocol=protocol, tag=tag, turns=turns))

    images = list(runner.images_for(job["suite"], job["id"]))
    check(images == request["images"], "Guest image drift")
    tok, _ = c.inputs()
    result = c.tools_trial(path, job, tag, protocol, PLAN, images, tok, publish, capture, fd)
    check(result["turnsHash"] == stamp(read(path / "reasoning.json")["turns"]), "Trace drift")
    result["seal"] = stamp(result)
    runner.validate_result(result, job, protocol)
    runner.save(path / "result.json", result)


class BudgetTrial(live.LiveTasks):
    """Keep the original supervisor, including VM preflight, without writing the handoff."""

    def __init__(self, receipt):
        self.receipt, self.deadline = receipt, receipt["deadline"]
        check(receipt["job"] == budget_job(PLAN), "Unregistered budget")
        c.Campaign.__init__(self, PLAN, receipt["release"], receipt["references"])
        check(not self.rows and self.jobs == [receipt["job"]], "Already graded")

    def execute_child(self, lock, job=None):
        # The frozen campaign child accepts only its own three-suite pilot. Use a separate binding.
        check(job is None or job == self.receipt["job"], "Unexpected trial")
        path = self.folder / ("probe" if job is None else "0")
        check(path.resolve() == path and not (path / "result.json").exists(), "Unsafe attempt")
        path.mkdir(mode=0o700, exist_ok=True)
        tag = "qw-pilot-" + secrets.token_hex(8)
        images = list(runner.images_for(job["suite"], job["id"])) if job else []
        request = dict(parent=os.getpid(), session=self.session, receipt=self.receipt, tag=tag, job=job, images=images)
        runner.save(self.folder / "request.json", request)
        self.interrupted = dict(job, tag=tag, phase="starting") if job else None
        self.publish("running" if job else "preparing", self.interrupted)
        start = time.monotonic()
        reason = None
        proc = subprocess.Popen([sys.executable, "-B", __file__, "--worker", str(lock.fileno()),
                                 "--approve", self.receipt["digest"]],
                                pass_fds=(lock.fileno(),), start_new_session=True)
        try:
            while proc.poll() is None:
                elapsed = time.monotonic() - start
                reason = self.guard(True)
                if elapsed > (self.receipt["watchdog"] if job else 900):
                    reason = "watchdog"
                if reason:
                    break
                if job:
                    progress = path / "progress.json"
                    data = read(progress) if progress.exists() else {}
                    if data.get("tag") == tag:
                        self.interrupted = dict(job, **data, wall=elapsed)
                    self.publish("running", self.interrupted)
                else:
                    self.publish("preparing")
                try:
                    proc.wait(timeout=4)
                except subprocess.TimeoutExpired:
                    pass
        finally:
            runner.stop(proc)
            c.cleanup(tag)
        if job and self.reload(job):
            self.verify(job)
            self.interrupted = None
            self.publish("running")
            return "review" if proc.returncode else None
        if reason:
            runner.save(self.folder / ("interrupted-" + tag + ".json"),
                        dict(reason=reason, job=job, partial=self.interrupted, elapsed=elapsed))
            return reason
        if job:
            self.holds.append(dict(job, reason="infrastructure"))
            return "review"
        check(proc.returncode == 0 and read(path / "memory.json")["tag"] == tag, "Context check failed")
        return self.guard(True)


def run(approval, deadline):
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        receipt = inspect(deadline)
        check(approval == receipt["digest"], "Budget approval drift")
        current = BudgetTrial(receipt)
        runner.bind(FOLDER / ("approval-" + current.session + ".json"), receipt)
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            current.run(lock)
        except runner.PreparationStopped:
            pass
        except Exception:
            current.publish("review")
            raise
        finally:
            awake.terminate()
            awake.wait()
        after = read(FOLDER / "live.json")
        check(after["session"] == current.session, "Session changed")
        if after["state"] == "complete":
            c.assert_closed(after, PLAN, current.rows)
        runner.bind(FOLDER / ("outcome-" + current.session + ".json"),
                    c.sealed(dict(approval=approval, snapshot=stamp(after), state=after["state"])))


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--deadline", type=int)
    parser.add_argument("--approve")
    parser.add_argument("--worker", type=int, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.worker is not None:
        worker(args.worker, args.approve)
    elif args.approve:
        run(args.approve, args.deadline)
    else:
        print(json.dumps(inspect(args.deadline)))
