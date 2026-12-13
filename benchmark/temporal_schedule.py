"""One session-local handoff. No model imports, sampling, or shared writes while Long runs."""

import fcntl
import hashlib
import json
import os
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone

from charge_runner import CACHE, INTERVAL, REPORT, ROOT, STATUS, STOP_AT, THRESHOLD, power

LABEL = "local.qwentum.gpqa-temporal-v1"
FIRST = "gpqa-temporal-v1"
SECOND = "gpqa-temporal-v2"
THIRD = "gpqa-temporal-v3"
SEALS = {
    FIRST: "dd673be6e67d1d04bc56e7d2da13deb77436179b1f093fe447562cd167acec49",
    SECOND: "15fd099eb0c74fdc4d2b1027ad85da5e59e3f043cd66d50f1eb41f7ac615698f",
}
ALL_SEALS = {**SEALS, THIRD: "ef8bf45b1cba4d3a64cbf8e0ebbb1360ae62f13e10ce5cf8013d79499536dd54"}
OWNER = CACHE / (LABEL + ".lock")
FOCUS = "gpqa-focus-v1"
FOCUS_HASH = "603658115df622b84f9f16480f920ebde7eb5e4476a3fbaa64ebe4898832ce49"


def owner_path(batch):
    return CACHE / f"local.qwentum.{THIRD}.lock" if batch == THIRD else OWNER


def read(path):
    return json.loads(path.read_bytes())


def output(batch):
    return REPORT.with_name("dimension-" + batch + ".json")


def receipt(batch):
    return CACHE / (batch + ".exit.json")


def focus_state():
    plan = read(CACHE.parent / "benchmark" / (FOCUS + ".json"))
    data = read(output(FOCUS))
    if (
        hashlib.sha256(json.dumps(plan, sort_keys=True).encode()).hexdigest() != FOCUS_HASH
        or data["plan"] != FOCUS_HASH
        or data["id"] != FOCUS
        or plan["successors"] != ALL_SEALS
    ):
        raise RuntimeError("Unrecognized Long continuation")
    return data


def focus_receipt():
    return {"exit": 0, "sha256": hashlib.sha256(output(FOCUS).read_bytes()).hexdigest()}


def record_focus_exit():
    data = focus_state()
    if (data["status"], data["stage"], data["panels"][0]["status"]) != ("complete", "selection", "complete"):
        raise RuntimeError("No complete focus panel")
    with receipt(FOCUS).open("x") as f:
        json.dump(focus_receipt(), f)


def focus_complete():
    if not receipt(FOCUS).exists():
        return False
    data = focus_state()
    if read(receipt(FOCUS)) != focus_receipt():
        raise RuntimeError("Invalid Long continuation receipt")
    return (data["status"], data["stage"], data["panels"][0]["status"]) == (
        "complete",
        "selection",
        "complete",
    )


def completed(batch):
    data = state(batch)
    if data["status"] != "complete":
        return False
    if not receipt(batch).is_file() or read(receipt(batch)) != {
        "exit": 0,
        "sha256": hashlib.sha256(output(batch).read_bytes()).hexdigest(),
    }:
        raise RuntimeError("Completed supplement needs a matching clean-exit receipt")
    return True


def gate(batch):
    # The current supervisor marks "complete" only after a normal worker exit.
    if not STATUS.exists() or read(STATUS)["state"] != "complete":
        return False
    if batch == THIRD:
        # V2 writes the receipt only after its worker exits. Wait for its
        # supervisor too, including the small window while it writes the file.
        if not receipt(SECOND).exists():
            return False
        try:
            with acquire(OWNER):
                if not completed(SECOND):
                    return False
        except BlockingIOError:
            return False
    if (CACHE / "ultima-before-long.hold").exists():
        return False
    if output(FOCUS).exists() or (CACHE.parent / "benchmark" / (FOCUS + ".json")).exists():
        return focus_complete() and (batch == FIRST or completed(FIRST))
    parent = read(REPORT)
    if (parent.get("status"), parent.get("stage")) != ("paused", "selection"):
        return False
    for p in parent["panels"][:2]:
        if p["status"] != "complete":
            return False
    for name in ("long-extension-v1", "h33-v1", "gpqa-final-v1"):
        data = read(REPORT.with_name("dimension-" + name + ".json"))
        if data["status"] != "complete" or any(p["status"] != "complete" for p in data["panels"]):
            return False
    return batch == FIRST or completed(FIRST)


