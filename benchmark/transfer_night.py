"""One session-local, charge-aware Original pilot. No comparison entry point."""

import argparse
import fcntl
import json
import os
import secrets
import shutil
import signal
import subprocess
import sys
import time
import traceback

from charge_runner import STOP_AT, THRESHOLD
from charge_runner import power as command_power
from transfer import ROOT, check, sha, stamp
from transfer_agent import engine, solve
from transfer_guest import ENV, assess, cleanup, collect, guest, resolve, setup, shell
from transfer_pilot import PILOT, prepare, review, trials

CACHE = ROOT / ".bench-cache"
DIR = CACHE / "original-night-v2"
SOURCE = ("transfer_agent.py", "transfer_night.py", "transfer_guest.py", "transfer_pilot.py")
SAFE = (
    "end",
    "reward",
    "generated",
    "reasoning",
    "active",
    "inputs",
    "toolSeconds",
    "verifySeconds",
    "turns",
    "wall",
    "passed",
    "expected",
)


def read(path):
    return json.loads(path.read_bytes())


def save(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, allow_nan=False, sort_keys=True))
    tmp.replace(path)


def key(job):
    return "-".join(map(str, job))


def identity(pilot):
    return stamp(
        {
            "pilot": stamp(pilot),
            "environment": ENV,
            "sources": {name: sha(PILOT.with_name(name).read_bytes()) for name in SOURCE},
        }
    )


def preflight(tokenizer=None):
    pilot = prepare() if tokenizer is None else prepare(tokenizer)
    check(read(PILOT) == pilot and stamp(pilot) == ENV["plan"], "Pilot mismatch")
    for batch in ("focus-v1", "temporal-v1", "temporal-v2", "temporal-v3"):
        report = ROOT / "public" / f"dimension-gpqa-{batch}.json"
        check(
            read(CACHE / f"gpqa-{batch}.exit.json") == {"exit": 0, "sha256": sha(report.read_bytes())}
            and read(report)["status"] == "complete",
            "GPQA receipt mismatch",
        )
    return pilot


def power():
    # A busy Mac can delay creation of a pmset subprocess. Read the actual
    # source (distinct from the charging indicator) from IOKit first.
    import ctypes as c

    import macos_metrics as mac

    source = mac._bind(mac.io, "IOPSGetProvidingPowerSourceType", mac.ptr, mac.ptr)
    equal = mac._bind(mac.cf, "CFEqual", c.c_bool, mac.ptr, mac.ptr)
    try:
        with mac._owned(mac.power_info()) as info, mac._key(b"AC Power") as ac:
            value = source(info)
            percent, _charging = mac._battery()
            if value and percent is not None and 0 <= percent <= 100:
                return equal(value, ac), percent
    except OSError:
        pass
    return command_power()


def guard(ac, charge, active, pressure):
    if pressure is None or pressure >= 4:
        return "pressure"
    if not ac or charge is None or charge <= STOP_AT or (not active and charge < THRESHOLD):
        return "power"
    return None


def safety(ac, charge, active):
    import ctypes as c

    import macos_metrics as mac

    pressure = mac._read(lambda: mac._kernel(b"kern.memorystatus_vm_pressure_level", c.c_int()).value)
    reason = guard(ac, charge, active, pressure)
    if reason:
        return reason
    if shutil.disk_usage(DIR).free < 12 * 1024**3:
        return "storage"
    return None


