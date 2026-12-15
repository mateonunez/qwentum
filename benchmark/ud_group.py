"""Run one explicitly approved GPQA revision saved in Home. No official-task entry point.

The original v10 runner and its release hash remain unchanged. Revision 1 Long uses
its native roster freeze. Subsequent revisions each have an independent directory.
"""
import argparse
import fcntl
import json
import os
from pathlib import Path
import re
import time

import ud_round as native
from transfer import check, stamp
from transfer_night import read

runner = native.runner
SHORT = native.SHORT
GROUPS = native.CACHE / "groups-v1"


def reviewed(stage, revision, picked, qualified, evidence):
    """Reconstruct independently of the browser. No caller-defined prompt, row or code."""
    check(stage in ("short", "long") and type(revision) is int and 2 <= revision <= 9999,
          "Unsupported GPQA revision")
    order = SHORT["longOrder"]
    allowed = [x for x in order if x != "Original" and not x.endswith("-M")]
    check(type(picked) is list and picked and picked == [x for x in allowed if x in picked], "Unknown candidate")
    check(type(qualified) is list and qualified == [x for x in picked if x in qualified]
          and (stage == "long" or not qualified), "Invalid decision record")
    check(isinstance(evidence, str) and re.fullmatch("[0-9a-f]{64}", evidence), "Invalid evidence")
    selected = set(picked) | {"Original"}
    for name, control in native.future.PLAN["controls"].items():
        if name in picked:
            selected.update((native.source(name), control))
    variants = [x for x in order if x in selected]
    lane = native.c.PLAN["lanes"][int(stage == "long")]
    rows = {**native.c.PLAN["closeRows"], **native.future.PLAN["closeRows"], **SHORT["closeRows"]}
    return native.c.sealed(dict(
        version=11, id="ud-group-" + stage, stage=stage, revision=revision, source=native.PIN,
        evidence=evidence, mode="comparison", variants=variants, picked=picked, qualified=qualified,
        capture=True, context=SHORT["context"], turnCap=lane["caps"][0], lanes=[lane],
        registry=SHORT["registry"], policy=SHORT["policy"], seed=SHORT["seed"],
        closeRows={x: rows[x] for x in variants if x != "P119"},
        execution=SHORT["execution"], split=SHORT["split"], autoStart=False, autoTransfer=False))


def read_group(stage, revision):
    check(stage in ("short", "long") and type(revision) is int and 2 <= revision <= 9999, "Invalid revision")
    path = GROUPS / f"{stage}-{revision}.json"
    check(path.resolve() == path and path.is_file() and path.stat().st_uid == os.getuid()
          and not path.stat().st_mode & 0o077 and path.stat().st_size <= 262144, "Unsafe group packet")
    data = read(path)
    expected = reviewed(stage, revision, data["picked"], data["qualified"], data["evidence"])
    check(stamp(data) == stamp(expected), "Group changed")
    return expected


def prepare(stage, revision):
    if revision == 1:
        check(stage == "long", "Short r1 is frozen")
        return native.prepare("long")
    plan = read_group(stage, revision)
    _, _, rows, anchors = native.prepare("short")
    if stage == "long":
        jobs = native.c.jobs(SHORT)
        directory = native.c.ROOT / native.PIN
        protocol = native.release(SHORT)
        closed = native.extended.closed(directory, SHORT, protocol, jobs)
        tok, bank = native.c.inputs()
        for job, row in zip(jobs, closed["rows"], strict=True):
            check(native.verify(directory, SHORT, job, protocol, tok, bank, anchors) == (row, False),
                  "Short receipt mismatch")
    elif "P119" in plan["variants"]:
        # v10 prepares the Long routing anchors. Short needs its own prefix parity checks.
        _, expected, _ = native.route.prepare()
        anchors.update(expected)
    for name, digest in plan["closeRows"].items():
        check(native.sha(rows[native.source(name)]) == digest, "Unbound Q6_K row")
    check(all(native.source(name) in rows for name in plan["variants"]), "Unsupported execution method")
    return plan, native.release(plan), rows, anchors


def approval(plan, protocol):
    return stamp(dict(group=plan["digest"], protocol=protocol, adapter=native.metal.digest(Path(__file__))))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--panel", required=True, choices=["short", "long"])
    parser.add_argument("--revision", required=True, type=int)
    parser.add_argument("--approve")
    parser.add_argument("--deadline", type=int)
    parser.add_argument("--resume-session")
    args = parser.parse_args()
    os.umask(0o077)
    prepared = prepare(args.panel, args.revision)
    plan, protocol, _, _ = prepared
    key = approval(plan, protocol)
    folder = native.c.ROOT / plan["digest"]
    check(folder.resolve() == folder, "Unsafe run directory")
    if folder.exists():
        live = read(folder / "live.json")
        check(live["session"] == args.resume_session and live["protocol"] == protocol
              and live["digest"] == plan["digest"] and not live["holds"]
              and live["state"] in ("paused", "pressure", "storage", "watchdog"),
              "Resume requires an eligible interrupted attempt")
    else:
        check(not args.resume_session, "No prior attempt")
    if args.approve is None:
        print(json.dumps(dict(plan=plan["digest"], approval=key, jobs=len(native.c.jobs(plan)), launched=False)))
        return
    check(args.approve == key and args.deadline and time.time() < args.deadline, "Release and cutoff required")
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        check(native.release(plan) == protocol and approval(plan, protocol) == key and not runner.safety(False)[0],
              "Resource or protocol hold")
        if args.revision == 1:
            check(native.choices() == plan["selection"], "Roster changed")
            runner.bind(native.LONG, plan)
        else:
            check(read_group(args.panel, args.revision) == plan, "Packet changed")
        run = native.Round(*prepared, args.deadline, args.resume_session)
        native.route.execute(run, lock)


if __name__ == "__main__":
    main()
