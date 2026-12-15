"""Private, development-only sampling diagnostics. No evaluation IDs, rescheduling or ranking."""

import argparse
import csv
import fcntl
import io
import json
import os
import random
import signal
import subprocess
import tempfile
import time
import zipfile
from pathlib import Path

import numpy as np

import bench_metal as metal
import bench_runner as runner
import metal_gpqa
import ud_series
from transfer import check, sha, stamp
from transfer_agent import EOS
from ud_rows import CACHE, CLOSE, HERE, OUTPUT, PROFILE, STRIDE, Codec, original_rows

PANEL = (("main", 101), ("main", 69), ("diamond", 66), ("diamond", 115), ("main", 138), ("main", 85))
PROMPTS = "ed73bb490932bf306a38774e00f4b25458911e654f22cc38e3cdff64d2b82f7f"
KEYS = "a4b6d874e0f9d5ccb96cf71dc1d871518d6795f2b7b1425efe2530261bfcc374"
GRID = [0] + np.rint(np.expm1(np.linspace(np.log(17), np.log(513), 35))).astype(int).tolist()
FIXED = [80, 128, 192, 256, 384, 512]
POINTS = sorted(set(GRID + FIXED + [64]))
TRACE = np.dtype([("hidden", "<f4", (2048,)), ("effective", "<f4", (2048,)), ("heads", "<f4", (3,)),
                  ("top", "<f4", (20,)), ("sample", "<i4"), ("token", "<i4")])
FORCE = np.dtype([("letters", "<f4", (4,)), ("branch", "<i4", (8,))])


def development(tok):
    """Match the historical dev IDs and answer order, with the current tokenizer."""
    def rows(name, expected):
        blob = bank.read(f"dataset/gpqa_{name}.csv", pwd=b"deserted-untie-orchid")
        check(sha(blob) == expected, "Source drift")
        return list(csv.DictReader(io.StringIO(blob.decode("utf-8-sig"))))

    def key(r):
        return " ".join(r["Question"].split()).casefold()

    with zipfile.ZipFile(metal_gpqa.CACHE / "gpqa.zip") as bank:
        diamond = rows("diamond", metal_gpqa.CHECKSUM)
        exclude = set(map(key, diamond))
        main = [r for r in rows("main", metal_gpqa.MAIN) if key(r) not in exclude]
    chosen = {}
    for split, data in [("main", main), ("diamond", diamond)]:
        rng = random.Random(347)
        rng.shuffle(data)
        for i, row in enumerate(data, 1):
            order = list(range(4))
            rng.shuffle(order)
            if (split, i) not in PANEL:
                continue
            opts = [row["Correct Answer"]] + [row[f"Incorrect Answer {n}"] for n in (1, 2, 3)]
            choices = "\n".join(f"{letter}) {opts[k]}" for letter, k in zip("ABCD", order, strict=True))
            user = row["Question"] + "\n" + choices + "\nReply with the letter only."
            chosen[split, i] = tok.encode(metal_gpqa.TEMPLATE.format(user)).ids, order.index(0)
    prompts, keys = zip(*(chosen[item] for item in PANEL), strict=True)
    check(sha(json.dumps(prompts).encode()) == PROMPTS and sha(bytes(keys)) == KEYS, "Dev identity drift")
    return prompts, keys


def read_trace(data, points):
    trace = np.empty(513, dtype=TRACE)
    probes = np.empty(len(points), dtype=FORCE)

    def next_record(dtype):
        blob = data.read(dtype.itemsize)
        check(len(blob) == dtype.itemsize, "Truncated development evidence")
        return np.frombuffer(blob, dtype=dtype)[0]

    for t in range(513):
        trace[t] = next_record(TRACE)
        if t in points:
            probes[points.index(t)] = next_record(FORCE)
    return trace, probes


def validate(data, codec, tok, keys):
    control, _ = read_trace(data, [])
    traces, probes = zip(*(read_trace(data, POINTS) for _ in PANEL), strict=True)
    check(not data.read(1), "Too many observations")
    x, p = np.stack(traces), np.stack(probes)
    check(all(np.isfinite(x[k]).all() for k in ("heads", "hidden", "effective", "top")), "Nonfinite state")
    check(np.array_equal(control["token"], x["token"][0]) and
          np.allclose(control["heads"], x["heads"][0], atol=0.0001, rtol=0), "Rollback changed D1")
    check(np.all(np.diff(x["top"], axis=-1) <= 0) and np.isfinite(p["letters"]).all(), "Bad probes")
    check((x["token"] >= 0).all() and (x["token"] < metal.VOCAB).all() and
          not np.isin(x["token"], (CLOSE, *EOS)).any(), "Bad conditional continuation")
    with (metal.HOME / PROFILE["shards"][0]["file"]).open("rb") as f:
        f.seek(OUTPUT + EOS[0] * STRIDE)
        end = f.read(STRIDE)
    w = np.stack([codec.decode(row) for row in (*original_rows(), end)])
    errors = {k: float(np.max(np.abs(x[k] @ w.T - x["heads"]))) for k in ("hidden", "effective")}
    best = min(errors, key=errors.get)
    check(errors[best] < 0.15, f"Native logit mismatch {errors}")
    status = []
    for q, query in enumerate(p):
        for j, branch in enumerate(query["branch"]):
            ids = branch[branch != -1].tolist()
            check(ids and all(0 <= k < metal.VOCAB for k in ids), "Bad branch length")
            ended = ids[-1] in EOS
            grade = metal_gpqa.strict(tok, [CLOSE] + (ids[:-1] if ended else ids), ended, keys[q])
            status.append(dict(question=q, t=POINTS[j], status=grade))
    z = p["letters"].astype(float)
    one_hot = np.eye(4, dtype=bool)[list(keys), None, :]
    margins = np.where(one_hot, z, 0).sum(axis=-1) - np.where(one_hot, -np.inf, z).max(axis=-1)
    arrays = dict(h=x[best], heads=x["heads"], top=x["top"], seq=x["token"], sample=x["sample"],
                  branches=p["branch"], letters=p["letters"], margins=margins)
    audit = dict(positions=len(PANEL) * 513, forced=len(status), interventions=int((x["sample"] != x["token"]).sum()),
                 projection=best, errors=errors, replayD1=True, labels=status)
    return arrays, audit


