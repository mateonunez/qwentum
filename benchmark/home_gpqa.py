"""Private, explicitly approved GPQA discovery. Never write the historical Ultima reports."""

import argparse
import ctypes
import fcntl
import json
import math
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import bench_contract as contract
import home_formula
from bench_agent import apply_row, row_bytes
from bench_row_material import _decode, _encode
from bench_runner import LOCK, MIN_DISK, bind, save
from transfer import ROOT, check, sha, stamp
from transfer_night import guard, power

SCHEMA = "qwentum.gpqa.local.v1"
FORMULA_SCHEMA = "qwentum.gpqa.local.v2"
HERE = Path(__file__).parent
BASE = ROOT / ".bench-cache/gpqa-home-v1"
LANES = contract._read(HERE / "unified-plan.json")["lanes"][:2]
REGISTRY = contract._read(HERE / "bench-v3.json")
SOURCE = (
    "home_gpqa.py",
    "home_formula.py",
    "bench_runner.py",
    "bench_agent.py",
    "bench_contract.py",
    "bench_row_material.py",
    "charge_runner.py",
    "transfer_night.py",
    "resource_budget.py",
    "confirmation.py",
    "efficiency.py",
    "phases.py",
    "run.py",
    "high.py",
    "unified-plan.json",
    "unified-budget.json",
    "bench-registry-v1.json",
)


def validate(plan):
    check(__debug__ and set(plan) == {"schema", "registry", "run", "goal", "entries", "digest"}, "schema")
    check(plan["digest"] == stamp({k: v for k, v in plan.items() if k != "digest"}), "digest")
    check(plan["registry"] == REGISTRY["registry"], "registry")
    check(re.fullmatch(r"[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}", plan["run"]), "run")
    check(plan["goal"] in ("quality", "speed", "exact"), "goal")
    check(type(plan["entries"]) is list and 1 <= len(plan["entries"]) <= 12, "count")
    schema = FORMULA_SCHEMA if any("formula" in e for e in plan["entries"]) else SCHEMA
    check(plan["schema"] == schema, "schema")
    registered = contract.registry(REGISTRY)["arms"]
    ids, recipes = set(), set()
    for entry in plan["entries"]:
        if "formula" in entry:
            check(set(entry) == {"id", "control", "reference", "formula", "revision"}, "entry")
            name = entry["id"]
            check(re.fullmatch(r"P-local-[a-f0-9]{8}\.v[1-9]\d{0,5}", name) and name not in ids, "candidate")
            check(entry["control"] == "Shuffle-" + name and entry["reference"] == "Original", "control")
            check(re.fullmatch("[a-f0-9]{64}", entry["revision"]), "revision")
            home_formula.direction(entry["formula"])
            key = stamp(entry["formula"])
            check(key not in recipes, "duplicate")
            ids.add(name)
            recipes.add(key)
            continue
        check(set(entry) == {"id", "control", "reference", "strength", "revision"}, "entry")
        name, control, ref = (entry[k] for k in ("id", "control", "reference"))
        strength, revision = entry["strength"], entry["revision"]
        check(name not in ids and type(strength) is int and name != "Original", "candidate")
        ids.add(name)
        check(ref in registered and control in registered and control != "Original", "control")
        check(len({ref, control, name}) == 3, "different controls")
        if name in registered:
            check(strength == 100 and revision is None, "registered")
        else:
            local = re.fullmatch(r"(?:P-local-[a-f0-9]{8}\.v[1-9]\d{0,5}|D\d{3,40})", name)
            check(
                (name == f"Mix-{control}-{strength}" and revision is None)
                or (local and type(revision) is str and re.fullmatch("[a-f0-9]{64}", revision)),
                "recipe",
            )
            check(0 < strength < 100 and (control, strength) not in recipes, "strength")
            recipes.add((control, strength))
    return plan


def arms(plan):
    return list(dict.fromkeys(e[k] for e in plan["entries"] for k in ("reference", "control", "id")))


def jobs(plan):
    names = arms(plan)
    return [
        {"lane": lane["name"], "arm": name, "question": f"E{n}", "cap": lane["budget"]}
        for i, lane in enumerate(LANES)
        for name in (names if i == 0 else names[::-1])
        for n in lane["ids"]
    ]


