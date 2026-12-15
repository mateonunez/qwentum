"""One-shot UD supplement and conditional task pilot. Existing runs remain immutable."""

import argparse
import fcntl
import json
import os
import secrets
import signal
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

import bench_agent
import bench_baseline
import bench_metal as metal
import bench_runner as runner
import ud_series as first
import ud_transfer as transfer
from repetition import longest_repeat
from transfer import check, sha, stamp
from transfer_guest import assess, cleanup, collect, guest, setup, shell
from transfer_night import read
from ud_rows import CACHE, CLOSE, HERE, OUTPUT, PROFILE, STRIDE

PLAN = read(HERE / "bench-ud-series-v2.json")
PIN = "2818dee3df34a586d82d0d7c45376dfc06790f80cbbe1c04d02726efe6a3526d"
TOOLS = "b642dc1cd5269d3b3928e7325ed90dcc9a21c2271313c0c84b6933d5de2b7b6c"
ROOT = CACHE / "runs"
SOURCES = (
    "ud_campaign.py",
    "ud_series.py",
    "ud_transfer.py",
    "ud_rows.py",
    "repetition.py",
    "ud_codec.cpp",
    "transfer_sandbox.py",
    "prepare_ud_study.py",
    "bench-ud-series-v2.json",
    "bench-ud-transfer-v1.json",
    "bench-ud-series-v1.json",
)


def sealed(data):
    return {**data, "digest": stamp(data)}


def validate():
    first.jobs(first.PLAN)
    transfer.validate(transfer.PLAN)
    check(PLAN["digest"] == PIN == stamp({k: v for k, v in PLAN.items() if k != "digest"}), "Plan drift")
    check(
        PLAN["previous"] == first.PIN
        and PLAN["lanes"] == first.PLAN["lanes"]
        and PLAN["variants"]
        == list(PLAN["closeRows"])
        == first.PLAN["variants"] + ["H16.3", "H37", "H16.2", "H29"]
        and len(set(PLAN["closeRows"].values())) == 8,
        "Wrong comparison",
    )
    check(all(PLAN["closeRows"][a] == h for a, h in first.PLAN["closeRows"].items()), "Reference drift")


def candidate_rows():
    """Only sealed, native Q6_K rows. Never read holdout grades to select an edit."""
    validate()
    overview = read(CACHE / "overview.json")
    s = overview["summary"]
    check(stamp(s) == overview["digest"] and s["parent"] == first.PIN, "Development overview drift")
    folder = CACHE / "development" / s["source"] / s["protocol"]
    check(
        folder.resolve().is_relative_to(CACHE / "development") and folder == folder.resolve(), "Unsafe source"
    )
    summary = read(folder / "summary.json")
    check(
        summary.pop("seal") == PLAN["development"] == stamp(summary)
        and not summary["graded"]
        and not summary["failures"]
        and summary["source"] == s["source"]
        and summary["protocol"] == s["protocol"],
        "Unbound calibration",
    )
    check(
        metal.digest(folder.parent / "observations.npz") == summary["observations"],
        "Development data changed",
    )
    rows = {}
    for name, digest in PLAN["closeRows"].items():
        info = summary["rows"][name]
        file = folder / (name + ".q6")
        check(not file.is_symlink() and file.stat().st_size == STRIDE, "Unsafe edit")
        rows[name] = file.read_bytes()
        check(info["row"] == digest == sha(rows[name]) and info["same"] is None, "Close row mismatch")
        if name not in first.PLAN["variants"]:
            check(info["signedMinimum"] > 0 and info["greedy"] == info["targets"], "Lost calibration target")
    return rows


def jobs(plan):
    # Preserve the first 124 IDs, including the original rotation and the trace locations.
    result = first.jobs(first.PLAN) if plan == PLAN else []
    arms = plan["variants"][4:] if plan == PLAN else plan["variants"]
    for i, lane in enumerate(plan["lanes"]):
        (cap,) = lane["caps"]
        for j, name in enumerate(lane["ids"]):
            start = (i + j) % len(arms)
            for arm in arms[start:] + arms[:start]:
                result.append(
                    {"index": len(result), "suite": lane["suite"], "id": name, "cap": cap, "variant": arm}
                )
    return result