def worker(pilot, job, tag, digest, images):
    suite, name, cap = job
    folder = DIR / key(job)
    folder.mkdir(exist_ok=True)
    check(identity(pilot) == digest and list(resolve(suite, name)) == images, "Runtime drift")
    image_record = DIR / f"images-{suite}-{name}.json"
    if not image_record.exists():
        save(image_record, images)
    check(read(image_record) == images, "Image change across caps")
    check(not (folder / "result.json").exists(), "Already graded")
    progress = folder / "progress.json"
    checkpoint = folder / "checkpoint.json"
    artifact = folder / "submission.bin"

    def publish(phase="generating", **metrics):
        save(progress, {"tag": tag, "phase": phase, **metrics})

    if not checkpoint.exists():
        start = time.monotonic()
        publish("starting")
        with guest(tag, suite, images[0]) as run:
            cwd, text = setup(run, suite, name)
            with engine(folder, pilot["variants"][0], cap) as session:
                metrics = solve(session, text, cap, lambda cmd: shell(run, cwd, cmd), publish)
            payload = collect(run, suite, name)
            artifact.write_bytes(payload)
            save(
                checkpoint,
                dict(
                    job=job,
                    digest=digest,
                    images=images,
                    artifact=sha(payload),
                    inferenceWall=time.monotonic() - start,
                    **metrics,
                ),
            )
    saved = read(checkpoint)
    data = artifact.read_bytes()
    check(
        saved["job"] == list(job)
        and saved["digest"] == digest
        and saved["images"] == images
        and sha(data) == saved["artifact"],
        "Checkpoint drift",
    )
    publish("verifying", **{k: saved[k] for k in SAFE if k in saved})
    start = time.monotonic()
    with guest(tag, suite, images[1]) as run:
        result = assess(run, suite, name, data)
    seconds = time.monotonic() - start
    save(
        folder / "result.json",
        {**saved, **result, "verifySeconds": seconds, "wall": saved["inferenceWall"] + seconds},
    )


def summary(pilot, digest, holds, state, current=None, charge=None):
    rows = []
    for job in trials(pilot):
        path = DIR / key(job) / "result.json"
        if not path.exists():
            continue
        r = read(path)
        check(
            r["digest"] == digest and r["job"] == list(job) and 0 <= r["generated"] <= job[2], "Result drift"
        )
        rows.append(
            dict(suite=job[0], id=job[1], cap=job[2], variant="Original", **{k: r[k] for k in SAFE if k in r})
        )
    budgets = {s: review(pilot, s, [r for r in rows if r["suite"] == s]) for s in pilot["suites"]}
    save(
        DIR / "live.json",
        {
            "pilot": stamp(pilot),
            "digest": digest,
            "state": state,
            "current": current,
            "rows": rows,
            "holds": list(holds.values()),
            "updated": int(time.time() * 1000),
            "charge": charge,
            "budgets": budgets,
        },
    )
    return rows


def detail(job):
    return {"suite": job[0], "id": job[1], "cap": job[2]}


def stop(proc):
    if proc.poll() is not None:
        return
    os.killpg(proc.pid, signal.SIGTERM)
    try:
        proc.wait(timeout=8)
    except subprocess.TimeoutExpired:
        os.killpg(proc.pid, signal.SIGKILL)
        proc.wait()


def awaiting_build():
    # Never overlap the two local Coq toolchain builds with scored inference.
    commands = subprocess.check_output(["/bin/ps", "-A", "-o", "command="], text=True)
    return any(
        cmd.startswith(("docker build ", "/usr/local/bin/docker build ")) and "qwentum-transfer:coq-" in cmd
        for cmd in commands.splitlines()
    )