def material(plan, read=row_bytes):
    frozen = contract.registry(REGISTRY)
    by_name = {e["id"]: e for e in plan["entries"]}
    original = read("Original", frozen)
    rows, elapsed = {}, {}
    edits = {}
    axes = None
    for entry in plan["entries"]:
        if "formula" not in entry:
            continue
        start = time.perf_counter()
        if axes is None:
            axes = home_formula.original_axes(original)
        name, control = entry["id"], entry["control"]
        edits[name], edits[control] = home_formula.build(entry["formula"], axes)
        elapsed[name] = elapsed[control] = (time.perf_counter() - start) * 1000
    for name in arms(plan):
        start = time.perf_counter()
        if name in edits:
            data = edits[name]
            check(sha(data) not in frozen["arms"].values(), "duplicate")
        elif name in frozen["arms"]:
            data = read(name, frozen)
        else:
            entry = by_name[name]
            base = _decode(original)
            donor = _decode(rows[entry["control"]])
            data = _encode(base + (entry["strength"] / 100) * (donor - base))
            check(sha(data) not in frozen["arms"].values(), "duplicate")
        check(data not in rows.values(), "duplicate")
        rows[name] = data
        elapsed.setdefault(name, (time.perf_counter() - start) * 1000)
    return rows, elapsed


def prepare(plan):
    """Check local resources and rebuild pinned English prompts without starting an engine."""
    import numpy
    import tokenizers
    from efficiency import OPEN, bank
    from resource_budget import LIMITS
    from run import DIR, ENGINE, GGUF, PLE, TOKENIZER

    check(sys.platform == "darwin" and LOCK.is_file() and not LOCK.is_symlink(), "runtime")
    check(LIMITS["workers"] == 1 and LIMITS["context"] == 6144, "profile")
    binary = contract._read(ROOT / "public/benchmark-en.json")
    check(sha(ENGINE.read_bytes()) == binary["engineSha256"], "engine")
    check(sha(TOKENIZER.read_bytes()) == binary["tokenizerSha256"], "tokenizer")
    rows, elapsed = material(plan)
    matrix = (ROOT / "public/qwen4.bf16").read_bytes()[:2097152]
    check(sha(matrix) == contract.registry(REGISTRY)["matrix"], "matrix")
    prompts, keys = bank("12-96")
    inputs = {}
    for lane in LANES:
        ids = lane["ids"]
        p = [prompts[n - 13] for n in ids]
        k = [keys[n - 13] for n in ids]
        check(sha(json.dumps(p).encode()) == lane["prompts"] and sha(bytes(k)) == lane["targets"], "prompt")
        check(all(q[-1] == OPEN and len(q) + lane["budget"] <= LIMITS["context"] for q in p), "context")
        for n, prompt, key in zip(ids, p, k, strict=True):
            check(f"E{n}" not in inputs, "overlap")
            inputs[f"E{n}"] = (prompt, key)
    assets = [GGUF, PLE, DIR / "pack/dense.bin", DIR / "pack/index.txt", DIR / "profile.bin"]
    check(all(f.is_file() and f.stat().st_size > 0 for f in assets), "assets")
    hashes = {name: sha(row) for name, row in rows.items()}
    protocol = stamp(
        {
            "plan": plan["digest"],
            "rows": hashes,
            "engine": binary["engineSha256"],
            "tokenizer": binary["tokenizerSha256"],
            "matrix": sha(matrix),
            "sources": {name: sha((HERE / name).read_bytes()) for name in SOURCE},
            "assets": [(f.name, f.stat().st_size, f.stat().st_mtime_ns) for f in assets],
            "versions": [sys.version, numpy.__version__, tokenizers.__version__],
        }
    )
    return {
        "protocol": protocol,
        "hashes": hashes,
        "rows": rows,
        "elapsed": elapsed,
        "matrix": matrix,
        "inputs": inputs,
    }


def valid_result(row, job, protocol, hashes):
    check(all(row[k] == v for k, v in job.items()), "job order")
    check(row["protocol"] == protocol and row["rowHash"] == hashes[job["arm"]], "identity")
    check(row["status"] in ("correct", "wrong", "invalid", "unfinished"), "outcome")
    check(type(row["ended"]) is bool and type(row["emitted"]) is type(row["reasoning"]) is int, "tokens")
    check(0 <= row["reasoning"] <= row["emitted"] <= job["cap"] and row["emitted"] > 0, "tokens")
    check(row["ended"] or row["emitted"] == job["cap"], "partial")
    check(row["ended"] or row["status"] in ("unfinished", "invalid"), "ending")
    check(all(math.isfinite(row[k]) and row[k] >= 0 for k in ("ms", "firstMs", "setupMs", "wallMs")), "clock")
    check(row["wallMs"] >= row["ms"] >= row["firstMs"] > 0, "timing")
    check(re.fullmatch("[a-f0-9]{64}", row["sequence"]), "sequence")


