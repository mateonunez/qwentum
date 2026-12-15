"""A sealed local supplement to the completed UD Original GPQA panels.

The parent is strictly read-only. The model path is a disposable APFS clone.
Only an explicit digest, a free experiment lock and an intact parent allow inference.
"""

import argparse
import ctypes
import fcntl
import json
import os
import secrets
import signal
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path

import bench_baseline
import bench_metal as metal
import bench_runner as runner
import metal_gpqa
from repetition import longest_repeat
from transfer import check, sha, stamp
from transfer_night import read
from ud_rows import CACHE, CLOSE, HERE, OUTPUT, PROFILE, STRIDE, Codec, describe, native_rows, original_rows

PARENT = runner.contract.load(HERE / "bench-ud-gpqa-fit.json")
PLAN = read(HERE / "bench-ud-series-v1.json")
PIN = "f16aaefa568323fc47ff1f28de0cbd053cb80b321354d98f85bdc2118314fdb4"
SOURCES = ("ud_series.py", "ud_rows.py", "ud_codec.cpp", "repetition.py")
DIRECTORY = CACHE / "runs" / PIN


def jobs(plan):
    check(plan["digest"] == PIN == stamp({k: v for k, v in plan.items() if k != "digest"}), "Unsealed series")
    check(plan["source"] == PARENT["digest"] and plan["lanes"] == PARENT["lanes"], "Parent drift")
    arms = plan["variants"]
    check(arms == list(plan["closeRows"]) == ["Original", "H1", "H2", "H3"], "Arm drift")
    result = []
    for i, lane in enumerate(plan["lanes"]):
        for j, name in enumerate(lane["ids"]):
            first = (i + j) % len(arms)
            for variant in arms[first:] + arms[:first]:
                result.append(dict(index=len(result), suite=lane["suite"], id=name, cap=lane["caps"][0],
                                   variant=variant))
    return result


def validated_trace(directory, plan, job, protocol, question, tok):
    data = read(directory / "result.json")
    row = runner.validate_result(data, job, protocol)
    trace = read(directory / "reasoning.json")
    check(trace["digest"] == plan["digest"] and trace["index"] == job["index"] and
          trace["tag"] == row["tag"] and trace["protocol"] == protocol, "Trace identity drift")
    check(stamp(trace["turns"]) == data["turnsHash"], "Recorded turns changed")
    turn, = trace["turns"]
    ids = turn["tokenIds"]
    check(stamp(ids) == turn["sequenceHash"] and len(ids) == data["generated"] and
          stamp(question["ids"]) == turn["promptHash"] and question["cap"] == job["cap"], "GPQA input drift")
    ended = ids[-1] in bench_baseline.EOS
    check(ended == data["naturalEnd"] and metal_gpqa.strict(
        tok, ids[:-1] if ended else ids, ended, question["expected"]) == data["gpqaStatus"], "Grade drift")
    check(data["reasoning"] == turn["reasoning"], "Reasoning count drift")
    return row, trace, data["seal"], longest_repeat(ids[:data["reasoning"]])


def parent_rows(bank, tok):
    status = runner.inspect_plan(PARENT)
    check(status["ready"], "Original protocol changed")
    directory = runner.BASE / PARENT["digest"]
    live = read(directory / "live.json")
    check(live["digest"] == PARENT["digest"] and live["protocol"] == status["protocol"] and
          live["state"] == "complete" and not live["holds"] and not live["current"], "Original not complete")
    records = {}
    for job, published in zip(runner.contract.jobs(PARENT), live["rows"], strict=True):
        item = validated_trace(directory / str(job["index"]), PARENT, job, status["protocol"], bank[job["id"]], tok)
        row, _, _, loop = item
        check(row == published and row["repeatTokens"] < 256 and not loop, "Original requires loop or grade review")
        records[job["id"]] = item
    return records


def reconstruct():
    jobs(PLAN)
    codec = Codec(CACHE / "codec")
    original, opening = original_rows()
    check(sha(opening) == "4af0c9da6323fb76c9849ec03295a561b262a9c1239f8cd2b72eda63d8b6311f", "OPEN drift")
    rows = native_rows(codec, original, opening)
    check({name: sha(row) for name, row in rows.items()} == PLAN["closeRows"], "Q6_K edit drift")
    return rows, describe(codec, rows)


