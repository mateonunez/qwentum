"""Inspect a sealed local plan or release exactly that digest for a private run."""

import argparse
import ctypes
import fcntl
import json
import os
import secrets
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import bench_contract as contract
from bench_agent import engine, row_bytes, row_file, solve
from transfer import PLAN, ROOT, check, sha, stamp
from transfer_guest import (
    ENV,
    MATERIALS,
    assess,
    cleanup,
    collect,
    guest,
    resolve,
    setup,
    shell,
)
from transfer_night import (
    CACHE,
    SAFE,
    awaiting_build,
    guard,
    power,
    preflight,
    read,
    stop,
)

BASE = CACHE / "bench-v2"
LOCK = CACHE / "gpqa.lock"
SOURCES = (
    "bench-v2.json",
    "bench_runner.py",
    "bench_agent.py",
    "bench_contract.py",
    "transfer_guest.py",
    "transfer_agent.py",
    "transfer_environment.py",
    "transfer_sandbox.py",
    "transfer_night.py",
    "transfer_pilot.py",
    "transfer.py",
    "run.py",
    "charge_runner.py",
    "macos_metrics.py",
)
MAX_SECONDS = {"gpqa-short": 600, "gpqa-long": 1800, "baseline": 600, "terminal": 30500, "deepswe": 13000, "nl2repo": 13000}
MIN_DISK = 12 * 1024**3


def save(path, data):
    """Atomic replacement. Each reader sees one complete generation of the record."""
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode())
    os.replace(tmp.name, path)


def bind(path, value):
    if not path.exists():
        save(path, value)
    check(read(path) == value, "Run binding changed")


def environment():
    receipt = read(PLAN.with_name("transfer-environment-v1.json"))
    check(read(MATERIALS.parent / "vm.log") == receipt["isolation"], "Isolation check drift")
    check(read(MATERIALS.parent / "preflight.json") == receipt["preflight"] == ENV, "Staging drift")
    return receipt


NO_TOOLS = ("baseline", "gpqa-short", "gpqa-long")


def is_baseline(plan):
    return plan.get("version") == 4 and plan["lanes"][0]["suite"] in NO_TOOLS


def original_bank(plan):
    if plan["lanes"][0]["suite"] == "baseline":
        import bench_baseline

        return bench_baseline.bank(read(PLAN.with_name("bench-baseline-v1.json")))
    import bench_metal
    import metal_gpqa
    from tokenizers import Tokenizer

    tok = Tokenizer.from_file(str(bench_metal.HOME / "tokenizer.json"))
    return metal_gpqa.bank(tok, plan)


def images_for(suite, name):
    return [] if suite in NO_TOOLS else list(resolve(suite, name))


def identity(plan):
    """Read approved identities and file metadata. Do not initialize a model or read weights."""
    import numpy
    import tokenizers

    from transfer_environment import TOOLS

    check(__debug__ and sys.platform == "darwin", "Requires macOS with assertions")
    if not is_baseline(plan):
        check(
            all((MATERIALS.parent / pkg / "bin/python").is_file() for pkg, *_ in TOOLS.values()),
            "Missing offline parser",
        )
    frozen = contract.registry(plan)
    if plan["version"] == 4:
        import bench_metal

        sources = (*SOURCES, "bench_metal.py", "metal_decode.cpp", "bench-ud-v1.json", "bench-ud-pilot.json")
        if is_baseline(plan):
            sources = tuple(n for n in sources if n != "run.py") + (
                "bench_baseline.py", "bench-baseline-v1.json", "english.txt",
            )
            if plan["lanes"][0]["suite"].startswith("gpqa-"):
                sources += ("metal_gpqa.py", "bench-ud-gpqa.json", "bench-ud-gpqa-fit.json", "unified-plan.json")
                check((CACHE / "gpqa.zip").is_file(), "Missing private GPQA dataset")
        else:
            preflight(bench_metal.HOME / "tokenizer.json")
        source = {name: sha(PLAN.with_name(name).read_bytes()) for name in sources}
        return stamp({
            "plan": plan["digest"], "source": source, "environment": "no-tools" if is_baseline(plan) else environment(),
            "assets": bench_metal.identity(frozen), "python": sys.version,
            "numpy": numpy.__version__, "tokenizers": tokenizers.__version__,
        })

    from run import DIR, ENGINE, GGUF, PLE

    preflight()
    for arm in plan["variants"]:
        row_file(arm, frozen)
    binary = sha(ENGINE.read_bytes())
    check(binary == read(ROOT / "public/benchmark-en.json")["engineSha256"], "Engine drift")
    sources = SOURCES + (("bench-v3.json", "bench-registry-v1.json") if plan["version"] == 3 else ())
    source = {name: sha(PLAN.with_name(name).read_bytes()) for name in sources}
    assets = [
        GGUF,
        PLE,
        DIR / "pack/dense.bin",
        DIR / "pack/index.txt",
        DIR / "profile.bin",
        ROOT / "public/qwen4.bf16",
    ]
    stats = []
    for path in assets:
        info = path.stat()
        check(path.is_file() and info.st_size > 0, "Missing Compact asset")
        stats.append([path.name, info.st_size, info.st_mtime_ns])
    return stamp(
        {
            "plan": plan["digest"],
            "source": source,
            "environment": environment(),
            "engine": binary,
            "assets": stats,
            "python": sys.version,
            "numpy": numpy.__version__,
            "tokenizers": tokenizers.__version__,
        }
    )


