"""P119.v1 Long. A new approval after both Short parity and the full P112 release.

The archived pair is only an integrity oracle. Neither the decision nor any historical
continuation is sent to the decoder. No approval or scheduler state carries over.
"""

import argparse
import fcntl
import json
import os
import re
import secrets
import shutil
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import bench_baseline
import bench_metal as metal
import bench_runner as runner
import ud_campaign as c
import ud_divergence as short
import ud_future as future
from transfer import check, sha, stamp
from transfer_night import read
from ud_rows import CACHE, HERE, PROFILE

PLAN = read(HERE / "bench-ud-divergence-long-v1.json")
PIN = "80177c172c1b49a8b94e04cabf85c1cdd8d27cfd6bbf1265a417945138f3f148"
CPP_PIN = "3685f3dea33e3e60683b8301ddc3fcb91183d6994becf80057c9965cca2879f9"
FOLDER = c.ROOT / PIN
BUILD = CACHE / "divergence-long-build" / PIN
BINARY = BUILD / "bridge"


def schedule():
    short.schedule()
    check(PLAN["digest"] == PIN == stamp({k: v for k, v in PLAN.items() if k != "digest"})
          and PLAN["afterLong"] == future.PIN and PLAN["requiresShort"] == short.PIN
          and PLAN["lanes"] == future.PLAN["lanes"][1:]
          and PLAN["autoStart"] is False and PLAN["autoTransfer"] is False, "Unbound Long plan")
    for field in ("seed", "registry", "source", "sourceReceipt", "proposal", "context",
                  "execution", "reference", "edited", "coupling", "commit", "closeRows"):
        check(PLAN[field] == short.PLAN[field], "Changed P119 policy")
    return [dict(index=i, variant="P119", suite="gpqa-long", cap=4096, id=q)
            for i, q in enumerate(PLAN["lanes"][0]["ids"])]


def bridge_source():
    # Keep Short's compiled identity intact. Specialize only the input cap and clone self-test.
    source = short.CPP.read_bytes()
    check(sha(source) == CPP_PIN, "Unreviewed native source")
    for old in (b"cap == 1024", b"i < 1024", b"1024 clone checks"):
        check(source.count(old) == 1, "Unexpected bridge layout")
        source = source.replace(old, old.replace(b"1024", b"4096"))
    return source


def smoke(exe):
    result = subprocess.run([exe, "--smoke"], capture_output=True, check=True, timeout=20)
    check(result.stdout.strip() == b"4096 clone checks", "Sampler clone drift")


def compile_only(headers):
    """No model, lock, scheduler, trial directory or Short build is touched."""
    schedule()
    library = metal.HOME / ("llama-" + PROFILE["release"])
    source = bridge_source()
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)
        for name, digest in PROFILE["headers"].items():
            data = (headers / name).read_bytes()
            check(sha(data) == digest, "Header mismatch")
            (path / name).write_bytes(data)
        exe = path / "bridge"
        subprocess.run(["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2",
                        "-Wall", "-Wextra", "-Werror", "-I", path, "-x", "c++", "-", "-L", library,
                        "-Wl,-rpath," + str(library), "-lllama", "-lggml", "-lggml-cpu", "-lggml-base",
                        "-o", exe], input=source, check=True)
        smoke(exe)
        check(BUILD.resolve() == BUILD and not BINARY.is_symlink(), "Unsafe build path")
        BUILD.mkdir(mode=0o700, parents=True, exist_ok=True)
        if not BINARY.exists():
            with BINARY.open("xb") as target:
                target.write(exe.read_bytes())
            BINARY.chmod(0o500)
        check(metal.digest(BINARY) == metal.digest(exe), "Build drift")
        runner.bind(BUILD / "identity.json", dict(binary=metal.digest(exe), source=sha(source)))


def release():
    check(BINARY.resolve() == BINARY and BINARY.is_file() and os.access(BINARY, os.X_OK), "Build first")
    build = dict(binary=metal.digest(BINARY), source=sha(bridge_source()))
    check(read(BUILD / "identity.json") == build, "Long bridge drift")
    return stamp(dict(plan=PIN, short=short.release(), build=build, runner=metal.digest(Path(__file__))))


