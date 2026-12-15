"""P119.v1 native parity pilot. The observer never receives a replay decision or a key."""

import argparse
import fcntl
import json
import os
import re
import secrets
import shutil
import signal
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import bench_baseline
import bench_metal as metal
import bench_runner as runner
import ud_campaign as c
import ud_future as future
from transfer import check, sha, stamp
from transfer_night import read
from ud_rows import CACHE, CLOSE, HERE, PROFILE

PLAN = read(HERE / "bench-ud-divergence-v1.json")
PIN = "2e44ec2e99b31e774a449f6df3735e4f0ff8d9181bdfa57240873841baa85fb9"
CPP = HERE / "ud_divergence.cpp"
BUILD = CACHE / "divergence-build" / sha(CPP.read_bytes())
BINARY = BUILD / "bridge"
FOLDER = c.ROOT / PIN
ORIGINAL = future.ORIGINAL
ORDER = CACHE / "short-supplement.json"


def schedule():
    check(PIN == PLAN["digest"] == stamp({k: v for k, v in PLAN.items() if k != "digest"})
          and PLAN["source"] == c.PIN and PLAN["afterShort"] == future.PIN
          and PLAN["sourceReceipt"] == future.PLAN["sourceReceipt"]
          and PLAN["registry"] == stamp(PROFILE) and PLAN["lanes"] == future.PLAN["lanes"][:1]
          and PLAN["seed"] == PROFILE["seed"] and PLAN["autoTransfer"] is False, "Unbound P119 plan")
    return [dict(index=i, variant="P119", suite="gpqa-short", cap=1024, id=q)
            for i, q in enumerate(PLAN["lanes"][0]["ids"])]


def compile_only(headers):
    """Compile the reviewed source against the installed library. No model initialization."""
    metal.identity(PROFILE)
    lib = metal.HOME / ("llama-" + PROFILE["release"])
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)
        for name, digest in PROFILE["headers"].items():
            data = (headers / name).read_bytes()
            check(sha(data) == digest, "Unexpected header")
            (path / name).write_bytes(data)
        exe = path / "bridge"
        subprocess.run(["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2",
                        "-Wall", "-Wextra", "-Werror", "-I", path, CPP, "-L", lib,
                        "-Wl,-rpath," + str(lib), "-lllama", "-lggml", "-lggml-cpu", "-lggml-base",
                        "-o", exe], check=True)
        check(BUILD.resolve() == BUILD, "Unsafe build directory")
        BUILD.mkdir(mode=0o700, parents=True, exist_ok=True)
        if not BINARY.exists():
            with BINARY.open("xb") as target:
                target.write(exe.read_bytes())
            BINARY.chmod(0o500)
        check(BINARY.resolve() == BINARY and metal.digest(BINARY) == metal.digest(exe), "Build drift")
        runner.bind(BUILD / "identity.json", {"binary": metal.digest(exe), "source": metal.digest(CPP)})


def release():
    check(BINARY.resolve() == BINARY and BINARY.is_file() and os.access(BINARY, os.X_OK), "Build first")
    build = dict(binary=metal.digest(BINARY), source=metal.digest(CPP))
    check(read(BUILD / "identity.json") == build, "P119 bridge drift")
    return stamp(dict(plan=PIN, parent=future.release(), build=build, runner=metal.digest(Path(__file__))))


def parity_anchor(base, edit):
    """For the auditor only. The native process has already committed before comparison."""
    for i, (x, y) in enumerate(zip(base, edit)):
        if x == CLOSE or x in bench_baseline.EOS or y in bench_baseline.EOS or x != y:
            take = x != CLOSE and x not in bench_baseline.EOS and y == CLOSE
            return [i, x, y, int(take)], stamp(edit if take else base)
    check(base and base == edit, "Unequal streams without a decision")
    return [len(base) - 1, base[-1], edit[-1], 0], stamp(base)