def decide(items):
    check(set(items) == {(j["variant"], j["id"]) for j in jobs(PLAN)}, "Incomplete GPQA")
    check(
        all(row["repeatTokens"] < 256 and not row["loop"] for row in items.values()), "Loop review required"
    )
    scores = {
        a: [transfer.compare(items, a, l["suite"]) for l in PLAN["lanes"]] for a in PLAN["variants"][1:]
    }
    selected = ["Original"] + [
        a for a, panels in scores.items() if all(p["decision"] == "review" for p in panels)
    ]
    return selected, scores


def tools_plan(arms):
    check(
        arms and arms == [a for a in PLAN["variants"] if a in arms] and arms[0] == "Original",
        "Unknown task arm",
    )
    return sealed(
        {
            "version": 6,
            "id": "ud-tasks-01",
            "revision": 1,
            "mode": "comparison" if len(arms) > 1 else "pilot",
            "variants": arms,
            "capture": True,
            "context": 6144,
            "turnCap": 8192,
            "lanes": transfer.PLAN["pilotLanes"],
            "registry": PLAN["registry"],
            "source": PIN,
            "policy": transfer.PIN,
            "closeRows": {a: PLAN["closeRows"][a] for a in arms},
        }
    )


def tools_template():
    p = read(HERE / "bench-ud-pilot.json")
    del p["digest"]
    return runner.contract.seal(dict(p, id="ud-tools-check", lanes=transfer.PLAN["pilotLanes"]))


def materials():
    ids = {}
    status = runner.inspect_plan(tools_template(), ids)
    check(
        status["ready"] and metal.digest(CACHE / "tools") == TOOLS, "Tool images or Metal bridge unavailable"
    )
    return {"protocol": status["protocol"], "images": {p.name: x for p, x in ids.items()}, "binary": TOOLS}


def release_id(resources=None):
    return stamp(
        {
            "gpqa": PIN,
            "gates": transfer.PIN,
            "tools": resources or materials(),
            "parent": runner.identity(first.PARENT),
            "scripts": {name: sha((HERE / name).read_bytes()) for name in SOURCES},
        }
    )


def assert_closed(live, plan, rows):
    check(
        live["digest"] == plan["digest"]
        and live["state"] == "complete"
        and live["current"] is None
        and not live["holds"]
        and len(live["rows"]) == len(rows) == len(jobs(plan))
        and live["rows"] == sorted(rows, key=lambda x: x["index"]),
        "Incomplete or inconsistent handoff",
    )


def prior():
    verified = transfer.verified_rows()
    live = read(first.DIRECTORY / "live.json")
    check(live["protocol"] == read(first.DIRECTORY / "protocol.json")["digest"], "Wrong previous protocol")
    records = {}
    check(len(verified) == len(first.jobs(first.PLAN)), "Parent still incomplete")
    for j in first.jobs(first.PLAN):
        key = (j["variant"], j["id"])
        row = dict(verified[key], index=j["index"])
        check(not row.pop("loop") and row["repeatTokens"] < 256, "Previous loop requires review")
        trace = read(first.DIRECTORY / str(j["index"]) / "reasoning.json")
        check(
            trace["protocol"] == live["protocol"]
            and trace["index"] == j["index"]
            and trace["digest"] == first.PIN
            and trace["tag"] == row["tag"],
            "Trace mismatch",
        )
        if j["variant"] == "Original":
            source = runner.BASE / first.PARENT["digest"] / str(verified[key]["index"])
            check(trace["turns"] == read(source / "reasoning.json")["turns"], "Reference mismatch")
        records[key] = row, trace
    assert_closed(live, first.PLAN, [v[0] for v in records.values()])
    return records


@contextmanager
def model(path, name, row):
    check(len(row) == STRIDE and sha(row) == PLAN["closeRows"][name], "Wrong Q6_K candidate")
    with tempfile.TemporaryDirectory(dir=path) as tmp:
        for part in PROFILE["shards"]:
            first.clone(metal.HOME / part["file"], Path(tmp) / part["file"])
        file = Path(tmp) / PROFILE["shards"][0]["file"]
        if name != "Original":
            file.chmod(0o600)
            offset = OUTPUT + CLOSE * STRIDE
            with file.open("r+b") as out:
                out.seek(offset)
                check(sha(out.read(STRIDE)) == PLAN["closeRows"]["Original"], "Wrong source row")
                out.seek(offset)
                check(out.write(row) == STRIDE, "Short write")
                out.seek(offset)
                check(out.read(STRIDE) == row, "Clone mismatch")
        file.chmod(0o400)
        yield file


