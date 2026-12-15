"""Independent GPQA investigation. Default to an offline release check. No transfer or handoff."""

import argparse
import fcntl
import json
import os
import secrets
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
from transfer import check, sha, stamp
from transfer_night import read
from ud_future_screen import EVIDENCE, PIN, PLAN, parent, prefix, schedule, screen
from ud_rows import CACHE, CLOSE, HERE, PROFILE, original_rows

CPP = HERE / "ud_future.cpp"
SOURCE = (CPP, Path(__file__), HERE / "ud_future_screen.py", HERE / "ud_live_tasks.py")
BUILD = CACHE / "future-build" / sha(CPP.read_bytes())
BINARY = BUILD / "bridge"
FOLDER = c.ROOT / PIN
ORIGINAL = metal.HOME / PROFILE["shards"][0]["file"]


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


def projection_check():
    """The replay entry reads the original row and captured projection operands only."""
    import numpy as np
    spec = read(HERE.parent / "research" / "screen" / "convergence-plan-v1.json")
    archive = CACHE / "development" / spec["capture"] / "observations.npz"
    check(metal.digest(archive) == spec["observations"], "Capture drift")
    with np.load(archive, allow_pickle=False) as data:
        mask = np.cumsum(data["seq"] != data["sample"], axis=1) == 0
        inputs = data["h"][mask].astype("<f4")
        expected = data["heads"][mask][:, 0]
    check(inputs.shape == (3019, 2048), "Capture support changed")
    raw = subprocess.run([BINARY, "--replay", ORIGINAL], input=inputs.tobytes(),
                         capture_output=True, check=True, timeout=30)
    actual = np.frombuffer(raw.stdout, dtype="<f4")
    check(actual.shape == expected.shape, "Incomplete replay")
    error = float(np.max(np.abs(actual - expected)))
    check(error <= PLAN["execution"]["maxLogitError"], "Cannot restore the native CLOSE score")
    return {"states": len(actual), "maximumError": error}


def release():
    check(BINARY.resolve() == BINARY and BINARY.is_file() and os.access(BINARY, os.X_OK), "Build first")
    build = dict(binary=metal.digest(BINARY), source=metal.digest(CPP))
    check(read(BUILD / "identity.json") == build, "Bridge drift")
    return stamp(dict(plan=PIN, runtime=runner.identity(c.first.PARENT), binary=build,
                      evidence=metal.digest(EVIDENCE), sources={p.name: metal.digest(p) for p in SOURCE},
                      campaign={name: metal.digest(HERE / name) for name in c.SOURCES}))


def prepare():
    trials = schedule(PLAN)
    receipt, anchors = screen()
    check(receipt == read(EVIDENCE) and receipt["digest"] == "336599a17e65bfa9d694b33ee2e3c3b91493c46bc49fdf9c2ecd65c2de56a1a7",
          "Historical screen changed")
    rows = c.candidate_rows()
    check(rows["Original"] == original_rows()[0], "Original row changed")
    for arm in PLAN["variants"]:
        check(sha(rows[parent(arm)]) == PLAN["closeRows"][arm], "Wrong initial row")
    digest = release()
    evidence = dict(approval=digest, plan=PIN, evidence=receipt["digest"], projection=projection_check(),
                    panels={l["suite"]:sum(j["suite"] == l["suite"] for j in trials) for l in PLAN["lanes"]},
                    autoTransfer=False, launched=False)
    return evidence, anchors, rows


def match(arm, tokens, anchor):
    # Every arm, including controls, must reproduce the archived prefix. An
    # unfinished answer must match in full. An unchanged control must also end identically.
    check(stamp(prefix(tokens)) == anchor[0], "First CLOSE prefix drift")
    policy = PLAN["afterClose"][arm]
    if policy == "keep":
        check(stamp(tokens) == anchor[1], "Control stream drift")
    if policy == "mask":
        check(tokens.count(CLOSE) <= 1, "Mask failed")