def closed(folder, plan, protocol, jobs):
    live = read(folder / "live.json")
    check(live["digest"] == plan["digest"] and live["protocol"] == protocol
          and read(folder / "plan.json") == plan and read(folder / "protocol.json") == {"digest": protocol}
          and live["state"] == "complete" and live["current"] is None and not live["holds"]
          and len(live["rows"]) == len(jobs) and re.fullmatch(r"[a-f0-9]{32}", live["session"]),
          "Incomplete or unbound panel")
    for job, row in zip(jobs, live["rows"], strict=True):
        check(all(row[k] == v for k, v in job.items()), "Out-of-order or unpaired grade")
    stop = folder / "stop.json"
    check(not stop.exists() or read(stop)["session"] != live["session"], "Manual pause")
    return live


def verify_row(folder, plan, job, protocol, bank, tok, anchor=None):
    path = folder / str(job["index"])
    row, trace, _, loop = c.first.validated_trace(path, plan, job, protocol, bank[job["id"]], tok)
    check(not loop and row["repeatTokens"] < plan["execution"]["repeatHold"], "Loop requires review")
    if anchor is not None:
        short.check_match(trace["turns"][0]["tokenIds"], read(path / "result.json")["observation"], anchor)
    return row


def prepare():
    """Offline integrity checks only. The parent can still be paused at the Short boundary."""
    jobs = schedule()
    approval = release()
    smoke(BINARY)
    prior, paired, weights = short.prepare()
    completed = closed(short.FOLDER, short.PLAN, prior["approval"], short.schedule())
    tok, bank = c.inputs()
    for job, row in zip(short.schedule(), completed["rows"], strict=True):
        check(verify_row(short.FOLDER, short.PLAN, job, prior["approval"], bank, tok, paired[job["id"]])
              == row, "Short receipt drift")
    # short.prepare authenticates the previous campaign and its decision. Look up by full task identity.
    folder = c.ROOT / c.PIN
    source = read(folder / "live.json")
    receipt = read(folder / "decision.json")
    check(receipt.pop("digest") == stamp(receipt) == PLAN["sourceReceipt"]
          and source["protocol"] == receipt["protocol"] and stamp(source["rows"]) == receipt["grades"],
          "Archived panel drift")
    anchors = {}
    for job in jobs:
        q = job["id"]
        check(len(bank[q]["ids"]) + job["cap"] <= PLAN["context"], "Long prompt exceeds context")
        streams = []
        for arm in (PLAN["reference"], PLAN["edited"]):
            row, = [r for r in source["rows"] if r["id"] == q and r["variant"] == arm]
            check(row["suite"] == job["suite"] and row["cap"] == job["cap"], "Wrong source panel")
            trace = read(folder / str(row["index"]) / "reasoning.json")
            turn, = trace["turns"]
            check(trace["digest"] == c.PIN and trace["protocol"] == source["protocol"]
                  and trace["tag"] == row["tag"] and trace["index"] == row["index"]
                  and turn["promptHash"] == stamp(bank[q]["ids"]) and turn["sequenceHash"] == stamp(turn["tokenIds"])
                  and len(turn["tokenIds"]) == row["generated"], "Source trace mismatch")
            streams.append(turn["tokenIds"])
        anchors[q] = short.parity_anchor(*streams)
    check(approval == release(), "Runtime drift")
    return dict(plan=PIN, approval=approval, parent=prior["parent"], short=stamp(completed["rows"]),
                expected=stamp(anchors), jobs=len(jobs), launched=False, autoTransfer=False), anchors, weights


def after_long(session, evidence):
    """Only under the exclusive lock. Bind to the exact grade sets, including the resumed Short subset."""
    jobs = future.schedule(future.PLAN)
    parent = closed(future.FOLDER, future.PLAN, evidence["parent"], jobs)
    completed = closed(short.FOLDER, short.PLAN, short.release(), short.schedule())
    origin = read(short.FOLDER / "parent.json")
    check(parent["session"] == session and stamp(completed["rows"]) == evidence["short"] and
          origin["plan"] == future.PIN and origin["grades"] == stamp(parent["rows"][:77]),
          "Different parent session or Short grades")
    tok, bank = c.inputs()
    for job, row in zip(jobs, parent["rows"], strict=True):
        check(verify_row(future.FOLDER, future.PLAN, job, evidence["parent"], bank, tok) == row,
              "Primary grade changed")
    return dict(plan=future.PIN, session=session, grades=stamp(parent["rows"][77:]), short=evidence["short"])


