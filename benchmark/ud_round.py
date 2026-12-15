"""Grouped, approval-bound GPQA panels. Inspection never opens an inference context.

The Short panel is frozen before measurement. Long is a new revision with its own
release and receipts. Neither the old P112 queue nor its P119 handoff is resumed.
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
from contextlib import contextmanager
from pathlib import Path

import bench_baseline
import bench_metal as metal
import bench_runner as runner
import h33
import ud_campaign as c
import ud_divergence as route
import ud_divergence_long as extended
import ud_future as future
from transfer import check, sha, stamp
from transfer_night import read
from ud_rows import CACHE, CLOSE, HERE, OUTPUT, PROFILE, STRIDE

SHORT = read(HERE / "bench-ud-round-v1.json")
PIN = "3f74daa054ae6e823cf2c76de6a0d7f5760a44de56bc881b626754dab89c0058"
CHOICE = CACHE / "round-selection-v1.json"
LONG = CACHE / "round-long-v1.json"
CPP = HERE / "ud_pair_read.cpp"
BUILD = CACHE / "pair-read" / sha(CPP.read_bytes())
BINARY = BUILD / "bridge"
PAIR = ("\nRecheck the reasoning above. Which of these two answer options is better?\n"
        "1) {a}\n2) {b}\nReply with the number 1 or 2 only.\nAnswer: ")


def build(headers):
    """Compile the two-slot probe against verified headers, without loading a model."""
    lib = metal.HOME / ("llama-" + PROFILE["release"])
    with tempfile.TemporaryDirectory() as name:
        tmp = Path(name)
        for header, digest in PROFILE["headers"].items():
            data = (headers / header).read_bytes()
            check(sha(data) == digest, "Header mismatch")
            (tmp / header).write_bytes(data)
        exe = tmp / "bridge"
        subprocess.run(["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2",
                        "-Wall", "-Wextra", "-Werror", "-I", tmp, CPP, "-L", lib,
                        "-Wl,-rpath," + str(lib), "-lllama", "-lggml", "-lggml-cpu", "-lggml-base",
                        "-o", exe], check=True)
        check(BUILD.resolve() == BUILD and not BINARY.is_symlink(), "Unsafe build directory")
        BUILD.mkdir(mode=0o700, parents=True, exist_ok=True)
        if not BINARY.exists():
            with BINARY.open("xb") as target:
                target.write(exe.read_bytes())
            BINARY.chmod(0o500)
        check(metal.digest(BINARY) == metal.digest(exe), "Build drift")
        runner.bind(BUILD / "identity.json", {"binary": metal.digest(exe), "source": metal.digest(CPP)})


def release(plan):
    build_id = dict(binary=metal.digest(BINARY), source=metal.digest(CPP))
    check(BINARY.resolve() == BINARY and read(BUILD / "identity.json") == build_id, "Pair bridge drift")
    return stamp(dict(plan=plan["digest"], runner=metal.digest(Path(__file__)), pair=build_id,
                      verification=metal.digest(HERE / "h33.py"), native=extended.release()))


def weights():
    rows = c.candidate_rows()
    s = read(CACHE / "overview.json")["summary"]
    folder = CACHE / "development" / s["source"] / s["protocol"]
    packet = read(folder / "summary.json")
    check(packet.pop("seal") == SHORT["development"] == stamp(packet), "Calibration revision drift")
    for arm, expected in SHORT["closeRows"].items():
        if arm == "Original":
            check(sha(rows[arm]) == expected, "Original drift")
            continue
        path = folder / (arm + ".q6")
        meta = packet["rows"][arm]
        check(path.resolve() == path and path.stat().st_size == STRIDE, "Unsafe weight row")
        rows[arm] = path.read_bytes()
        check(sha(rows[arm]) == meta["row"] == expected and meta["same"] is None and
              meta["signedMinimum"] > 0 and meta["greedy"] == meta["targets"], "Calibration mismatch")
    check(len(set(map(sha, rows.values()))) == len(rows), "Duplicate intervention")
    return rows


@contextmanager
def model(directory, name, row):
    if name not in ("H16.1", "H16.5"):
        with c.model(directory, name, row) as path:
            yield path
        return
    check(len(row) == STRIDE and sha(row) == SHORT["closeRows"][name], "Unregistered Q6_K row")
    with tempfile.TemporaryDirectory(dir=directory) as tmp:
        for part in PROFILE["shards"]:
            c.first.clone(metal.HOME / part["file"], Path(tmp) / part["file"])
        path = Path(tmp) / PROFILE["shards"][0]["file"]
        path.chmod(0o600)
        offset = OUTPUT + CLOSE * STRIDE
        with path.open("r+b") as out:
            out.seek(offset)
            check(sha(out.read(STRIDE)) == SHORT["closeRows"]["Original"], "Original changed")
            out.seek(offset)
            check(out.write(row) == STRIDE, "Short write")
            out.seek(offset)
            check(out.read(STRIDE) == row, "Clone drift")
        path.chmod(0o400)
        yield path


def source(arm):
    if arm == "P119":
        return "H16.3"
    return future.parent(arm) if arm in future.PLAN["variants"] else arm


def choices():
    if not CHOICE.exists():
        return dict(round=PIN, include=[], exclude=[])
    check(CHOICE.resolve() == CHOICE, "Unsafe draft")
    return read(CHOICE)


def passed(rows, arm):
    """Use only the complete Short panel of this arm's own run, including abstentions."""
    ids = SHORT["lanes"][0]["ids"]
    pairs = [r for r in rows if r["suite"] == "gpqa-short" and r["variant"] in ("Original", arm)]
    index = {(r["variant"], r["id"]): r for r in pairs}
    check(len(pairs) == len(index) == 2 * len(ids), "Incomplete Short comparison")
    gain = 0
    for q in ids:
        x, y = index["Original", q], index[arm, q]
        check(x["cap"] == y["cap"] == 1024, "Unmatched budget")
        a, b = x["gpqaStatus"], y["gpqaStatus"]
        if a != b and (a == "correct" or b in ("wrong", "invalid")):
            return False
        gain += int(b == "correct") - int(a == "correct")
    return gain >= SHORT["advance"]["minimumGain"]