def restore(folder, plan, prepared):
    if not (folder / "live.json").exists():
        return []
    check(contract._read(folder / "plan.json") == plan, "plan")
    state = contract._read(folder / "live.json")
    check(state["digest"] == plan["digest"] and state["protocol"] == prepared["protocol"], "drift")
    check(
        contract._read(folder / "protocol.json")
        == {"digest": prepared["protocol"], "hashes": prepared["hashes"]},
        "drift",
    )
    rows = state["rows"]
    check(state["receipt"] == stamp(rows) and len(rows) <= len(jobs(plan)), "receipt")
    for row, job in zip(rows, jobs(plan)):
        valid_result(row, job, state["protocol"], prepared["hashes"])
    return rows


def safety(active):
    # Discovery may precede the very first transfer run. Only the common cache must exist.
    import macos_metrics as mac

    ac, charge = power()
    pressure = mac._read(lambda: mac._kernel(b"kern.memorystatus_vm_pressure_level", ctypes.c_int()).value)
    reason = guard(ac, charge, active, pressure)
    if not reason and shutil.disk_usage(BASE.parent).free < MIN_DISK:
        reason = "storage"
    return reason, charge


def inspect(plan):
    validate(plan)
    result = {"digest": plan["digest"], "ready": False, "holds": []}
    try:
        prepared = prepare(plan)
        saved = restore(BASE / plan["digest"], plan, prepared)
        result.update(protocol=prepared["protocol"], hashes=prepared["hashes"], completed=len(saved))
        if plan["schema"] == FORMULA_SCHEMA:
            result["diagnostics"] = home_formula.diagnostics(plan, prepared["rows"])
        with LOCK.open() as lock:
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            reason, _ = safety(False)
        if reason:
            result["holds"].append({"reason": reason})
        else:
            result["ready"] = True
    except BlockingIOError:
        result["holds"].append({"reason": "busy"})
    except (AssertionError, ImportError, OSError, ValueError, RuntimeError, KeyError, TypeError) as error:
        code = str(error)
        result["holds"].append(
            {
                "reason": code
                if code
                in {
                    "duplicate",
                    "direction",
                    "axes",
                    "engine",
                    "tokenizer",
                    "prompt",
                    "drift",
                    "receipt",
                    "matrix",
                    "assets",
                }
                else "runtime"
            }
        )
    return result


class Halt(Exception):
    pass


class Session:
    def __init__(self, plan, folder, prepared, until):
        check(until in ("short", "long"), "panel")
        self.plan, self.folder, self.p = plan, folder, prepared
        self.all = jobs(plan)
        self.end = len(self.all) if until == "long" else sum(j["lane"] == "short" for j in self.all)
        self.rows = restore(folder, plan, prepared)
        self.session = secrets.token_hex(16)
        self.current = None
        self.generated = 0

    def publish(self, state):
        save(
            self.folder / "live.json",
            {
                "digest": self.plan["digest"],
                "protocol": self.p["protocol"],
                "state": state,
                "session": self.session,
                "updated": int(time.time() * 1000),
                "rows": self.rows,
                "receipt": stamp(self.rows),
                "current": self.current,
                "generated": self.generated,
            },
        )

    def guard(self, *_):
        stop = self.folder / "stop.json"
        if stop.is_file() and contract._read(stop) == {
            "digest": self.plan["digest"],
            "session": self.session,
        }:
            raise Halt("paused")
        reason, _ = safety(True)
        if reason:
            raise Halt(reason)
        self.publish("running")

    def execute(self, generate):
        if len(self.rows) >= self.end:
            return
        try:
            self.publish("preparing")
            while len(self.rows) < self.end:
                start = len(self.rows)
                arm, lane = (self.all[start][k] for k in ("arm", "lane"))
                pending = []
                for job in self.all[start : self.end]:
                    if job["arm"] != arm or job["lane"] != lane:
                        break
                    pending.append(job)
                self.current, self.generated = pending[0], 0
                self.guard()
                generate(self, pending)
                check(len(self.rows) == start + len(pending), "incomplete generation")
            state = "complete" if len(self.rows) == len(self.all) else "short"
        except Halt as exc:
            state = str(exc)
        except MemoryError:
            state = "pressure"
        except BaseException:
            self.current, self.generated = None, 0
            self.publish("error")
            raise
        self.current, self.generated = None, 0
        self.publish(state)

    def finish(self, result):
        job = self.all[len(self.rows)]
        check(job == self.current, "order")
        row = dict(
            result,
            **job,
            protocol=self.p["protocol"],
            rowHash=self.p["hashes"][job["arm"]],
            setupMs=self.p["elapsed"][job["arm"]],
        )
        valid_result(row, job, self.p["protocol"], self.p["hashes"])
        self.rows.append(row)
        self.current, self.generated = None, 0
        self.publish("running")