def inputs():
    from tokenizers import Tokenizer

    tok = Tokenizer.from_file(str(metal.HOME / "tokenizer.json"))
    return tok, first.metal_gpqa.bank(tok, first.PARENT)


@contextmanager
def engine(path, name, gpqa, fd):
    rows = candidate_rows()
    binary = metal.HOME / "decode" if gpqa else CACHE / "tools"
    if not gpqa:
        check(metal.digest(binary) == TOOLS, "Wrong 31-layer bridge")
    env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
    with model(path, name, rows[name]) as gguf, (path / "engine.log").open("w") as log:
        proc = subprocess.Popen(
            [binary, gguf] + (["--gpqa-31"] if gpqa else []),
            cwd=path,
            env=env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=log,
            text=True,
            pass_fds=(fd,),
        )
        turn = 0

        def generate(ids, left, progress):
            nonlocal turn
            check(len(ids) + left <= (6144 if gpqa else 16384), "Context overflow")
            output = metal.exchange(proc, ids, left, PROFILE["seed"] + turn, progress)
            if not gpqa:
                ids_out = output[0]
                body = ids_out[: ids_out.index(CLOSE)] if CLOSE in ids_out else ids_out
                loop = longest_repeat(body)
                if loop and loop["length"] >= 256:
                    runner.save(
                        path / ("loop-" + secrets.token_hex(8) + ".json"),
                        {
                            "turn": turn,
                            "sequence": stamp(ids_out),
                            "generated": len(ids_out),
                            "loop": loop,
                            "graded": False,
                        },
                    )
                    raise ValueError("Sustained reasoning loop, review before continuing")
            turn += 1
            return output

        try:
            check(proc.stdout.readline() == "READY\n", "Metal unavailable")
            yield generate
        finally:
            try:
                proc.stdin.close()
                proc.wait(timeout=6)
            except (BrokenPipeError, subprocess.TimeoutExpired):
                proc.kill()
                proc.wait()
            proc.stdout.close()
        check(proc.returncode == 0, "Metal failed")


def tools_trial(path, job, tag, protocol, plan, images, tok, publish, capture, fd):
    """Preserve the exact submission across a verifier retry. No host execution."""
    suite, name = job["suite"], job["id"]
    checkpoint, artifact = path / "checkpoint.json", path / "submission.bin"
    if not checkpoint.exists():
        start = time.monotonic()
        with guest(tag, suite, images[0]) as run:
            cwd, text = setup(run, suite, name)
            with engine(path, job["variant"], False, fd) as generate:
                metrics = bench_agent.solve(
                    (tok, generate),
                    text,
                    job["cap"],
                    lambda cmd: shell(run, cwd, cmd),
                    publish,
                    capture,
                    plan,
                )
            payload = collect(run, suite, name)
            artifact.write_bytes(payload)
        turns = read(path / "reasoning.json")["turns"]
        result = dict(
            job=job,
            protocol=protocol,
            images=images,
            artifact=sha(payload),
            turnsHash=stamp(turns),
            inferenceWall=time.monotonic() - start,
            **metrics,
        )
        runner.save(checkpoint, {**result, "seal": stamp(result)})
    data = read(checkpoint)
    payload = artifact.read_bytes()
    turns = read(path / "reasoning.json")["turns"]
    check(
        data.pop("seal") == stamp(data)
        and data["job"] == job
        and data["protocol"] == protocol
        and data["images"] == images
        and sha(payload) == data["artifact"]
        and stamp(turns) == data["turnsHash"]
        and sum(t["emitted"] for t in turns) == data["generated"]
        and sum(t["reasoning"] for t in turns) == data["reasoning"],
        "Submission drift",
    )
    capture(turns)
    publish("verifying", **{k: data[k] for k in runner.SAFE if k in data})
    start = time.monotonic()
    with guest(tag, suite, images[1]) as run:
        result = assess(run, suite, name, payload)
    secs = time.monotonic() - start
    return dict(**data, tag=tag, **result, verifySeconds=secs, wall=data["inferenceWall"] + secs)