class LongRound(c.first.Study):
    """Reuse the GPQA deadline, pause, power, storage, pressure and exclusive-lock protocol."""

    def __init__(self, evidence, anchors, weights, deadline, parent):
        self.plan, self.folder, self.deadline = PLAN, FOLDER, deadline
        self.jobs, self.session, self.holds, self.rows = schedule(), secrets.token_hex(16), [], []
        self.charge = self.interrupted = None
        self.stopping = False
        self.tok, self.bank = c.inputs()
        self.weights, self.anchors = weights, anchors
        self.protocol = evidence["approval"]
        check(self.folder.resolve() == self.folder, "Unsafe output directory")
        self.folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        runner.bind(self.folder / "parent.json", parent)
        runner.bind(self.folder / "plan.json", PLAN)
        runner.bind(self.folder / "protocol.json", {"digest": self.protocol})
        runner.bind(self.folder / "preflight.json", evidence)
        for job in self.jobs:
            path = self.folder / str(job["index"])
            check(path.resolve() == path, "Unsafe job")
            if self.reload(job):
                check(job["index"] == len(self.rows) - 1 and not self.verify(job), "Review existing trial")

    def verify(self, job):
        path = self.folder / str(job["index"])
        q = job["id"]
        row, trace, _, loop = c.first.validated_trace(path, PLAN, job, self.protocol, self.bank[q], self.tok)
        tokens = trace["turns"][0]["tokenIds"]
        data = read(path / "result.json")
        short.check_match(tokens, data["observation"], self.anchors[q])
        return loop or row["repeatTokens"] >= PLAN["execution"]["repeatHold"]

    def trial(self, job, lock):
        check(release() == self.protocol and job == self.jobs[len(self.rows)], "Release or order changed")
        index, q = job["index"], job["id"]
        path = self.folder / str(index)
        path.mkdir(mode=0o700, exist_ok=True)
        check(path.resolve() == path and not self.done(job) and not (path / "result.json").exists(), "Unsafe retry")
        tag = "qw-p119-long-" + secrets.token_hex(8)
        start = time.monotonic()
        current = dict(**job, tag=tag, phase="starting")
        self.interrupted = None
        self.publish("running", current)

        def publish(phase, **metrics):
            runner.save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

        def capture(turns):
            runner.save(path / "reasoning.json", dict(digest=PIN, protocol=self.protocol, index=index,
                                                     tag=tag, turns=turns))

        source = PLAN["edited"]
        with c.model(self.folder, source, self.weights[source]) as gguf, (path / "engine.log").open("w") as log:
            env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
            proc = subprocess.Popen([BINARY, future.ORIGINAL, gguf], cwd=path, env=env,
                                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log,
                                    text=True, start_new_session=True, pass_fds=(lock.fileno(),))

            def work():
                def generate(ids, left, progress):
                    check(left == job["cap"] and len(ids) + left <= PLAN["context"], "Budget drift")
                    return metal.exchange(proc, ids, left, PLAN["seed"], progress)

                check(proc.stdout.readline() == "READY\n", "Metal unavailable")
                metrics = bench_baseline.run((self.tok, generate), self.bank[q], PLAN, capture, publish)
                observation = list(map(int, proc.stdout.readline().split()))
                check(proc.wait(timeout=8) == 0 and len(observation) == 4, "Bridge failed")
                return metrics, observation

            with ThreadPoolExecutor(max_workers=1) as pool:
                task = pool.submit(work)
                try:
                    while not task.done():
                        elapsed = time.monotonic() - start
                        reason = self.guard(True)
                        if elapsed > runner.MAX_SECONDS[job["suite"]]:
                            reason = "watchdog"
                        info = read(path / "progress.json") if (path / "progress.json").exists() else {}
                        if info.get("tag") == tag:
                            current = {**job, **info, "wall": elapsed}
                        if reason:
                            self.interrupted = current
                            runner.save(self.folder / f"interrupted-{tag}.json",
                                        dict(reason=reason, job=job, partial=current, elapsed=elapsed))
                            return reason
                        self.publish("running", current)
                        try:
                            task.result(timeout=4)
                        except TimeoutError:
                            pass
                    metrics, observation = task.result()
                finally:
                    runner.stop(proc)
                    proc.stdin.close()
                    proc.stdout.close()

        tokens = read(path / "reasoning.json")["turns"][0]["tokenIds"]
        short.check_match(tokens, observation, self.anchors[q])
        check(self.protocol == release(), "Runtime drift")
        result = dict(job=job, tag=tag, protocol=self.protocol, wall=time.monotonic() - start,
                      observation=observation, **metrics)
        result["seal"] = stamp(result)
        runner.validate_result(result, job, self.protocol)
        runner.save(path / "result.json", result)
        review = self.verify(job)
        check(self.reload(job), "Uncommitted result")
        return "review" if review else None