def state(batch):
    data = read(output(batch))
    if data["plan"] != ALL_SEALS[batch] or data["id"] != batch:
        raise ValueError("Unexpected post-Long plan")
    return data


def mark(batch, status, **extra):
    data = state(batch)
    if data["status"] == "complete":
        return
    data.update(status=status, updated=datetime.now(timezone.utc).isoformat(), **extra)
    path = CACHE / (output(batch).name + ".tmp")
    path.write_text(json.dumps(data, allow_nan=False, indent=2) + "\n")
    path.replace(output(batch))


def acquire(path):
    f = path.open("a")
    try:
        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        f.close()
        raise
    return f


def verify_worker(batch):
    data = state(batch)
    if data["status"] != "starting" or owner_path(batch).read_text() != str(os.getppid()) or not gate(batch):
        raise RuntimeError("Only the post-Long supervisor may start the worker")


def run(batch):
    # No automatic retry for a failed process, including a critical-memory stop.
    while True:
        ac, pct = power()
        if not ac or pct is None or pct < THRESHOLD:
            if state(batch)["status"] != "waiting-power":
                mark(batch, "waiting-power", threshold=THRESHOLD, stopAt=STOP_AT)
            time.sleep(INTERVAL)
            continue
        if not gate(batch):
            raise RuntimeError("Lost post-Long boundary")
        mark(batch, "starting")
        child = subprocess.Popen(
            [sys.executable, "-B", "-u", "benchmark/temporal_gpqa.py", "--worker", batch], cwd=ROOT
        )
        while True:
            try:
                code = child.wait(timeout=INTERVAL)
            except subprocess.TimeoutExpired:
                ac, pct = power()
                if ac and pct is not None and pct > STOP_AT:
                    continue
                child.send_signal(signal.SIGINT)
                code = child.wait()
                if code in (-signal.SIGINT, 128 + signal.SIGINT):
                    mark(batch, "waiting-power", threshold=THRESHOLD, stopAt=STOP_AT)
                    break
            data = state(batch)
            if code or data["status"] != "complete":
                mark(batch, "interrupted", error=data.get("error", "WorkerExit"))
                return code or 1
            record = {"exit": 0, "sha256": hashlib.sha256(output(batch).read_bytes()).hexdigest()}
            with receipt(batch).open("x") as f:
                json.dump(record, f)
            return 0


def main(*, after_v2=False):
    batches = (THIRD,) if after_v2 else tuple(SEALS)
    with acquire(owner_path(batches[0])) as owner:
        owner.truncate(0)
        owner.write(str(os.getpid()))
        owner.flush()
        for batch in batches:
            if completed(batch):
                continue
            print(batch, "waiting for all prerequisites and a free scheduler", flush=True)
            while True:
                if gate(batch):
                    try:
                        charge = acquire(CACHE / "ultima-charge.lock")
                    except BlockingIOError:
                        time.sleep(INTERVAL)
                        continue
                    with charge:
                        if not gate(batch):
                            continue
                        try:
                            with acquire(CACHE / "gpqa.lock"):
                                pass  # The worker must also acquire this before any model access.
                        except BlockingIOError:
                            time.sleep(INTERVAL)
                            continue
                        with subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())]) as awake:
                            try:
                                code = run(batch)
                            finally:
                                awake.terminate()
                        if code:
                            return code
                        break
                time.sleep(INTERVAL)
        return 0


if __name__ == "__main__":
    if sys.argv[1:] not in ([], ["--after-v2"]):
        sys.exit("Usage: temporal_schedule.py [--after-v2]")
    sys.exit(main(after_v2=bool(sys.argv[1:])))