def worker(args):
    fd = args.fd
    check(fd is not None and os.path.samestat(os.fstat(fd), runner.LOCK.stat()), "Missing inherited lock")
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    check(args.worker.isalnum() and len(args.worker) == 64, "Invalid worker ID")
    folder = ROOT / args.worker
    req = read(folder / "request.json")
    live = read(folder / "live.json")
    plan = read(folder / "plan.json")
    gpqa = plan == PLAN
    check(
        (gpqa or plan == tools_plan(plan["variants"]))
        and plan["digest"] == args.worker == live["digest"]
        and req["parent"] == os.getppid()
        and req["session"] == live["session"]
        and req["release"] == args.approve == release_id(req["resources"] if gpqa else None),
        "Invalid release",
    )
    if req["job"] is None:
        check(not gpqa and live["state"] == "preparing" and live["current"] is None, "Invalid preflight")
        return context_check(folder / "probe", fd, req["tag"])
    check(
        live["state"] == "running"
        and live["current"]["tag"] == req["tag"]
        and req["job"] == jobs(plan)[live["current"]["index"]],
        "Unbound worker",
    )
    job, tag, protocol = req["job"], req["tag"], live["protocol"]
    path = folder / str(job["index"])
    check(path.resolve() == path and not (path / "result.json").exists(), "Unsafe job")
    tok, bank = inputs()

    def publish(phase, **metrics):
        runner.save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

    def capture(turns):
        runner.save(
            path / "reasoning.json",
            {
                "digest": plan["digest"],
                "protocol": protocol,
                "index": job["index"],
                "tag": tag,
                "turns": turns,
            },
        )

    start = time.monotonic()
    if gpqa:
        with engine(path, job["variant"], True, fd) as generate:
            metrics = bench_baseline.run((tok, generate), bank[job["id"]], plan, capture, publish)
        result = dict(job=job, protocol=protocol, tag=tag, wall=time.monotonic() - start, **metrics)
    else:
        images = list(runner.images_for(job["suite"], job["id"]))
        check(images == req["images"], "Guest image drift")
        result = tools_trial(path, job, tag, protocol, plan, images, tok, publish, capture, fd)
    check(result["turnsHash"] == stamp(read(path / "reasoning.json")["turns"]), "Trace drift")
    result["seal"] = stamp(result)
    runner.validate_result(result, job, protocol)
    runner.save(path / "result.json", result)


def context_check(path, fd, tag):
    """Smoke test the actual bridge at its longest input with a work container present."""
    tok, _ = inputs()
    image = runner.images_for("terminal", "coq-block-bound")[0]
    with guest(tag, "terminal", image) as run:
        run("test ! -e /tests && command -v timeout >/dev/null")
        with engine(path, "Original", False, fd) as generate:
            tokens = (tok.encode("Check the next number. ").ids * 6144)[:6143] + [bench_agent.OPEN]
            out, seconds, _ = generate(tokens, 8, lambda *_: None)
            check(len(tokens) == 6144 and 0 < len(out) <= 8, "Tool prefill check failed")
    runner.save(
        path / "memory.json",
        {
            "tag": tag,
            "inputs": len(tokens),
            "generated": len(out),
            "seconds": seconds,
            "graded": False,
            "binary": TOOLS,
        },
    )