def long_plan(panels, draft):
    order = SHORT["longOrder"]
    allowed = [a for a in order if a != "Original" and not a.endswith("-M")]
    check(set(draft) == {"round", "include", "exclude"} and draft["round"] == PIN, "Invalid revision")
    for action in ("include", "exclude"):
        ids = draft[action]
        check(isinstance(ids, list) and ids == [a for a in allowed if a in ids], "Bad selection")
    inc, exc = set(draft["include"]), set(draft["exclude"])
    check(not inc & exc, "Conflicting selection")
    winners = [a for a in allowed if passed(panels[a], a)]
    picked = (set(winners) | inc) - exc
    check(picked, "Select a candidate")
    for arm, control in future.PLAN["controls"].items():
        if arm in picked:
            picked.update((control, source(arm)))
    arms = [a for a in order if a in picked or a == "Original"]
    return c.sealed(dict(version=10, id="ud-screen-long-01", revision=1, mode="comparison",
                         variants=arms, capture=True, context=6144, turnCap=4096,
                         lanes=c.PLAN["lanes"][1:], registry=SHORT["registry"], source=PIN,
                         seed=SHORT["seed"], policy=SHORT["policy"], split=SHORT["split"],
                         winners=winners, selection=draft, shortGrades=stamp(panels["H16.1"]),
                         execution=SHORT["execution"], autoStart=False, autoTransfer=False))


def paired_requests(tok, prompt, tokens, observation, cap):
    """No label, outcome, question number or future trace is an input to nomination."""
    count, answer, second, history = observation
    if not count or tokens[-1] not in bench_baseline.EOS or tokens.count(CLOSE) != 1:
        return None
    if not all(i in range(4) for i in (answer, second, history)) or answer in (second, history):
        return None
    close = tokens.index(CLOSE)
    if tokens[close + 1] != 32 + answer or len(tokens) + 2 > cap:
        return None
    text = tok.decode(tokens[close + 1:-1], skip_special_tokens=True).strip()
    if not re.fullmatch(r"[A-D][\s*.$)\]{}!]*", text):
        return None
    rival = second if second == history else 6 - answer - second - history
    prefix = prompt + tokens[:close + 1]
    queries = []
    for option in (rival, second):
        for a, b in ((answer, option), (option, answer)):
            queries.append(prefix + tok.encode(PAIR.format(a="ABCD"[a], b="ABCD"[b])).ids)
    if max(map(len, queries)) >= SHORT["context"]:
        return None
    check(len(set(map(len, queries))) == 1, "Asymmetric probe costs")
    return answer, rival, second, queries