def passive(tokens, status, key, values):
    """Coverage of a nominated pair only. No replacement of any generated answer."""
    n, a, b, d = values
    end = len(prefix(tokens)) - 1 if CLOSE in tokens else len(tokens)
    check(n == sum(t < end for t in PLAN["observation"]["steps"]), "Observation schedule drift")
    direct = tokens[end + 1] - 32 if end + 1 < len(tokens) else -1
    check(a == (direct if 0 <= direct < 4 else -1) and b in range(-1, 4) and d in range(-1, 4),
          "Invalid observation")
    if status not in ("correct", "wrong") or not n or min(a, b, d) < 0:
        return None
    check(a not in (b, d) and (a == key) == (status == "correct"), "Ambiguous natural letter")
    nominee = b if b == d else 6 - a - b - d
    return dict(terminal=key in (a, b), history=key in (a, d), fourth=key in (a, nominee))


class FutureRound(c.first.Study):
    """Reuse the GPQA deadline, pause, power, storage, pressure and exclusive-lock protocol."""

    def __init__(self, evidence, anchors, weights, deadline):
        self.plan, self.folder, self.deadline = PLAN, FOLDER, deadline
        self.jobs, self.session, self.holds, self.rows = schedule(PLAN), secrets.token_hex(16), [], []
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
        q, arm = job["id"], job["variant"]
        row, trace, _, loop = c.first.validated_trace(path, PLAN, job, self.protocol, self.bank[q], self.tok)
        tokens = trace["turns"][0]["tokenIds"]
        match(arm, tokens, self.anchors[parent(arm), q])
        data = read(path / "result.json")
        check(data["closes"] == tokens.count(CLOSE), "CLOSE count drift")
        if arm == "Original":
            expected = passive(tokens, row["gpqaStatus"], self.bank[q]["expected"], data["observation"])
            check(data["coverage"] == expected, "Passive observation changed")
        return loop or row["repeatTokens"] >= PLAN["execution"]["repeatHold"]

    def trial(self, job, lock):
        check(release() == self.protocol, "Release changed")
        index, arm, q = job["index"], job["variant"], job["id"]
        path = self.folder / str(index)
        path.mkdir(mode=0o700, exist_ok=True)
        check(path.resolve() == path and not self.done(job) and not (path / "result.json").exists(), "Unsafe retry")
        tag = "qw-future-" + secrets.token_hex(8)
        start = time.monotonic()
        current = dict(**job, tag=tag, phase="starting")
        self.interrupted = None
        self.publish("running", current)

        def publish(phase, **metrics):
            runner.save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

        def capture(turns):
            runner.save(path / "reasoning.json", dict(digest=PIN, protocol=self.protocol, index=index,
                                                     tag=tag, turns=turns))

        source = parent(arm)
        with c.model(self.folder, source, self.weights[source]) as gguf, (path / "engine.log").open("w") as log:
            env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
            proc = subprocess.Popen([BINARY, gguf, ORIGINAL, PLAN["afterClose"][arm]], cwd=path, env=env,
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
        match(arm, tokens, self.anchors[source, q])
        check(self.protocol == release(), "Runtime drift")
        result = dict(job=job, tag=tag, protocol=self.protocol, wall=time.monotonic() - start,
                      closes=tokens.count(CLOSE), **metrics)
        if arm == "Original":
            result["observation"] = observation
            result["coverage"] = passive(tokens, metrics["gpqaStatus"], self.bank[q]["expected"], observation)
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
    mode.add_argument("--approve", help="Run this release under the exclusive lock")
    parser.add_argument("--deadline", type=int, help="Unix time at which the run must stop")
    args = parser.parse_args()
    os.umask(0o077)
    if args.headers is not None:
        compile_only(args.headers)
    evidence, anchors, weights = prepare()
    if args.approve is None:
        print(json.dumps(evidence))
        return
    check(args.approve == evidence["approval"] == release() and args.deadline and time.time() < args.deadline,
          "Release approval and a future deadline are required")
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        run = FutureRound(evidence, anchors, weights, args.deadline)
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


if __name__ == "__main__":
    main()