class PreparationStopped(Exception):
    """The supervisor has already published the hold or pause reason."""


def verify_materials(folder, plan, heartbeat=None):
    """Only after release, check the exact frozen material tree and the registered model material."""
    import transfer_environment

    def inventory(root):
        return {str(p.relative_to(root)): sha(p.read_bytes()) for p in root.rglob("*") if p.is_file()}

    if plan["version"] == 4:
        import bench_metal

        if is_baseline(plan):
            original_bank(plan)
            bench_metal.verify_weights(contract.registry(plan), heartbeat)
            return
        pilot = preflight(bench_metal.HOME / "tokenizer.json")
    else:
        pilot = preflight()
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        observed = transfer_environment.validate(
            pilot, read(PLAN), read(MATERIALS.parent / "registry-cache.json"), Path(tmp)
        )
        check(observed == ENV and inventory(Path(tmp)) == inventory(MATERIALS), "Sandbox materials drift")
    frozen = contract.registry(plan)
    if plan["version"] == 4:
        bench_metal.verify_weights(frozen, heartbeat)
        return
    for arm in plan["variants"]:
        row_bytes(arm, frozen)


def validate_revision(plan):
    folder = BASE / plan["digest"]
    check(not BASE.is_symlink() and not folder.is_symlink(), "Unsafe run directory")
    for path in BASE.glob("*/plan.json"):
        other = contract.load(path)
        if (other["id"], other["revision"]) == (plan["id"], plan["revision"]):
            check(other == plan and path.parent == folder, "This revision is already bound to another plan")
    return folder


def protocol_hash(runtime, image_ids):
    return stamp({"runtime": runtime, "images": {path.name: ids for path, ids in image_ids.items()}})


def inspect_plan(plan, image_ids=None):
    """No locks, cache writes, parsers, guests, inference or verification on this path."""
    protocol, holds = None, []
    image_ids = {} if image_ids is None else image_ids
    folder = BASE / plan["digest"]
    try:
        validate_revision(plan)
    except (OSError, ValueError):
        holds.append({"reason": "revision"})
    try:
        runtime = identity(plan)
        check(LOCK.is_file() and not LOCK.is_symlink(), "Missing shared lock")
        if (folder / "plan.json").exists():
            check(contract.load(folder / "plan.json") == plan, "Plan drift")
    except (ImportError, OSError, ValueError, KeyError, RuntimeError):
        holds.append({"reason": "runtime"})
    for lane in plan["lanes"]:
        suite = lane["suite"]
        for name in lane["ids"]:
            try:
                images = images_for(suite, name)
                binding = folder / f"images-{suite}-{name}.json"
                if binding.exists():
                    check(read(binding) == images, "Image drift")
                image_ids[binding] = images
            except (OSError, ValueError, RuntimeError, subprocess.SubprocessError, KeyError, IndexError):
                holds.append({"suite": suite, "id": name, "reason": "image"})
    if not holds:
        protocol = protocol_hash(runtime, image_ids)
        binding = folder / "protocol.json"
        if binding.exists() and read(binding) != {"digest": protocol}:
            holds.append({"reason": "runtime"})
    return {"ready": not holds, "digest": plan["digest"], "protocol": protocol, "holds": holds}


def safety(active):
    import macos_metrics as mac

    ac, charge = power()
    pressure = mac._read(lambda: mac._kernel(b"kern.memorystatus_vm_pressure_level", ctypes.c_int()).value)
    reason = guard(ac, charge, active, pressure)
    if not reason and shutil.disk_usage(BASE).free < MIN_DISK:
        reason = "storage"
    return reason, charge