def supervise(pilot, lock):
    digest = identity(pilot)
    binding = DIR / "protocol.json"
    if not binding.exists():
        save(binding, {"digest": digest})
    check(read(binding)["digest"] == digest, "Changed pilot protocol. Review before resumption.")
    holds = {}
    power_ready = False
    jobs = list(trials(pilot))
    for job in jobs:
        if job[1] == "takens-embedding-lean":
            holds[job] = dict(**detail(job), reason="capacity")
    summary(pilot, digest, holds, "checking")
    while awaiting_build():
        summary(pilot, digest, holds, "preparing", charge=power()[1])
        time.sleep(10)
    # Keep the frozen order among ready items. A missing image must not block other suites.
    for attempt in range(2):
        for index, job in enumerate(jobs):
            suite, name, _cap = job
            if (DIR / key(job) / "result.json").exists():
                continue
            if attempt and holds.get(job, {}).get("reason") != "image":
                continue
            if name == "takens-embedding-lean":
                holds[job] = dict(**detail(job), reason="capacity")
                continue
            try:
                images = resolve(suite, name)
            except (RuntimeError, ValueError, OSError, subprocess.SubprocessError):
                holds[job] = dict(**detail(job), reason="image")
                continue
            holds.pop(job, None)
            while True:
                ac, pct = power()
                reason = safety(ac, pct, power_ready)
                if reason:
                    power_ready = False
                    summary(pilot, digest, holds, reason, charge=pct)
                    if reason != "power":
                        return
                    time.sleep(15)
                    continue
                power_ready = True
                tag = "qw-pilot-" + secrets.token_hex(8)
                save(DIR / "request.json", {"digest": digest, "tag": tag, "index": index, "images": images})
                print("Starting", key(job), time.ctime(), flush=True)
                worker_cmd = [
                    sys.executable,
                    "-B",
                    "-u",
                    __file__,
                    "--worker",
                    tag,
                    "--fd",
                    str(lock.fileno()),
                ]
                proc = subprocess.Popen(worker_cmd, start_new_session=True, pass_fds=(lock.fileno(),))
                started = time.monotonic()
                progress = DIR / key(job) / "progress.json"
                try:
                    while proc.poll() is None:
                        ac, pct = power()
                        reason = safety(ac, pct, True)
                        update = read(progress) if progress.exists() else {}
                        if update.pop("tag", None) != tag:
                            update = {"phase": "starting"}
                        if time.monotonic() - started > (30500 if suite == "terminal" else 13000):
                            reason = "watchdog"
                        if reason:
                            break
                        summary(pilot, digest, holds, "running", dict(**detail(job), **update), pct)
                        try:
                            proc.wait(timeout=5)
                        except subprocess.TimeoutExpired:
                            pass
                finally:
                    stop(proc)
                    cleanup(tag)
                if reason:
                    print("Stopped", key(job), reason, "AC", ac, "charge", pct, time.ctime(), flush=True)
                    summary(pilot, digest, holds, reason, charge=pct)
                    if reason != "power":
                        return
                    power_ready = False
                    time.sleep(15)
                    continue
                if proc.returncode:
                    holds[job] = dict(**detail(job), reason="infrastructure")
                    if sum(h["reason"] == "infrastructure" for h in holds.values()) >= 3:
                        summary(pilot, digest, holds, "review")
                        return
                break
    summary(pilot, digest, holds, "review" if holds else "complete")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--run-original", action="store_true")
    modes.add_argument("--check", action="store_true")
    modes.add_argument("--worker", help=argparse.SUPPRESS)
    parser.add_argument("--fd", type=int, help=argparse.SUPPRESS)
    args = parser.parse_args()
    os.umask(0o077)
    pilot = preflight()
    path = CACHE / "gpqa.lock"
    if args.check:
        print("Original-only", identity(pilot))
        for suite, spec in pilot["suites"].items():
            for name in spec["ids"]:
                try:
                    resolve(suite, name)
                    print(name, "images available")
                except (RuntimeError, ValueError, OSError, subprocess.SubprocessError):
                    print(name, "held")
        return
    if args.worker:
        check(args.fd is not None and os.path.samestat(os.fstat(args.fd), path.stat()), "Missing lock")
        fcntl.flock(args.fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        request = read(DIR / "request.json")
        check(args.worker == request["tag"], "Wrong worker")
        worker(
            pilot, list(trials(pilot))[request["index"]], args.worker, request["digest"], request["images"]
        )
        return
    DIR.mkdir(exist_ok=True)
    with path.open() as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        subprocess.run([sys.executable, "-B", str(PILOT.with_name("transfer_environment.py"))], check=True)
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            supervise(pilot, lock)
        except Exception:
            traceback.print_exc()
            if (DIR / "live.json").exists():
                report = read(DIR / "live.json")
                save(DIR / "live.json", {**report, "state": "review", "current": None})
            raise
        finally:
            awake.terminate()
            awake.wait()


if __name__ == "__main__":
    main()