class Campaign(runner.Run):
    def __init__(self, plan, approval, references):
        self.plan, self.approval = plan, approval
        self.resources = materials()
        check(release_id(self.resources) == approval, "Resource binding drift")
        self.jobs, self.session, self.holds, self.rows = jobs(plan), secrets.token_hex(16), [], []
        self.charge = self.interrupted = None
        self.stopping = False
        self.folder = ROOT / plan["digest"]
        self.gpqa = plan == PLAN
        check(self.folder.resolve() == self.folder, "Unsafe run folder")
        self.folder.mkdir(exist_ok=True, mode=0o700)
        self.tok, self.bank = inputs()
        self.protocol = stamp({"release": approval, "plan": plan["digest"], "references": references})
        for filename, value in [
            ("plan", plan),
            ("protocol", {"digest": self.protocol}),
            ("references", references),
        ]:
            runner.bind(self.folder / (filename + ".json"), value)
        for job in self.jobs:
            path = self.folder / str(job["index"])
            check(not path.is_symlink(), "Unsafe slot")
            if self.gpqa and job["variant"] in first.PLAN["variants"]:
                check(not (path / "result.json").exists(), "Reference cannot be graded twice")
                continue
            if self.reload(job):
                prior_row = self.verify(job)
                check(
                    not prior_row.get("loop") and prior_row.get("repeatTokens", 0) < 256,
                    "Previous repetition requires review",
                )

    def project(self, records):
        for job in self.jobs:
            if job["variant"] not in first.PLAN["variants"]:
                continue
            row, trace = records[job["variant"], job["id"]]
            check(all(row[k] == value for k, value in job.items() if k != "index"), "Unpaired grade")
            index = job["index"]
            path = self.folder / str(index)
            path.mkdir(mode=0o700, exist_ok=True)
            runner.bind(
                path / "reasoning.json",
                dict(
                    trace,
                    digest=PIN,
                    index=index,
                    protocol=self.protocol,
                    reference={"source": first.PIN, "index": row["index"], "hash": stamp(trace)},
                ),
            )
            self.rows.append(dict(row, index=index))

    def verify(self, job):
        path = self.folder / str(job["index"])
        if self.gpqa:
            row, _, _, loop = first.validated_trace(
                path, PLAN, job, self.protocol, self.bank[job["id"]], self.tok
            )
            return dict(row, loop=loop)
        data = read(path / "result.json")
        row = runner.validate_result(data, job, self.protocol)
        trace = read(path / "reasoning.json")
        check(
            data["turnsHash"] == stamp(trace["turns"])
            and trace["tag"] == row["tag"]
            and trace["protocol"] == self.protocol
            and trace["index"] == job["index"]
            and trace["digest"] == self.plan["digest"]
            and data["artifact"] == sha((path / "submission.bin").read_bytes()),
            "Task evidence drift",
        )
        return row

    def execute_child(self, lock, job=None):
        probe = job is None
        path = self.folder / ("probe" if probe else str(job["index"]))
        path.mkdir(mode=0o700, exist_ok=True)
        check(path.resolve() == path and not (path / "result.json").exists(), "Unsafe retry")
        tag = "qw-pilot-" + secrets.token_hex(8)
        images = [] if probe or self.gpqa else list(runner.images_for(job["suite"], job["id"]))
        req = {
            "parent": os.getpid(),
            "release": self.approval,
            "session": self.session,
            "job": job,
            "tag": tag,
            "images": images,
            "resources": self.resources,
        }
        runner.save(self.folder / "request.json", req)
        self.interrupted = None
        self.publish(
            "preparing" if probe else "running", None if probe else dict(job, tag=tag, phase="starting")
        )
        start = time.monotonic()
        proc = subprocess.Popen(
            [
                sys.executable,
                "-B",
                "-u",
                __file__,
                "--approve",
                self.approval,
                "--worker",
                self.plan["digest"],
                "--fd",
                str(lock.fileno()),
            ],
            pass_fds=(lock.fileno(),),
            start_new_session=True,
        )
        reason = None
        try:
            while proc.poll() is None:
                elapsed = time.monotonic() - start
                reason = self.guard(True)
                if elapsed > (900 if probe else runner.MAX_SECONDS[job["suite"]]):
                    reason = "watchdog"
                if reason:
                    break
                if probe:
                    self.publish("preparing")
                else:
                    progress = path / "progress.json"
                    data = read(progress) if progress.exists() else {}
                    if data.get("tag") != tag:
                        data = {"tag": tag, "phase": "starting"}
                    self.interrupted = dict(job, **data, wall=elapsed)
                    self.publish("running", self.interrupted)
                try:
                    proc.wait(timeout=4)
                except subprocess.TimeoutExpired:
                    pass
        finally:
            runner.stop(proc)
            if not self.gpqa:
                cleanup(tag)
        if probe:
            if not reason:
                check(
                    proc.returncode == 0 and read(path / "memory.json")["tag"] == tag, "Context check failed"
                )
                reason = self.guard(True)
            return reason
        if self.reload(job):
            self.interrupted = None
            row = self.verify(job)
            self.publish("running")
            if row.get("loop") or row.get("repeatTokens", 0) >= 256:
                return "review"
        elif not reason:
            self.holds.append(dict(job, reason="infrastructure"))
            return "review"
        else:
            runner.save(
                self.folder / ("interrupted-" + tag + ".json"),
                {
                    "reason": reason,
                    "job": job,
                    "partial": self.interrupted,
                    "elapsed": time.monotonic() - start,
                },
            )
        return reason or ("review" if proc.returncode else None)

    def run(self, lock):
        def heartbeat():
            if not self.await_ready(False):
                raise runner.PreparationStopped
            self.publish("preparing")

        signal.signal(signal.SIGTERM, self.interrupt)
        signal.signal(signal.SIGINT, self.interrupt)
        if len(self.rows) == len(self.jobs):
            self.publish("complete")
            return True
        heartbeat()
        if self.gpqa:
            metal.verify_weights(PROFILE, heartbeat)
        else:
            import transfer_sandbox

            runner.verify_materials(self.folder, tools_template(), heartbeat)
            heartbeat()
            isolated = transfer_sandbox.smoke()
            check(isolated == runner.environment()["isolation"], "Isolation self-test failed")
            runner.bind(self.folder / "isolation.json", isolated)
            heartbeat()
            reason = self.execute_child(lock)
            if reason:
                self.publish(reason)
                return False
        active = False
        for job in self.jobs:
            while not self.done(job):
                if not self.await_ready(active):
                    return False
                reason = self.execute_child(lock, job)
                if reason and reason != "power":
                    self.publish(reason)
                    return False
                active = reason != "power"
        self.publish("complete")
        return True