def check_match(tokens, observation, anchor):
    check(observation == anchor[0], "First decision differs from paired replay")
    check(stamp(tokens) == anchor[1], "Selected token sequence or termination differs")


def prepare(prepared_parent=None):
    jobs = schedule()
    approval = release()
    result = subprocess.run([BINARY, "--smoke"], capture_output=True, check=True, timeout=20)
    check(result.stdout.strip() == b"1024 clone checks", "Synthetic clone check failed")
    parent, _, weights = prepared_parent if prepared_parent is not None else future.prepare()
    check(parent["approval"] == future.release(), "Changed parent release")
    for name, digest in PLAN["closeRows"].items():
        check(sha(weights[name]) == digest, "Changed Q6_K row")
    # future.prepare() authenticates the 248 source records. Bind both exact local streams again.
    directory = c.ROOT / c.PIN
    source = read(directory / "live.json")
    receipt = read(directory / "decision.json")
    check(receipt.pop("digest") == stamp(receipt) == PLAN["sourceReceipt"]
          and source["protocol"] == receipt["protocol"] and stamp(source["rows"]) == receipt["grades"],
          "Source drift")
    expected = {}
    for job in jobs:
        paths = []
        for arm in (PLAN["reference"], PLAN["edited"]):
            row, = [r for r in source["rows"] if r["id"] == job["id"] and r["variant"] == arm]
            trace = read(directory / str(row["index"]) / "reasoning.json")
            turn, = trace["turns"]
            check(trace["digest"] == c.PIN and trace["tag"] == row["tag"]
                  and trace["protocol"] == source["protocol"] and trace["index"] == row["index"]
                  and row["cap"] == job["cap"] and row["suite"] == job["suite"]
                  and len(turn["tokenIds"]) == row["generated"]
                  and stamp(turn["tokenIds"]) == turn["sequenceHash"], "Unmatched archive")
            paths.append(turn)
        check(paths[0]["promptHash"] == paths[1]["promptHash"], "Prompt mismatch")
        expected[job["id"]] = parity_anchor(*(turn["tokenIds"] for turn in paths))
    check(release() == approval, "Runtime changed during preflight")
    return dict(plan=PIN, approval=approval, parent=parent["approval"], expected=stamp(expected),
                jobs=len(jobs), launched=False, autoTransfer=False), expected, weights


def after_short(session, parent_protocol):
    """Require the sealed Short boundary under exclusive lock, including all 77 receipts."""
    folder = future.FOLDER
    live = read(folder / "live.json")
    check(live["session"] == session and live["digest"] == future.PIN and live["protocol"] == parent_protocol
          and live["state"] == "paused" and live["current"] is None and not live["holds"]
          and len(live["rows"]) == 77 and read(folder / "plan.json") == future.PLAN
          and read(folder / "protocol.json") == {"digest": parent_protocol}, "Short boundary not reached")
    stop = folder / "stop.json"
    check(not stop.exists() or read(stop)["session"] != session, "Parent pause requested")
    tok, bank = c.inputs()
    for job, row in zip(future.schedule(future.PLAN)[:77], live["rows"], strict=True):
        check(job["suite"] == "gpqa-short", "Unexpected parent lane")
        item, _, _, loop = c.first.validated_trace(folder / str(job["index"]), future.PLAN, job,
                                                 parent_protocol, bank[job["id"]], tok)
        check(item == row and not loop and row["repeatTokens"] < 256, "Short receipt requires review")
    return dict(session=session, grades=stamp(live["rows"]), plan=future.PIN)


class ShortOnly(future.FutureRound):
    """Keep the original schedule sealed. Never dispatch a Long trial in this window."""

    boundary = False

    def trial(self, job, lock):
        if job["suite"] != "gpqa-short" or job["index"] >= 77:
            self.boundary = job["suite"] == "gpqa-long" and job["index"] == len(self.rows) == 77
            return "paused"
        return super().trial(job, lock)