def specification():
    return dict(id="ud-probability-v1", dev=PROMPTS, keys=KEYS, points=POINTS, fixed=FIXED,
                seed=PROFILE["seed"], registry=stamp(PROFILE), source=ud_series.PIN,
                runtime=runner.identity(ud_series.PARENT), probe=metal.digest(CACHE / "probe"),
                codec=metal.digest(CACHE / "codec"),
                code={n: sha((HERE / n).read_bytes()) for n in ["ud_probe.cpp", "ud_development.py", "ud_rows.py"]})


def request(prompts, tok):
    letters = [tok.encode(letter).ids for letter in "ABCD"]
    check(all(len(x) == 1 for x in letters), "Need one-token letters")
    lines = []
    for i, ids in enumerate([prompts[0], *prompts]):
        points = [] if i == 0 else POINTS
        lines.append(" ".join(map(str, [len(ids), len(points), *(x[0] for x in letters), *points, *ids])))
    return ("\n".join(lines) + "\n").encode()


def measure(plan, tok, prompts, keys, lock, deadline):
    folder = CACHE / "development" / stamp(plan)
    check(folder.resolve() == folder, "Unsafe study location")
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    runner.bind(folder / "plan.json", plan)
    check(not (folder / "audit.json").exists(), "Already collected")
    stopping = False

    def halt(*_):
        nonlocal stopping
        stopping = True

    def guard():
        reason, _ = runner.safety(True)
        check(not reason and not stopping and time.time() < deadline, reason or "paused")

    signal.signal(signal.SIGTERM, halt)
    signal.signal(signal.SIGINT, halt)
    check(not runner.safety(False)[0], "Power or pressure hold")
    start = time.monotonic()
    with tempfile.TemporaryFile(dir=folder) as data, (folder / "instrument.log").open("w") as log:
        guard()
        cmd = [CACHE / "probe", metal.HOME / PROFILE["shards"][0]["file"]]
        env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
        proc = subprocess.Popen(cmd, cwd=folder, stdin=subprocess.PIPE, stdout=data, stderr=log,
                                env=env, start_new_session=True, pass_fds=(lock.fileno(),))
        try:
            payload = request(prompts, tok)
            while proc.poll() is None:
                guard()
                check(time.monotonic() - start < 600, "Probe watchdog")
                try:
                    proc.communicate(input=payload, timeout=4)
                except subprocess.TimeoutExpired:
                    payload = None
                print("bytes", os.fstat(data.fileno()).st_size, flush=True)
            check(proc.returncode == 0, "Development instrument failed")
        finally:
            runner.stop(proc)
        guard()
        data.seek(0)
        arrays, audit = validate(data, Codec(CACHE / "codec"), tok, keys)
    check(specification() == plan, "Probe inputs changed")
    path = folder / "observations.npz"
    np.savez(path, **arrays)
    audit.update(plan=stamp(plan), observations=metal.digest(path), elapsed=time.monotonic()-start)
    runner.bind(folder / "audit.json", audit)
    print(json.dumps({k: v for k, v in audit.items() if k != "labels"}))


def main():
    from tokenizers import Tokenizer

    parser = argparse.ArgumentParser()
    parser.add_argument("--approve")
    parser.add_argument("--deadline", type=int)
    args = parser.parse_args()
    tok = Tokenizer.from_file(str(metal.HOME / "tokenizer.json"))
    prompts, keys = development(tok)
    request(prompts, tok)
    plan = specification()
    if args.approve is None:
        print(json.dumps(dict(plan=stamp(plan), questions=len(prompts), checkpoints=len(POINTS), launched=False)))
        return
    check(args.approve == stamp(plan) and args.deadline and time.time() < args.deadline, "Digest and deadline required")
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    os.umask(0o077)
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        parent = ud_series.parent_rows(metal_gpqa.bank(tok, ud_series.PARENT), tok)
        check(len(parent) == 31, "Incomplete Original")
        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            measure(plan, tok, prompts, keys, lock, args.deadline)
        finally:
            awake.terminate()
            awake.wait()


if __name__ == "__main__":
    main()