def queue(state, session):
    runner.save(
        CACHE / "handoff.json",
        {
            "state": state,
            "source": first.PIN,
            "next": PIN,
            "session": session,
            "updated": int(time.time() * 1000),
        },
    )


def await_parent(session):
    """Follow only the named, already running session. Pausing it cancels the handoff."""
    while True:
        live = read(first.DIRECTORY / "live.json")
        check(live["digest"] == first.PIN and live["session"] == session, "Parent session changed")
        queue("waiting", session)
        if live["state"] == "complete":
            return
        check(
            live["state"] in ("preparing", "running", "power") and time.time() - live["updated"] / 1000 < 180,
            "Parent stopped before completion",
        )
        time.sleep(10)


def run(approval, session):
    check(approval == release_id(), "Explicit release required")
    candidate_rows()
    if session:
        await_parent(session)
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing benchmark lock")
    with runner.LOCK.open() as lock:
        for i in range(16):
            try:
                fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if i == 15:
                    raise
                time.sleep(1)
        check(approval == release_id(), "Release drift")
        if session:
            check(read(first.DIRECTORY / "live.json")["session"] == session, "Previous session changed")
        records = prior()
        reference = {str(r["index"]): stamp([r, trace]) for r, trace in records.values()}
        queue("screening", session)
        gpqa = Campaign(PLAN, approval, reference)
        gpqa.project(records)
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        current = gpqa
        try:
            if not gpqa.run(lock):
                return
            live = read(gpqa.folder / "live.json")
            assert_closed(live, PLAN, gpqa.rows)
            items = transfer.verified_rows()
            for job in gpqa.jobs:
                key = (job["variant"], job["id"])
                if key not in records:
                    row = gpqa.verify(job)
                    check({k: v for k, v in row.items() if k != "loop"} in gpqa.rows, "Grade drift")
                    items[key] = row
            arms, scores = decide(items)
            decision = sealed(
                {
                    "source": PIN,
                    "protocol": gpqa.protocol,
                    "grades": stamp(live["rows"]),
                    "policy": transfer.PIN,
                    "arms": arms,
                    "panels": scores,
                }
            )
            runner.bind(gpqa.folder / "decision.json", decision)
            check(not gpqa.stopping and approval == release_id(), "Task handoff cancelled")
            plan = tools_plan(arms)
            queue("transfer", session)
            current = Campaign(plan, approval, {"decision": decision["digest"]})
            runner.bind(CACHE / "tasks.json", plan)
            current.run(lock)
        except runner.PreparationStopped:
            return
        except Exception:
            if len(current.rows) < len(current.jobs):
                current.publish("review")
            raise
        finally:
            awake.terminate()
            awake.wait()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--approve")
    parser.add_argument("--after-session")
    parser.add_argument("--worker", help=argparse.SUPPRESS)
    parser.add_argument("--fd", type=int, help=argparse.SUPPRESS)
    args = parser.parse_args()
    os.umask(0o077)
    validate()
    if args.worker:
        worker(args)
    elif args.approve:
        try:
            run(args.approve, args.after_session)
        except Exception:
            queue("review", args.after_session)
            raise
        queue("finished", args.after_session)
    else:
        print(
            json.dumps(
                {
                    "approval": release_id(),
                    "variants": list(candidate_rows()),
                    "jobs": len(jobs(PLAN)),
                    "reused": len(first.jobs(first.PLAN)),
                    "launched": False,
                }
            )
        )
