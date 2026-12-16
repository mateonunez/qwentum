"""One-shot Original calibration after a checked Day Zero. No transfer or retry."""
import argparse
import fcntl
import json
import os
import re
import secrets
import sqlite3
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path

import ud_live_tasks as live
import ud_night_review as review
import ud_official_context as ctx
from transfer import check, sha, stamp
from transfer_night import read

c, runner = live.c, live.c.runner
AGENT, JOBS = ctx.prepare(ctx.PLAN)
PLAN = c.sealed(dict(AGENT, id="ud-night128", version=13, revision=1, source=ctx.PIN, gpuLayers=31,
                     modelContext=ctx.PLAN["modelContext"], registry=ctx.PLAN["registry"], policy=ctx.PLAN["policy"]))
ROOT = c.ROOT / PLAN["digest"]
BINARY = "72a9f368b57787322fb8564fe45f87f07bcadff471b8d1d6747ade89b83ba8f6"


def bridge():
    inputs = dict(plan=ctx.PIN, source=sha(ctx.source().encode()), runtime=stamp(ctx.metal.identity(ctx.PROFILE)),
                  adapter=ctx.metal.digest(Path(ctx.__file__)))
    folder = ctx.CACHE / "context128" / stamp(inputs)
    binary = folder / "bridge"
    info = read(folder / "identity.json")
    check(binary.resolve() == binary and all(info[k] == v for k, v in inputs.items())
          and info["binary"] == ctx.metal.digest(binary) == BINARY, "Bridge drift")
    return binary


def receipt(deadline, window, research):
    bridge()
    check(deadline > time.time() + 60 and re.fullmatch("[a-f0-9]{32}", window), "Invalid window")
    check(research["transfer"] == [] and research["scope"] == "offline", "No research enrollment")
    files = [Path(m.__file__) for m in (live, live.sandbox, review, ctx)] + [Path(__file__)]
    return c.sealed(dict(deadline=deadline, window=window, plan=PLAN["digest"], binary=BINARY,
                         release=c.release_id(), research=stamp(research), archive=stamp(review.archive()),
                         panels=[p["digest"] for p in review.group.day_zero()],
                         code={f.name: ctx.metal.digest(f) for f in files}))


def finished(receipt):
    db = ctx.CACHE / "schedules-v1" / "windows.sqlite"
    with sqlite3.connect(db.as_uri() + "?mode=ro", uri=True) as conn:
        row, = conn.execute("select packet from windows where id=?", (receipt["window"],)).fetchone()
    window = json.loads(row)
    check(window["digest"] == receipt["panels"][1] and window["stage"] == "long"
          and window["state"] in ("starting", "finished"), "Window cancelled or changed")
    return window["state"] == "finished"


@contextmanager
def engine(path, name, gpqa, fd):
    check(not gpqa and name == "Original", "Original calibration only")
    env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
    with c.model(path, name, c.candidate_rows()[name]) as gguf, (path / "engine.log").open("x") as log:
        proc = subprocess.Popen([bridge(), gguf], cwd=path, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=log, text=True, pass_fds=(fd,))
        turn = 0

        def generate(ids, left, progress):
            nonlocal turn
            out = ctx.exchange(proc, ids, left, ctx.PROFILE["seed"] + turn, progress)
            tokens = out[0]
            loop = c.longest_repeat(tokens[:tokens.index(c.CLOSE)] if c.CLOSE in tokens else tokens)
            if loop and loop["length"] >= 256:
                runner.save(path / "loop.json", dict(turn=turn, sequence=stamp(tokens), loop=loop, graded=False))
                raise ValueError("Sustained reasoning loop")
            turn += 1
            return out

        try:
            check(proc.stdout.readline() == "READY\n", "Metal unavailable")
            text = (path / "engine.log").read_text()
            check("offloaded 31/42 layers to GPU" in text and re.search(r"llama_context: n_ctx\s+= 131072\b", text),
                  "Unexpected context or placement")
            yield generate
        finally:
            try:
                proc.stdin.close()
                proc.wait(timeout=6)
            except (BrokenPipeError, subprocess.TimeoutExpired):
                proc.kill()
                proc.wait()
            proc.stdout.close()
        check(proc.returncode == 0, "Decoder failed")