def execute(run, lock):
    signal.signal(signal.SIGTERM, run.interrupt)
    signal.signal(signal.SIGINT, run.interrupt)
    awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
    try:
        run.execute(lock)
    except runner.PreparationStopped:
        return
    except Exception:
        run.publish("review")
        raise
    finally:
        awake.terminate()
        awake.wait()


def resume_point(folder, previous, approval):
    """Revalidate the exact stopped session and preserve an unfinished attempt before retry."""
    live = read(folder / "live.json")
    check(live["digest"] == future.PIN and live["protocol"] == approval and live["session"] == previous
          and live["state"] in ("paused", "pressure") and not live["holds"] and len(live["rows"]) < 77,
          "Expected a paused Short session")
    if live["state"] == "pressure":
        check(runner.safety(False)[0] is None, "Resource hold remains active")
    i = len(live["rows"])
    current = live["current"]
    allowed = {str(n) for n in range(i + int(current is not None))}
    check({p.name for p in folder.iterdir() if p.name.isdigit()} == allowed, "Unaccounted jobs")
    if current is not None:
        job = future.schedule(future.PLAN)[i]
        tag = current["tag"]
        check(re.fullmatch(r"qw-future-[0-9a-f]{16}", tag) and job["suite"] == "gpqa-short"
              and all(current[k] == v for k, v in job.items()), "Interrupted job mismatch")
        stop = read(folder / f"interrupted-{tag}.json")
        path = folder / str(i)
        check(stop["reason"] == live["state"] and stop["partial"] == current and stop["job"] == job
              and path.resolve() == path and path.is_dir() and not (path / "result.json").exists(),
              "Unexpected interruption receipt")
        archive = folder / ("attempt-" + tag)
        check(archive.resolve() == archive, "Unsafe archive path")
        archive.mkdir(mode=0o700, exist_ok=True)
        runner.bind(archive / "live.json", live)
        for name in ("engine.log", "progress.json", "reasoning.json"):
            source, saved = path / name, archive / name
            if source.exists():
                check(source.is_file() and not source.is_symlink() and not saved.is_symlink(), "Unsafe trial file")
                if not saved.exists():
                    shutil.copyfile(source, saved)
                check(sha(saved.read_bytes()) == sha(source.read_bytes()), "Interrupted trace drift")
    return live["rows"]


def start_short(prepared, approval, previous, deadline):
    """A fresh start or an explicitly identified incomplete Short session."""
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        check(time.time() < deadline and approval == prepared[0]["approval"] == future.release(),
              "Expired or changed Short release")
        check(not FOLDER.exists() and not FOLDER.is_symlink(), "Supplement already exists")
        rows = []
        if previous:
            rows = resume_point(future.FOLDER, previous, approval)
        else:
            check(not future.FOLDER.exists(), "Use the matching paused session")
        run = ShortOnly(*prepared, deadline)
        check(run.rows == rows and len(run.jobs) == 217 and not run.plan["screen"]["autoTransfer"]
              and all(all(row[k] == v for k, v in job.items()) for row, job in zip(rows, run.jobs))
              and all(job["suite"] == "gpqa-short" and job["cap"] == 1024 for job in run.jobs[:77])
              and all(job["suite"] == "gpqa-long" for job in run.jobs[77:]), "Unexpected Short schedule")
        runner.save(ORDER, dict(plan=PIN, parent=future.PIN, session=run.session, protocol=approval, deadline=deadline))
        execute(run, lock)
        if run.boundary and not run.stopping and time.time() < deadline:
            return run.session
        return None