def generate(session, pending):
    from confirmation import classify
    from efficiency import OPEN, tok
    from resource_budget import budget, execute
    from run import GGUF, patched

    arm = pending[0]["arm"]
    seq = []
    first = {}
    started = 0.0

    def capture(_, scores, sample):
        if not seq:
            first.update(values=scores.copy(), ms=1000 * (budget.active_clock() - started))
        seq.append(int(scores.argmax()))
        session.generated = len(seq)

    def trace():
        if not seq or not session.current:
            return
        end = seq[-1] in (248046, 248044)
        text = tok.decode(seq[:-1] if end else seq, skip_special_tokens=False)
        save(
            session.folder / f"trace-{len(session.rows)}.json",
            {
                "job": session.current,
                "session": session.session,
                "protocol": session.p["protocol"],
                "sequence": stamp(seq),
                "text": text,
            },
        )

    def monitor(*_):
        session.guard()
        trace()

    def requests():
        nonlocal started
        for job in pending:
            session.current = job
            seq.clear()
            session.guard()
            prompt, key = session.p["inputs"][job["question"]]
            wall = time.perf_counter()
            started = budget.active_clock()
            while True:
                yield prompt + seq
                ended = seq[-1] in (248046, 248044)
                if ended or len(seq) >= job["cap"]:
                    break
            ms = 1000 * (budget.active_clock() - started)
            total = 1000 * (time.perf_counter() - wall)
            grade = classify(
                seq[:-1] if ended else seq,
                ended,
                first["values"],
                {"firstMs": first["ms"], "totalMs": ms, "emitted": len(seq)},
                key,
            )
            trace()
            session.finish(
                {
                    "status": grade["status"],
                    "reasoning": grade["reasoning"],
                    "emitted": len(seq),
                    "ms": ms,
                    "wallMs": total,
                    "firstMs": first["ms"],
                    "sequence": stamp(seq),
                    "ended": ended,
                }
            )

    budget.observer = monitor
    try:
        with tempfile.TemporaryDirectory(dir=session.folder) as temp:
            path = Path(temp) / "arm.gguf"
            patched(path, session.p["matrix"])
            frozen = contract.registry(REGISTRY)
            frozen["arms"].update(session.p["hashes"])
            apply_row(path, GGUF, session.p["rows"][arm], frozen)
            tag = "gpqa-home-" + session.session
            execute(
                path,
                requests(),
                tag,
                None,
                context=6144,
                limit=1,
                on_sample=capture,
                replay_from=OPEN,
                replay_start=lambda: not seq,
            )
    finally:
        budget.observer = None


def release(plan, approval, protocol, until):
    validate(plan)
    check(approval == plan["digest"] and not LOCK.is_symlink(), "approval")
    with LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        prepared = prepare(plan)
        check(protocol == prepared["protocol"], "drift")
        check(safety(False)[0] is None, "safety")
        folder = BASE / approval
        check(not folder.is_symlink() and not BASE.is_symlink(), "unsafe path")
        folder.mkdir(parents=True, mode=0o700, exist_ok=True)
        bind(folder / "plan.json", plan)
        bind(folder / "protocol.json", {"digest": protocol, "hashes": prepared["hashes"]})
        session = Session(plan, folder, prepared, until)
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            session.execute(generate)
        finally:
            awake.terminate()
            awake.wait()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", type=Path, required=True)
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--check", action="store_true")
    choice.add_argument("--run", action="store_true")
    parser.add_argument("--approve")
    parser.add_argument("--protocol")
    parser.add_argument("--until", choices=["short", "long"])
    args = parser.parse_args()
    os.umask(0o077)
    payload = validate(contract._read(args.plan))
    if args.check:
        result = inspect(payload)
        print(json.dumps(result))
        sys.exit(0 if result["ready"] else 1)
    check(args.until is not None, "panel")
    release(payload, args.approve, args.protocol, args.until)