def validate_result(data, job, protocol):
    check(data["job"] == job and data["protocol"] == protocol, "Unexpected result binding")
    check(
        0 < data["generated"] <= job["cap"] and 0 <= data["reasoning"] <= data["generated"],
        "Unexpected token counts",
    )
    check(data["end"] in ("submitted", "invalid", "limit", "turns", "prefill"), "Unknown termination")
    check(0 <= data["reward"] <= 1 and data["wall"] >= data["active"] > 0, "Invalid result")
    check(data["seal"] == stamp({k: v for k, v in data.items() if k != "seal"}), "Result drift")
    row = dict(**job, tag=data["tag"], **{k: data[k] for k in SAFE if k in data})
    if job["suite"] in NO_TOOLS:
        check(type(data["repeatTokens"]) is int and 0 <= data["repeatTokens"] <= data["reasoning"],
              "Invalid repeat measure")
        check(data["end"] in ("submitted", "invalid", "limit") and data["reward"] in (0, 1)
              and (not data["reward"] or data["end"] == "submitted"), "Invalid baseline grade")
        row["repeatTokens"] = data["repeatTokens"]
        if job["suite"].startswith("gpqa-"):
            outcome = {"submitted": "correct" if data["reward"] else "wrong",
                       "limit": "unfinished", "invalid": "invalid"}[data["end"]]
            check(data["gpqaStatus"] == outcome and type(data["naturalEnd"]) is bool, "GPQA status drift")
            check(data["naturalEnd"] or data["generated"] == job["cap"], "Truncated GPQA response")
            row.update(gpqaStatus=outcome, naturalEnd=data["naturalEnd"])
    return row


def worker(folder, plan, protocol, job, tag, images):
    suite, name = job["suite"], job["id"]
    image_ids = {}
    for lane in plan["lanes"]:
        for task in lane["ids"]:
            binding = folder / f"images-{lane['suite']}-{task}.json"
            image_ids[binding] = read(binding)
    check(
        protocol_hash(identity(plan), image_ids) == protocol
        and image_ids[folder / f"images-{suite}-{name}.json"] == images == images_for(suite, name),
        "Worker inputs changed",
    )
    path = folder / str(job["index"])
    path.mkdir(exist_ok=True)
    check(not path.is_symlink() and not (path / "result.json").exists(), "Unsafe slot or already graded")
    artifact = path / "submission.bin"
    checkpoint = path / "checkpoint.json"
    trace = path / "reasoning.json"

    def publish(phase, **metrics):
        save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

    def capture(turns):
        save(
            trace,
            {
                "digest": plan["digest"],
                "protocol": protocol,
                "index": job["index"],
                "tag": tag,
                "turns": turns,
            },
        )

    if is_baseline(plan):
        import bench_baseline
        import bench_metal

        start = time.monotonic()
        publish("starting")
        question = original_bank(plan)[name]
        with bench_metal.engine(path, job["variant"], plan) as session:
            metrics = bench_baseline.run(session, question, plan, capture, publish)
        check(stamp(read(trace)["turns"]) == metrics["turnsHash"], "Baseline trace drift")
        row = dict(job=job, protocol=protocol, tag=tag, wall=time.monotonic() - start, **metrics)
        row["seal"] = stamp(row)
        validate_result(row, job, protocol)
        save(path / "result.json", row)
        return
    if not checkpoint.exists():
        start = time.monotonic()
        publish("starting")
        with guest(tag, suite, images[0]) as run:
            cwd, text = setup(run, suite, name)
            if plan["version"] == 4:
                from bench_metal import engine as open_session
            else:
                open_session = engine
            with open_session(path, job["variant"], plan) as session:
                metrics = solve(
                    session, text, job["cap"], lambda cmd: shell(run, cwd, cmd), publish, capture, plan
                )
            payload = collect(run, suite, name)
            artifact.write_bytes(payload)
        data = dict(
            job=job,
            protocol=protocol,
            images=images,
            artifact=sha(payload),
            turnsHash=stamp(read(trace)["turns"]),
            inferenceWall=time.monotonic() - start,
            **metrics,
        )
        save(checkpoint, {**data, "seal": stamp(data)})
    saved = read(checkpoint)
    check(saved.pop("seal") == stamp(saved), "Checkpoint drift")
    payload = artifact.read_bytes()
    turns = read(trace)["turns"]
    check(
        saved["job"] == job
        and saved["protocol"] == protocol
        and saved["images"] == images
        and sha(payload) == saved["artifact"]
        and stamp(turns) == saved["turnsHash"]
        and sum(t["emitted"] for t in turns) == saved["generated"]
        and sum(t["reasoning"] for t in turns) == saved["reasoning"],
        "Submission drift",
    )
    # Grader retries carry the identical saved turns under the new attempt tag.
    capture(turns)
    publish("verifying", **{k: saved[k] for k in SAFE if k in saved})
    start = time.monotonic()
    with guest(tag, suite, images[1]) as run:
        result = assess(run, suite, name, payload)
    secs = time.monotonic() - start
    row = dict(**saved, tag=tag, **result, verifySeconds=secs, wall=saved["inferenceWall"] + secs)
    row["seal"] = stamp(row)
    validate_result(row, job, protocol)
    save(path / "result.json", row)