def grade_probe(inputs, reads, key):
    """Diagnostic endpoint only. Never change an emitted token, a GPQA grade or a leaderboard."""
    if inputs is None:
        check(not reads, "Unexpected read")
        return {"eligible": False}
    answer, rival, second, queries = inputs
    check(len(reads) == 4 and all(r["seconds"] > 0 and r["digest"] == stamp(query)
                                 for r, query in zip(reads, queries, strict=True)), "Probe drift")
    result = {"eligible": True, "baseCorrect": answer == key}
    for name, challenger, start in (("fourth", rival, 0), ("terminal", second, 2)):
        pair = reads[start:start+2]
        choice = h33.verify(answer, challenger, *(r["slots"] for r in pair))["answer"]
        result[name] = dict(correct=choice == key, changed=choice != answer,
                            seconds=sum(r["seconds"] for r in pair), inputs=2 * len(queries[0]))
    return result


def verify(folder, plan, job, approval, tok, bank, anchors):
    path = folder / str(job["index"])
    arm, q = job["variant"], job["id"]
    row, trace, _, loop = c.first.validated_trace(path, plan, job, approval, bank[q], tok)
    tokens = trace["turns"][0]["tokenIds"]
    result = read(path / "result.json")
    observation = result["observation"]
    if arm == "P119":
        route.check_match(tokens, observation, anchors[q])
    if arm in future.PLAN["variants"]:
        future.match(arm, tokens, anchors[source(arm), q])
    if arm == "Original" and plan == SHORT:
        check(observation == anchors["observation", q], "Rival nomination drift")
        inputs = paired_requests(tok, bank[q]["ids"], tokens, observation, job["cap"])
        check(result["diagnostic"] == grade_probe(inputs, result["reads"], bank[q]["expected"]),
              "Probe outcome drift")
    return row, bool(loop or row["repeatTokens"] >= plan["execution"]["repeatHold"])


def prepare(panel):
    check(SHORT["digest"] == PIN == stamp({k: v for k, v in SHORT.items() if k != "digest"}), "Plan drift")
    parents, anchors, _ = extended.prepare()
    parent = read(future.FOLDER / "live.json")
    receipt = route.after_short(parent["session"], parents["parent"])
    check(receipt == read(route.FOLDER / "parent.json") and receipt["grades"] == SHORT["grades"]["future"]
          and parents["short"] == SHORT["grades"]["route"], "Wrong Short boundary")
    prior = read(c.ROOT / c.PIN / "live.json")["rows"]
    check(stamp(prior) == SHORT["grades"]["selection"], "Historical drift")
    for row in prior:
        arm, q = row["variant"], row["id"]
        if arm in future.PLAN["variants"]:
            turn, = read(c.ROOT / c.PIN / str(row["index"]) / "reasoning.json")["turns"]
            anchors[arm, q] = (stamp(future.prefix(turn["tokenIds"])), turn["sequenceHash"])
    tok, bank = c.inputs()
    check([tok.encode(n).ids for n in "12"] == [[16], [17]], "Slot tokenization changed")
    for row in parent["rows"]:
        if row["variant"] == "Original":
            q = row["id"]
            index = str(row["index"])
            observation = read(future.FOLDER / index / "result.json")["observation"]
            turn, = read(future.FOLDER / index / "reasoning.json")["turns"]
            future.match("Original", turn["tokenIds"], anchors["Original", q])
            future.passive(turn["tokenIds"], row["gpqaStatus"], bank[q]["expected"], observation)
            paired_requests(tok, bank[q]["ids"], turn["tokenIds"], observation, row["cap"])
            anchors["observation", q] = observation
    plan = SHORT
    if panel == "long":
        jobs, directory, approval = c.jobs(SHORT), c.ROOT / PIN, release(SHORT)
        done = extended.closed(directory, SHORT, approval, jobs)
        for job, row in zip(jobs, done["rows"], strict=True):
            check(verify(directory, SHORT, job, approval, tok, bank, anchors) == (row, False),
                  "Short grade drift")
        panels = {a: prior for a in c.PLAN["variants"][1:]}
        for a in future.PLAN["candidates"]:
            panels[a] = parent["rows"]
        panels["P119"] = [r for r in parent["rows"] if r["variant"] == "Original"] + read(
            route.FOLDER / "live.json")["rows"]
        for a in SHORT["variants"][1:]:
            panels[a] = done["rows"]
        plan = long_plan(panels, choices())
        check(not LONG.exists() or read(LONG) == plan, "Existing Long release differs")
    rows = weights()
    check(all(source(arm) in rows for arm in plan["variants"]), "Missing arm")
    return plan, release(plan), rows, anchors