def resume(session, approval):
    """Preserve interrupted evidence and never overwrite a settled or unaccounted trial."""
    check(FOLDER.resolve() == FOLDER, "Unsafe panel path")
    if not FOLDER.exists():
        check(not session, "No Long session to resume")
        return []
    live = read(FOLDER / "live.json")
    check(session and live["session"] == session and live["digest"] == PIN and live["protocol"] == approval
          and live["state"] in ("paused", "pressure", "storage", "power") and not live["holds"],
          "Explicit stopped Long session required")
    current = live["current"]
    index = len(live["rows"])
    check(index < len(schedule()) and runner.safety(False)[0] is None, "Long requires review")
    allowed = {str(n) for n in range(index + int(current is not None))}
    check({p.name for p in FOLDER.iterdir() if p.name.isdigit()} == allowed, "Unaccounted jobs")
    if current is not None:
        job = schedule()[index]
        tag = current["tag"]
        path = FOLDER / str(index)
        check(re.fullmatch(r"qw-p119-long-[0-9a-f]{16}", tag) and all(current[k] == v for k,v in job.items())
              and path.resolve() == path and path.is_dir() and not (path / "result.json").exists(), "Unsafe retry")
        note = read(FOLDER / f"interrupted-{tag}.json")
        check(note["reason"] == live["state"] and note["job"] == job and note["partial"] == current,
              "Missing interruption evidence")
        archive = FOLDER / ("attempt-" + tag)
        check(archive.resolve() == archive, "Unsafe archive")
        archive.mkdir(mode=0o700, exist_ok=True)
        runner.bind(archive / "live.json", live)
        for name in ("progress.json", "engine.log", "reasoning.json"):
            source, saved = path / name, archive / name
            check(not source.is_symlink() and not saved.is_symlink(), "Unsafe attempt")
            if source.is_file():
                if not saved.exists():
                    shutil.copyfile(source, saved)
                check(metal.digest(source) == metal.digest(saved), "Archive mismatch")
    return live["rows"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--headers", type=Path, help="Build and smoke-test only")
    modes.add_argument("--approve", help="Explicit approval for this Long release only")
    parser.add_argument("--after-session", help="Completed 217-trial parent session")
    parser.add_argument("--resume-session", help="Paused P119 Long session only")
    parser.add_argument("--deadline", type=int, help="Absolute Unix cutoff")
    args = parser.parse_args()
    os.umask(0o077)
    if args.headers is not None:
        compile_only(args.headers)
        print(json.dumps(dict(plan=PIN, jobs=len(schedule()), cloneChecks=4096, launched=False)))
        return
    evidence, anchors, weights = prepare()
    if args.approve is None:
        print(json.dumps(evidence))
        return
    check(args.approve == evidence["approval"] == release() and args.after_session
          and args.deadline and time.time() < args.deadline, "Missing release, completed parent or deadline")
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        parent = after_long(args.after_session, evidence)
        check(time.time() < args.deadline and release() == args.approve, "Expired or changed release")
        previous = resume(args.resume_session, args.approve)
        trial = LongRound(evidence, anchors, weights, args.deadline, parent)
        check(trial.rows == previous, "Changed Long results")
        short.execute(trial, lock)


if __name__ == "__main__":
    main()