def child(fd, approval):
    check(os.path.samestat(os.fstat(fd), runner.LOCK.stat()), "Wrong lock")
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    request, report = read(ROOT / "request.json"), read(ROOT / "live.json")
    refs = read(ROOT / "references.json")
    control = refs["control"]
    job, tag = request["job"], request["tag"]
    protocol = live.protocol(control["release"], PLAN, refs)
    check(ROOT.resolve() == ROOT and read(ROOT / "plan.json") == PLAN
          and receipt(control["deadline"], control["window"], refs["research"]) == control
          and approval == control["digest"] and request["parent"] == os.getppid()
          and request["session"] == report["session"] and report["protocol"] == protocol
          and re.fullmatch("qw-pilot-[a-f0-9]{16}", tag)
          and read(ROOT / "isolation.json") == runner.environment()["isolation"], "Worker drift")
    tok, _ = c.inputs()
    if job is None:
        check(report["state"] == "preparing" and not report["current"], "Unexpected probe")
        path = ROOT / "probe"
        with c.guest(tag, "terminal", runner.images_for("terminal", JOBS[0]["id"])[0]) as run:
            run("test ! -e /tests && command -v timeout >/dev/null")
            with engine(path, "Original", False, fd) as generate:
                ids = (tok.encode("Check the next number. ").ids * PLAN["context"])[:PLAN["context"]-1]
                output, seconds, _ = generate(ids + [c.bench_agent.OPEN], 8, lambda *_: None)
        runner.save(path / "memory.json", dict(tag=tag, inputs=len(ids)+1, generated=len(output),
                                                seconds=seconds, graded=False, binary=BINARY))
        return
    check(job in JOBS and report["state"] == "running" and report["current"]["tag"] == tag
          and all(report["current"][k] == v for k, v in job.items())
          and read(ROOT / "probe/memory.json")["inputs"] == PLAN["context"], "Unbound task")
    path = ROOT / str(job["index"])
    images = list(runner.images_for(job["suite"], job["id"]))
    check(path.resolve() == path and not (path / "result.json").exists()
          and images == request["images"], "Task drift")

    def publish(phase, **metrics):
        runner.save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

    def capture(turns):
        runner.save(path / "reasoning.json", dict(digest=PLAN["digest"], index=job["index"], protocol=protocol,
                                                 tag=tag, turns=turns))

    # Process-local adapter. Keep the historical 16K campaign and its source hashes intact.
    c.engine = engine
    result = c.tools_trial(path, job, tag, protocol, PLAN, images, tok, publish, capture, fd)
    result["seal"] = stamp(result)
    runner.validate_result(result, job, protocol)
    runner.save(path / "result.json", result)


class Night(live.LiveTasks):
    def __init__(self, control, research, report):
        self.control, self.deadline = control, control["deadline"]
        refs = dict(control=control, research=research, review=report["digest"])
        c.Campaign.__init__(self, PLAN, control["release"], refs)
        check(self.jobs == JOBS and not self.rows, "Unexpected trial list")
        runner.bind(ROOT / "review.json", report)

    def guard(self, active):
        if time.time() >= self.deadline - 60:
            return "paused"
        return super().guard(active)

    def execute_child(self, lock, job=None):
        path = ROOT / ("probe" if job is None else str(job["index"]))
        path.mkdir(mode=0o700)
        tag = "qw-pilot-" + secrets.token_hex(8)
        images = list(runner.images_for(job["suite"], job["id"])) if job else []
        runner.save(ROOT / "request.json", dict(parent=os.getpid(), session=self.session, job=job,
                                                 tag=tag, images=images))
        self.interrupted = dict(job, tag=tag, phase="starting") if job else None
        self.publish("running" if job else "preparing", self.interrupted)
        start = time.monotonic()
        limit = runner.MAX_SECONDS[job["suite"]] if job else 900
        proc = subprocess.Popen([sys.executable, "-B", __file__, "--fd", str(lock.fileno()),
                                 "--approve", self.control["digest"]], pass_fds=(lock.fileno(),),
                                start_new_session=True)
        reason = None
        try:
            while proc.poll() is None:
                elapsed = time.monotonic() - start
                reason = self.guard(True) or ("watchdog" if elapsed > limit else None)
                if reason:
                    break
                if job and (path / "progress.json").exists():
                    data = read(path / "progress.json")
                    check(data["tag"] == tag, "Stale progress")
                    self.interrupted = dict(job, **data, wall=elapsed)
                    self.publish("running", self.interrupted)
                try:
                    proc.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    pass
        finally:
            runner.stop(proc)
            c.cleanup(tag)
        if reason:
            runner.save(path / "interrupted.json", dict(reason=reason, job=job, partial=self.interrupted))
            return "paused" if reason == "power" else reason
        if proc.returncode:
            self.holds.append(dict(job=job, reason="worker"))
            return "review"
        if job:
            check(self.reload(job) and self.verify(job) in self.rows, "Missing grade")
            self.interrupted = None
            self.publish("running")
        else:
            check(read(path / "memory.json")["tag"] == tag, "Missing prefill")
        return self.guard(True)


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fd", type=int)
    parser.add_argument("--approve")
    parser.add_argument("--deadline", type=int)
    parser.add_argument("--window")
    parser.add_argument("--research", type=Path)
    args = parser.parse_args()
    if args.fd is not None:
        return child(args.fd, args.approve)
    research = read(args.research)
    control = receipt(args.deadline, args.window, research)
    check(not ROOT.exists() and not ROOT.is_symlink(), "Run already exists")
    if not args.approve:
        return print(json.dumps(control))
    check(args.approve == control["digest"], "Approval mismatch")
    while not finished(control):
        check(time.time() < args.deadline - 60, "Window closed")
        time.sleep(15)
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing lock")
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        check(control == receipt(args.deadline, args.window, research), "Stale approval")
        report = review.review()
        check(report["transfer"] == ["Original"], "Unexpected transfer")
        run = Night(control, research, report)
        try:
            run.run(lock)
        except runner.PreparationStopped:
            pass
        except Exception:
            run.publish("review")
            raise
        state = read(ROOT / "live.json")
        if state["state"] == "complete":
            c.assert_closed(state, PLAN, run.rows)
        runner.bind(ROOT / "outcome.json", c.sealed(dict(approval=args.approve, snapshot=stamp(state),
                                                         state=state["state"])))


if __name__ == "__main__":
    main()
