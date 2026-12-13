"""Resume the existing GPQA run on AC once the battery reaches the start threshold."""

import fcntl
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".bench-cache"
REPORT = ROOT / "public/dimension-unified.json"
STATUS = CACHE / "ultima-charge.json"
START_ONCE = CACHE / "ultima-start-once.json"
FOCUS_PLAN = ROOT / "benchmark/gpqa-focus-v1.json"
FOCUS_REPORT = REPORT.with_name("dimension-gpqa-focus-v1.json")
THRESHOLD = 70
STOP_AT = 10
INTERVAL = 15


def parse_power(output):
    source = re.search(r"Now drawing from '(AC|Battery) Power'", output)
    level = re.search(r"InternalBattery[^\n]*?\s(\d{1,3})%;", output)
    if not source or not level or int(level[1]) > 100:
        return None, None
    return source[1] == "AC", int(level[1])


def power():
    try:
        return parse_power(
            subprocess.check_output(
                ["/usr/bin/pmset", "-g", "batt"], text=True, timeout=4, env={**os.environ, "LC_ALL": "C"}
            )
        )
    except (OSError, subprocess.SubprocessError):
        return None, None


def publish(state, ac, pct):
    record = {
        "state": state,
        "threshold": THRESHOLD,
        "stopAt": STOP_AT,
        "ac": ac,
        "batteryPct": pct,
        "updated": int(time.time() * 1000),
    }
    temp = STATUS.with_suffix(".tmp")
    temp.write_text(json.dumps(record))
    temp.replace(STATUS)


def start():
    # Only the regular runner takes the inference lock, checks the seals and writes results.
    saved = json.loads(REPORT.read_text())
    if (
        saved["panels"][0]["status"] != "complete"
        or saved["panels"][1]["name"] != "long"
        or saved["stage"] == "selection"
        or (CACHE / "ultima-before-long.hold").exists()
    ):
        raise RuntimeError("Not at an approved GPQA Long checkpoint")
    if FOCUS_PLAN.exists() or FOCUS_REPORT.exists():
        from temporal_schedule import focus_state
        if focus_state()["status"] == "complete":
            raise RuntimeError("The reduced panel is already complete")
        (CACHE / "gpqa-focus-owner").write_text(str(os.getpid()))
        return subprocess.Popen([sys.executable, "-B", "-u", "benchmark/gpqa_focus.py", "--worker"], cwd=ROOT)
    return subprocess.Popen([sys.executable, "-B", "-u", "benchmark/unified.py", "--run", "--no-pacing"], cwd=ROOT)


def consume_start_request():
    """Only accept a fresh, one-use request for this exact checkpoint."""
    try:
        raw = START_ONCE.read_bytes()
    except FileNotFoundError:
        return False
    START_ONCE.unlink()
    try:
        request = json.loads(raw)
        return (0 <= time.time() - request["at"] < 60
                and request["checkpoint"] == hashlib.sha256(REPORT.read_bytes()).hexdigest())
    except (ValueError, KeyError, TypeError):
        return False


def supervise(*, start_once=False):
    while True:
        ac, pct = power()
        allowed = ac and pct is not None and pct > STOP_AT and (start_once or pct >= THRESHOLD)
        start_once = False
        if not allowed:
            publish("waiting", ac, pct)
            time.sleep(INTERVAL)
            continue
        print(f"AC at {pct}%. Resuming GPQA.", flush=True)
        child = start()
        publish("running", ac, pct)
        while True:
            try:
                # Never retry a failed run, including a critical-memory stop.
                return child.wait(timeout=INTERVAL)
            except subprocess.TimeoutExpired:
                ac, pct = power()
                if ac is True and pct is not None and pct > STOP_AT:
                    continue
                # Only interrupt our own runner. Its normal cleanup saves graded rows.
                print(f"Pausing GPQA. AC={ac}, battery={pct}%.", flush=True)
                child.send_signal(signal.SIGINT)
                code = child.wait()
                if code not in (-signal.SIGINT, 128 + signal.SIGINT):
                    return code
                publish("waiting", ac, pct)
                break


def main():
    with (CACHE / "ultima-charge.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        # This assertion is effective only on AC, ends with this process and leaves display sleep alone.
        with subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())]) as awake:
            code = 1
            try:
                code = supervise(start_once=consume_start_request())
                if code == 0 and FOCUS_PLAN.exists():
                    from temporal_schedule import record_focus_exit
                    code = 1
                    record_focus_exit()
                    code = 0
                return code
            finally:
                awake.terminate()
                publish("stopped" if code else "complete", *power())


if __name__ == "__main__":
    sys.exit(main())