class Run:
    def __init__(self, plan, protocol, folder):
        self.plan, self.protocol, self.folder = plan, protocol, folder
        self.jobs = contract.jobs(plan)
        self.session = secrets.token_hex(16)
        self.holds = []
        self.rows = []
        self.charge = None
        self.interrupted = None
        self.stopping = False
        for job in self.jobs:
            self.reload(job)

    def reload(self, job):
        path = self.folder / str(job["index"]) / "result.json"
        if path.exists():
            row = validate_result(read(path), job, self.protocol)
            if row not in self.rows:
                check(not self.done(job), "Duplicated grade")
                self.rows.append(row)
            return True
        return False

    def done(self, job):
        return any(row["index"] == job["index"] for row in self.rows)

    def publish(self, state, current=None):
        if current is None and state in ("paused", "power", "storage", "pressure", "watchdog"):
            current = self.interrupted
        save(
            self.folder / "live.json",
            {
                "digest": self.plan["digest"],
                "protocol": self.protocol,
                "session": self.session,
                "state": state,
                "updated": int(time.time() * 1000),
                "current": current,
                "charge": self.charge,
                "rows": sorted(self.rows, key=lambda row: row["index"]),
                "holds": self.holds,
            },
        )

    def interrupt(self, *_):
        self.stopping = True

    def guard(self, active):
        path = self.folder / "stop.json"
        if self.stopping or (
            path.exists() and read(path) == {"digest": self.plan["digest"], "session": self.session}
        ):
            return "paused"
        reason, self.charge = safety(active)
        return reason

    def await_ready(self, active):
        while True:
            reason = self.guard(active)
            if reason:
                self.publish(reason)
                if reason != "power":
                    return False
                active = False
            elif not is_baseline(self.plan) and awaiting_build():
                self.publish("preparing")
            else:
                return True
            time.sleep(5)

    def attempt(self, job, lock):
        suite, name, index = job["suite"], job["id"], job["index"]
        images = images_for(suite, name)
        check(read(self.folder / f"images-{suite}-{name}.json") == images, "Image drift")
        reason = self.guard(True)
        if reason:
            return reason
        tag = "qw-pilot-" + secrets.token_hex(8)
        request = {
            "tag": tag,
            "parent": os.getpid(),
            "index": index,
            "images": images,
            "digest": self.plan["digest"],
            "protocol": self.protocol,
            "session": self.session,
        }
        save(self.folder / "request.json", request)
        cmd = [
            sys.executable,
            "-B",
            "-u",
            __file__,
            "--plan",
            str(self.folder / "plan.json"),
            "--worker",
            tag,
            "--fd",
            str(lock.fileno()),
        ]
        path = self.folder / str(index) / "progress.json"
        start = time.monotonic()
        reason = None
        self.interrupted = None
        self.publish("running", dict(**job, tag=tag, phase="starting"))
        proc = subprocess.Popen(cmd, start_new_session=True, pass_fds=(lock.fileno(),))
        try:
            while proc.poll() is None:
                reason = self.guard(True)
                if not reason and time.monotonic() - start > MAX_SECONDS[suite]:
                    reason = "watchdog"
                if reason:
                    break
                update = read(path) if path.exists() else {}
                if update.get("tag") != tag:
                    update = {"tag": tag, "phase": "starting"}
                self.publish("running", {**job, **update, "wall": time.monotonic() - start})
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    pass
        finally:
            stop(proc)
            if suite not in NO_TOOLS:
                cleanup(tag)
        graded = self.reload(job)
        if reason:
            # Partial attempts never enter the ranking. Preserve their cost separately.
            if not graded:
                progress = read(path) if path.exists() else {}
                partial = progress if progress.get("tag") == tag else {"tag": tag, "phase": "starting"}
                self.interrupted = {**job, **partial, "wall": time.monotonic() - start}
                save(
                    self.folder / f"interrupted-{tag}.json",
                    {
                        "reason": reason,
                        "job": job,
                        "partial": partial,
                        "elapsed": time.monotonic() - start,
                    },
                )
            return reason
        if proc.returncode or not graded:
            return "infrastructure"
        return None

    def supervise(self, lock):
        self.publish("checking")
        if len(self.rows) == len(self.jobs):
            self.publish("complete")
            return
        if not self.await_ready(False):
            return

        # Large GGUFs can take longer than the dashboard freshness window to hash.
        def heartbeat():
            if not self.await_ready(False):
                raise PreparationStopped
            self.publish("preparing")

        self.publish("preparing")
        try:
            verify_materials(self.folder, self.plan, heartbeat)
        except PreparationStopped:
            return
        ready = False
        for job in self.jobs:
            while not self.done(job):
                if not self.await_ready(ready):
                    return
                reason = self.attempt(job, lock)
                ready = True
                if (not reason and job["suite"].startswith("gpqa-")
                        and any(r["index"] == job["index"] and r["repeatTokens"] >= 256 for r in self.rows)):
                    # Preserve the full grade. Review sustained repetition before launching another trial.
                    self.publish("review")
                    return
                if reason == "power":
                    self.publish("power")
                    ready = False
                elif reason:
                    if reason == "infrastructure":
                        self.holds.append(dict(**job, reason=reason))
                        self.publish("review")
                    else:
                        self.publish(reason)
                    return
        self.publish("complete")