def clone(source, target):
    check(not target.exists() and not target.is_symlink() and source.resolve() == source, "Unsafe clone")
    if ctypes.CDLL(None, use_errno=True).clonefile(os.fsencode(source), os.fsencode(target), 0):
        raise OSError(ctypes.get_errno(), "APFS clone required")
    check(not source.samefile(target) and target.resolve() == target and
          source.stat().st_size == target.stat().st_size, "Clone identity")


@contextmanager
def edited_file(directory, name, row):
    check(name != "Original" and len(row) == STRIDE and sha(row) == PLAN["closeRows"][name], "Unknown row")
    with tempfile.TemporaryDirectory(dir=directory) as tmp:
        for part in PROFILE["shards"]:
            clone(metal.HOME / part["file"], Path(tmp) / part["file"])
        target = Path(tmp) / PROFILE["shards"][0]["file"]
        target.chmod(0o600)
        offset = OUTPUT + CLOSE * STRIDE
        with target.open("r+b") as file:
            file.seek(offset)
            check(sha(file.read(STRIDE)) == PLAN["closeRows"]["Original"], "Unexpected base row")
            file.seek(offset)
            check(file.write(row) == STRIDE, "Short write")
            file.seek(offset)
            check(file.read(STRIDE) == row, "Patched row drift")
        target.chmod(0o400)
        yield target


def source_identity():
    return stamp({name: sha((HERE / name).read_bytes()) for name in SOURCES})