class DivergenceRound(c.first.Study):
    """Reuse the GPQA deadline, pause, power, storage, pressure and exclusive-lock protocol."""

    def __init__(self, evidence, anchors, weights, deadline):
        self.plan, self.folder, self.deadline = PLAN, FOLDER, deadline
        self.jobs, self.session, self.holds, self.rows = schedule(), secrets.token_hex(16), [], []
        self.charge = self.interrupted = None
        self.stopping = False
        self.tok, self.bank = c.inputs()
        self.weights, self.anchors = weights, anchors
        self.protocol = evidence["approval"]
        check(self.folder.resolve() == self.folder, "Unsafe output directory")
        self.folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        runner.bind(self.folder / "plan.json", PLAN)
        runner.bind(self.folder / "protocol.json", {"digest": self.protocol})
        runner.bind(self.folder / "preflight.json", evidence)
        for job in self.jobs:
            path = self.folder / str(job["index"])
            check(path.resolve() == path, "Unsafe job")
            if self.reload(job):
                check(not self.verify(job), "Loop requires review")

    def verify(self, job):
        path = self.folder / str(job["index"])
        q = job["id"]
        row, trace, _, loop = c.first.validated_trace(path, PLAN, job, self.protocol, self.bank[q], self.tok)
        tokens = trace["turns"][0]["tokenIds"]
        data = read(path / "result.json")
        check_match(tokens, data["observation"], self.anchors[q])
        return loop or row["repeatTokens"] >= PLAN["execution"]["repeatHold"]

    def trial(self, job, lock):
        check(release() == self.protocol, "Release changed")
        index, q = job["index"], job["id"]
        path = self.folder / str(index)
        path.mkdir(mode=0o700, exist_ok=True)
        check(path.resolve() == path and not self.done(job) and not (path / "result.json").exists(), "Unsafe retry")
        tag = "qw-p119-" + secrets.token_hex(8)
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
            proc = subprocess.Popen([BINARY, ORIGINAL, gguf], cwd=path, env=env,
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
                future = pool.submit(work)
                try:
                    while not future.done():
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
                            future.result(timeout=4)
                        except TimeoutError:
                            pass
                    metrics, observation = future.result()
                finally:
                    runner.stop(proc)
                    proc.stdin.close()
                    proc.stdout.close()

        tokens = read(path / "reasoning.json")["turns"][0]["tokenIds"]
        check_match(tokens, observation, self.anchors[q])
        check(self.protocol == release(), "Runtime drift")
        result = dict(job=job, tag=tag, protocol=self.protocol, wall=time.monotonic() - start,
                      observation=observation, **metrics)
        result["seal"] = stamp(result)
        runner.validate_result(result, job, self.protocol)
        runner.save(path / "result.json", result)
        review = self.verify(job)
        check(self.reload(job), "Uncommitted result")
        return "review" if review else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--headers", type=Path, help="Build and check without inference")
    mode.add_argument("--approve", help="Run the reviewed P119 release only")
    parent = parser.add_mutually_exclusive_group()
    parent.add_argument("--after-session", help="Session of an already sealed Short boundary")
    parent.add_argument("--short-first", help="Additional release approval for the 77 Short trials")
    parser.add_argument("--resume-session", help="Explicitly resume this paused Short session after safety checks")
    parser.add_argument("--deadline", type=int)
    args = parser.parse_args()
    os.umask(0o077)
    if args.headers is not None:
        compile_only(args.headers)
    check(not args.resume_session or args.short_first, "Resume requires Short approval")
    check(not args.short_first or args.approve, "Both releases must be approved")
    prepared = future.prepare() if args.short_first else None
    evidence, anchors, weights = prepare(prepared)
    if args.approve is None:
        print(json.dumps(evidence))
        return
    check(args.approve == evidence["approval"] == release() and (args.after_session or args.short_first)
          and args.deadline and time.time() < args.deadline, "P119 requires approval, a parent and a future deadline")
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    session = args.after_session
    if args.short_first:
        session = start_short(prepared, args.short_first, args.resume_session, args.deadline)
        if session is None:
            return
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        receipt = after_short(session, evidence["parent"])
        check(time.time() < args.deadline and release() == args.approve, "Expired or changed release")
        run = DivergenceRound(evidence, anchors, weights, args.deadline)
        runner.bind(run.folder / "parent.json", receipt)
        execute(run, lock)


if __name__ == "__main__":
    main()