def check_worker(args, plan):
    fd = args.fd
    check(fd is not None and os.path.samestat(os.fstat(fd), LOCK.stat()), "Missing inherited lock")
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    folder = BASE / plan["digest"]
    req = read(folder / "request.json")
    live = read(folder / "live.json")
    check(
        req["parent"] == os.getppid()
        and args.worker == req["tag"]
        and req["session"] == live["session"]
        and live["state"] == "running"
        and live["current"]["tag"] == args.worker
        and live["current"]["index"] == req["index"]
        and live["digest"] == req["digest"] == plan["digest"]
        and live["protocol"] == req["protocol"],
        "Invalid worker request",
    )
    job = contract.jobs(plan)[req["index"]]

    # SIGTERM from this run's supervisor should unwind the sandbox and model clone.
    def unwind(*_):
        raise SystemExit(143)

    signal.signal(signal.SIGTERM, unwind)
    worker(folder, plan, req["protocol"], job, req["tag"], req["images"])


def release(plan, approval, expected_protocol=None):
    contract.validate(plan)
    check(approval == plan["digest"], "Explicit approval for this exact digest is required")
    check(LOCK.is_file() and not LOCK.is_symlink(), "Missing shared lock")
    with LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        folder = validate_revision(plan)
        folder.mkdir(parents=True, mode=0o700, exist_ok=True)
        bind(folder / "plan.json", plan)
        image_ids = {}
        status = inspect_plan(plan, image_ids)
        if not status["ready"]:
            print(json.dumps(status))
            return 1
        if expected_protocol is not None:
            check(status["protocol"] == expected_protocol, "Preflight identity changed")
        for path, images in image_ids.items():
            bind(path, images)
        bind(folder / "protocol.json", {"digest": status["protocol"]})
        run = Run(plan, status["protocol"], folder)
        signal.signal(signal.SIGTERM, run.interrupt)
        signal.signal(signal.SIGINT, run.interrupt)
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            run.supervise(lock)
        except Exception:
            run.publish("review")
            raise
        finally:
            awake.terminate()
            awake.wait()
        return 0 if len(run.jobs) == len(run.rows) else 1


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--check", action="store_true", help="Read-only prerequisite inspection")
    modes.add_argument("--run", action="store_true", help="Start or resume the approved digest")
    modes.add_argument("--worker", help=argparse.SUPPRESS)
    parser.add_argument("--fd", type=int, help=argparse.SUPPRESS)
    parser.add_argument("--plan", type=Path, required=True)
    parser.add_argument("--approve", help="Operator-approved SHA-256 digest")
    parser.add_argument("--protocol", help="Expected protocol hash from the read-only check")
    args = parser.parse_args()
    os.umask(0o077)
    plan = contract.load(args.plan)
    if args.check:
        result = inspect_plan(plan)
        print(json.dumps(result))
        return 0 if result["ready"] else 1
    if args.worker:
        check_worker(args, plan)
        return 0
    return release(plan, args.approve, args.protocol)


if __name__ == "__main__":
    sys.exit(main())