class Study(runner.Run):
    def __init__(self, bank, tok, parent, rows, audit, folder, deadline):
        self.plan, self.folder, self.deadline = PLAN, folder, deadline
        self.bank, self.tok, self.weights = bank, tok, rows
        self.jobs, self.session, self.holds, self.rows = jobs(PLAN), secrets.token_hex(16), [], []
        self.charge = self.interrupted = None
        self.stopping = False
        self.source = source_identity()
        self.original = runner.identity(PARENT)
        references = {key: record[2] for key, record in parent.items()}
        self.protocol = stamp(dict(plan=PIN, parent=self.original, references=references,
                                   source=self.source, codec=metal.digest(CACHE / "codec")))
        runner.bind(folder / "plan.json", PLAN)
        runner.bind(folder / "protocol.json", {"digest": self.protocol})
        runner.bind(folder / "provenance.json", dict(rows=audit, source=self.source, references=references))
        for job in self.jobs:
            index, name = job["index"], job["id"]
            path = folder / str(index)
            check(not path.is_symlink(), "Unsafe slot")
            if job["variant"] == "Original":
                # Local projection, never a new grade or a second model call.
                row, trace, seal, _ = parent[name]
                check(all(row[k] == job[k] for k in ("suite", "variant", "id", "cap")), "Unpaired reference")
                self.rows.append({**row, "index": index})
                path.mkdir(exist_ok=True)
                runner.bind(path / "reasoning.json", dict(trace, digest=PIN, index=index,
                            protocol=self.protocol, reference=dict(seal=seal, index=row["index"])))
            elif self.reload(job):
                validated_trace(path, PLAN, job, self.protocol, bank[name], tok)

    def guard(self, active):
        return "paused" if time.time() >= self.deadline else super().guard(active)

    def await_ready(self, active):
        while (reason := self.guard(active)):
            self.publish(reason)
            if reason != "power":
                return False
            time.sleep(5)
            active = False
        return True

    def trial(self, job, lock):
        check(self.source == source_identity() and self.original == runner.identity(PARENT), "Protocol changed")
        name, index = job["variant"], job["index"]
        path = self.folder / str(index)
        path.mkdir(mode=0o700, exist_ok=True)
        check(not self.done(job) and not path.is_symlink() and not (path / "result.json").exists(), "Unsafe retry")
        tag = "qw-study-" + secrets.token_hex(8)
        start = time.monotonic()
        current = dict(**job, tag=tag, phase="starting")
        self.interrupted = None
        self.publish("running", current)

        def publish(phase, **metrics):
            runner.save(path / "progress.json", dict(tag=tag, phase=phase, **metrics))

        def capture(turns):
            runner.save(path / "reasoning.json", dict(digest=PIN, protocol=self.protocol,
                                                     index=index, tag=tag, turns=turns))

        with edited_file(self.folder, name, self.weights[name]) as gguf, (path / "engine.log").open("w") as log:
            env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
            proc = subprocess.Popen([metal.HOME / "decode", gguf, "--gpqa-31"], cwd=path, env=env,
                                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log,
                                    text=True, start_new_session=True, pass_fds=(lock.fileno(),))

            def work():
                def generate(ids, left, progress):
                    check(len(ids) + left <= PLAN["context"] and left == job["cap"], "Budget drift")
                    return metal.exchange(proc, ids, left, PROFILE["seed"], progress)

                check(proc.stdout.readline() == "READY\n", "Metal unavailable")
                result = bench_baseline.run((self.tok, generate), self.bank[job["id"]], PLAN, capture, publish)
                proc.stdin.close()
                check(proc.wait(timeout=6) == 0, "Decoder failed")
                return result

            with ThreadPoolExecutor(max_workers=1) as pool:
                future = pool.submit(work)
                try:
                    while not future.done():
                        elapsed = time.monotonic() - start
                        reason = self.guard(True)
                        if elapsed > runner.MAX_SECONDS[job["suite"]]:
                            reason = "watchdog"
                        latest = path / "progress.json"
                        info = read(latest) if latest.exists() else {}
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
                    metrics = future.result()
                    wall = time.monotonic() - start
                finally:
                    runner.stop(proc)
                    proc.stdout.close()
                    proc.stdin.close()
        check(self.source == source_identity() and self.original == runner.identity(PARENT), "Runtime drift")
        result = dict(job=job, tag=tag, protocol=self.protocol, wall=wall, **metrics)
        result["seal"] = stamp(result)
        runner.validate_result(result, job, self.protocol)
        runner.save(path / "result.json", result)
        _, _, _, loop = validated_trace(path, PLAN, job, self.protocol, self.bank[job["id"]], self.tok)
        self.reload(job)
        self.publish("running")
        return "review" if loop or metrics["repeatTokens"] >= 256 else None

    def execute(self, lock):
        def heartbeat():
            if not self.await_ready(False):
                raise runner.PreparationStopped
            self.publish("preparing")

        heartbeat()
        metal.verify_weights(PROFILE, heartbeat)
        active = False
        for job in self.jobs:
            if self.done(job):
                continue
            if not self.await_ready(active):
                return
            reason = self.trial(job, lock)
            active = True
            if reason:
                self.publish(reason)
                return
        self.publish("complete")


def main():
    from tokenizers import Tokenizer

    parser = argparse.ArgumentParser()
    parser.add_argument("--approve")
    parser.add_argument("--deadline", type=int)
    args = parser.parse_args()
    tok = Tokenizer.from_file(str(metal.HOME / "tokenizer.json"))
    bank = metal_gpqa.bank(tok, PARENT)
    rows, audit = reconstruct()
    if args.approve is None:
        print(json.dumps(dict(plan=PIN, questions=len(bank), weights=audit, launched=False)))
        return
    check(args.approve == PIN and args.deadline and time.time() < args.deadline, "Digest and deadline required")
    check(not runner.LOCK.is_symlink() and runner.LOCK.is_file(), "Missing shared lock")
    os.umask(0o077)
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        parent = parent_rows(bank, tok)
        check(DIRECTORY.resolve() == DIRECTORY, "Unsafe output directory")
        DIRECTORY.mkdir(parents=True, mode=0o700, exist_ok=True)
        study = Study(bank, tok, parent, rows, audit, DIRECTORY, args.deadline)
        signal.signal(signal.SIGTERM, study.interrupt)
        signal.signal(signal.SIGINT, study.interrupt)
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            study.execute(lock)
        except runner.PreparationStopped:
            return
        except Exception:
            study.publish("review")
            raise
        finally:
            awake.terminate()
            awake.wait()


if __name__ == "__main__":
    main()