@contextmanager
def process(path, command, lock):
    env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
    with (path / "engine.log").open("a") as log:
        proc = subprocess.Popen(command, cwd=path, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=log, text=True, start_new_session=True, pass_fds=(lock.fileno(),))
        try:
            yield proc
        finally:
            runner.stop(proc)
            proc.stdin.close()
            proc.stdout.close()


class Round(c.first.Study):
    def __init__(self, plan, approval, rows, anchors, deadline, resume):
        self.plan, self.protocol, self.folder = plan, approval, c.ROOT / plan["digest"]
        self.deadline, self.weights, self.anchors = deadline, rows, anchors
        self.jobs, self.session, self.holds, self.rows = c.jobs(plan), secrets.token_hex(16), [], []
        self.charge = self.interrupted = None
        self.stopping = False
        self.tok, self.bank = c.inputs()
        check(self.folder.resolve() == self.folder, "Unsafe directory")
        previous = None
        if self.folder.exists():
            previous = read(self.folder / "live.json")
            check(resume and previous["session"] == resume and previous["protocol"] == approval
                  and previous["digest"] == plan["digest"] and not previous["holds"]
                  and previous["state"] in ("paused", "pressure", "storage", "watchdog"),
                  "Missing or ineligible session")
        else:
            check(not resume, "No session to resume")
            self.folder.mkdir(mode=0o700)
        runner.bind(self.folder / "plan.json", plan)
        runner.bind(self.folder / "protocol.json", {"digest": approval})
        for job in self.jobs:
            path = self.folder / str(job["index"])
            check(path.resolve() == path, "Unsafe trial")
            if self.reload(job):
                check(job["index"] == len(self.rows) - 1 and self.verify(job) == (self.rows[-1], False),
                      "Prior grade changed")
        if previous:
            check(previous["rows"] == self.rows and len(self.rows) < len(self.jobs), "Invalid resume")
            if previous["current"]:
                current = previous["current"]
                job = self.jobs[len(self.rows)]
                tag = current["tag"]
                check(re.fullmatch(r"qw-batch-[0-9a-f]{16}", tag) and
                      all(current[k] == v for k, v in job.items()), "Interrupted slot mismatch")
                stop = read(self.folder / f"interrupted-{tag}.json")
                check(stop["partial"] == current and stop["reason"] == previous["state"], "Missing receipt")
                path = self.folder / str(job["index"])
                archive = self.folder / ("attempt-" + tag)
                check(archive.resolve() == archive, "Unsafe archive")
                archive.mkdir(mode=0o700, exist_ok=True)
                runner.bind(archive / "live.json", previous)
                for name in ("engine.log", "reasoning.json", "progress.json"):
                    old, saved = path / name, archive / name
                    if old.exists():
                        check(not old.is_symlink() and not saved.is_symlink(), "Unsafe trace")
                        if not saved.exists():
                            shutil.copyfile(old, saved)
                        check(metal.digest(old) == metal.digest(saved), "Trace drift")

    def verify(self, job):
        return verify(self.folder, self.plan, job, self.protocol, self.tok, self.bank, self.anchors)

    def trial(self, job, lock):
        check(release(self.plan) == self.protocol, "Release drift")
        index, arm, q = job["index"], job["variant"], job["id"]
        path = self.folder / str(index)
        path.mkdir(mode=0o700, exist_ok=True)
        check(path.resolve() == path and not self.done(job) and not (path / "result.json").exists(), "Unsafe retry")
        tag, start = "qw-batch-" + secrets.token_hex(8), time.monotonic()
        current = dict(**job, tag=tag, phase="starting")
        self.interrupted = None
        self.publish("running", current)

        def publish(phase, **metrics):
            runner.save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

        def capture(turns):
            runner.save(path / "reasoning.json", dict(digest=self.plan["digest"], protocol=self.protocol,
                                                     index=index, tag=tag, turns=turns))

        def generate(proc):
            def decode(ids, left, progress):
                check(left == job["cap"] and len(ids) + left <= self.plan["context"], "Budget drift")
                return metal.exchange(proc, ids, left, self.plan["seed"], progress)

            check(proc.stdout.readline() == "READY\n", "Metal unavailable")
            metrics = bench_baseline.run((self.tok, decode), self.bank[q], self.plan, capture, publish)
            observation = list(map(int, proc.stdout.readline().split()))
            check(proc.wait(timeout=8) == 0 and len(observation) == 4, "Bridge failed")
            return dict(observation=observation, **metrics)

        def probe(proc):
            check(proc.stdout.readline() == "READY\n", "Verification bridge unavailable")
            reads = []
            for query in inputs[-1]:
                began = time.monotonic()
                print(len(query), *query, file=proc.stdin, flush=True)
                scores = list(map(float, proc.stdout.readline().split()))
                reads.append(dict(seconds=time.monotonic() - began, slots=scores, digest=stamp(query)))
            check(proc.wait(timeout=8) == 0, "Pair read failed")
            return reads

        def watch(command, fn):
            nonlocal current
            with process(path, command, lock) as proc:
                with ThreadPoolExecutor(max_workers=1) as pool:
                    work = pool.submit(fn, proc)
                    try:
                        while not work.done():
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
                                work.result(timeout=3)
                            except TimeoutError:
                                pass
                        return work.result()
                    finally:
                        runner.stop(proc)

        name = source(arm)
        with model(self.folder, name, self.weights[name]) as gguf:
            command = ([extended.BINARY, future.ORIGINAL, gguf] if arm == "P119" else
                       [future.BINARY, gguf, future.ORIGINAL, future.PLAN["afterClose"].get(arm, "keep")])
            metrics = watch(command, generate)
        if isinstance(metrics, str):
            return metrics
        wall = time.monotonic() - start
        if self.plan == SHORT and arm == "Original":
            turn, = read(path / "reasoning.json")["turns"]
            future.match(arm, turn["tokenIds"], self.anchors[arm, q])
            check(metrics["observation"] == self.anchors["observation", q], "Rival drift")
            inputs = paired_requests(self.tok, self.bank[q]["ids"], turn["tokenIds"],
                                     metrics["observation"], job["cap"])
            reads = []
            if inputs is not None:
                publish("verifying", **{k: metrics[k] for k in ("generated", "reasoning", "inputs", "turns", "active")})
                reads = watch([BINARY, future.ORIGINAL], probe)
                if isinstance(reads, str):
                    return reads
            metrics.update(reads=reads, diagnostic=grade_probe(inputs, reads, self.bank[q]["expected"]),
                           diagnosticWall=time.monotonic() - start - wall)
        check(self.protocol == release(self.plan), "Runtime drift")
        result = dict(job=job, tag=tag, protocol=self.protocol, wall=wall, **metrics)
        result["seal"] = stamp(result)
        runner.validate_result(result, job, self.protocol)
        runner.save(path / "result.json", result)
        _, loop = self.verify(job)
        check(self.reload(job), "Uncommitted result")
        self.publish("running")
        return "review" if loop else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--panel", choices=("short", "long"), default="short")
    parser.add_argument("--deadline", type=int)
    parser.add_argument("--resume-session")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--headers", type=Path)
    mode.add_argument("--approve")
    args = parser.parse_args()
    os.umask(0o077)
    if args.headers:
        build(args.headers)
    prepared = prepare(args.panel)
    plan, approval, _, _ = prepared
    if not args.approve:
        print(json.dumps(dict(plan=plan["digest"], variants=plan["variants"], jobs=len(c.jobs(plan)),
                              approval=approval, launched=False)))
        return
    check(args.approve == approval and args.deadline and time.time() < args.deadline, "Release and cutoff required")
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        check(release(plan) == approval and not runner.safety(False)[0], "Resource or protocol hold")
        if args.panel == "long":
            check(choices() == plan["selection"], "Roster changed")
            runner.bind(LONG, plan)
        run = Round(*prepared, args.deadline, args.resume_session)
        route.execute(run, lock)


if __name__ == "__main__":
    main()
