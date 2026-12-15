"""One operator-approved development study. No promotion or access to scored queues."""

import argparse
import fcntl
import json
import os
import re
import select
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import bench_metal as metal
import bench_runner as runner
import metal_gpqa
import numpy as np
import ud_development as dev
from repetition import longest_repeat
from tokenizers import Tokenizer
from transfer import ROOT, check, sha, stamp
from transfer_agent import CLOSE, EOS
from ud_rows import CACHE, HERE, PROFILE

sys.path.insert(0, str(ROOT))
from research.screen import convergence_contract as contract
from research.screen import native_receipts as receipts
from research.screen.convergence import native_rows
from research.screen.ud_draw_audit import AUDIT

PLAN = contract.PLAN
STUDY = CACHE / "future-native"
SOURCE = HERE / "ud_research.cpp"
POLICY = "2bbc8aa84350f0e23d8d48df6c7c3214c0e5d72bd21687e124efd84581e9e5a9"
DECLARATION = {
    "revision": "UD-FWP-native-v1",
    "development": True,
    "limits": [35, 18, 72],
    "deploy": False,
    "calibration": "D1-D6 r1 mask, identical 517-step control to CLOSE, 5 branches of up to 8",
    "pilot": "P118.v1 all reached, seed major, canonical explicit choices only",
    "exact": "P117.v1 D1 seed 74112 cap 4096 serial/text/signs/serial, full snapshot and replay",
    "repeatHold": 256,
    "context": 6144,
    "gpuLayers": 31,
    "maxCaseSeconds": 1800,
}


def compile_bridge(headers):
    """Use only the seven pinned headers in a fresh build directory. No model loads."""
    metal.identity(PROFILE)
    lib = metal.HOME / ("llama-" + PROFILE["release"])
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp)
        for name, expected in PROFILE["headers"].items():
            data = (headers / name).read_bytes()
            check(sha(data) == expected, "Header mismatch")
            (path / name).write_bytes(data)
        dest = path / "bridge"
        subprocess.run(
            [
                "/usr/bin/clang++",
                "-arch",
                "arm64",
                "-std=c++17",
                "-O2",
                "-Wall",
                "-Wextra",
                "-Werror",
                "-I",
                path,
                SOURCE,
                "-L",
                lib,
                "-Wl,-rpath," + str(lib),
                "-lllama",
                "-lggml",
                "-lggml-cpu",
                "-lggml-base",
                "-o",
                dest,
            ],
            check=True,
        )
        subprocess.run([dest, "--check-sampler"], check=True, timeout=30)
        study = STUDY / sha(SOURCE.read_bytes())
        check(study.resolve() == study, "Unsafe build directory")
        study.mkdir(mode=0o700, parents=True, exist_ok=True)
        binary = study / "bridge"
        if not binary.exists():
            with binary.open("xb") as file:
                file.write(dest.read_bytes())
            binary.chmod(0o500)
        check(binary.resolve() == binary and metal.digest(binary) == metal.digest(dest), "Build changed")


def identify():
    check(
        sha(contract.PLAN_BYTES) == POLICY and stamp(dev.specification()) == PLAN["capture"], "Capture drift"
    )
    capture = CACHE / "development" / PLAN["capture"]
    check(
        capture.resolve() == capture and stamp(runner.read(capture / "plan.json")) == PLAN["capture"],
        "Wrong plan",
    )
    check(
        metal.digest(capture / "audit.json") == AUDIT
        and metal.digest(capture / "observations.npz") == PLAN["observations"],
        "r1 drift",
    )
    bridge = STUDY / sha(SOURCE.read_bytes()) / "bridge"
    check(bridge.resolve() == bridge and bridge.is_file() and os.access(bridge, os.X_OK), "Missing bridge")
    files = [
        SOURCE,
        Path(__file__),
        Path(contract.__file__),
        Path(receipts.__file__),
        contract.HERE / "convergence.py",
        contract.HERE / "ud_draw_audit.py",
        HERE / "repetition.py",
    ]
    plan = dict(
        **DECLARATION,
        bridge=metal.digest(bridge),
        code={p.name: metal.digest(p) for p in files},
        policy=POLICY,
        capture=PLAN["capture"],
        identity=stamp(metal.identity(PROFILE)),
    )
    return bridge, plan


def score(tok, ids, key):
    eos = ids[-1] in EOS
    return metal_gpqa.strict(tok, ids[:-1] if eos else ids, eos, key)


def semantic(tok, ids):
    # This literal closed-choice task has no free-text adjudicator. Never infer intent from reasoning.
    if ids.count(CLOSE) != 1 or ids[-1] not in EOS:
        return None
    text = tok.decode(ids[ids.index(CLOSE) + 1 : -1], skip_special_tokens=False).strip()
    match = re.fullmatch(r"[\s*($\\\[\]{}]*(?:boxed\{)?([A-D])[\s*.$)\]{}!]*", text)
    return "ABCD".index(match[1]) if match else None


def loop_check(tokens):
    span = longest_repeat(tokens)
    check(not span or span["length"] < DECLARATION["repeatHold"], "Sustained repetition, manual review")


def capture_data(tok):
    prompts, keys = dev.development(tok)
    check(all(0 < len(p) <= 2048 for p in prompts), "Context drift")
    capture = CACHE / "development" / PLAN["capture"]
    labels = {(l["question"], l["t"]): l["status"] for l in runner.read(capture / "audit.json")["labels"]}
    with np.load(capture / "observations.npz", allow_pickle=False) as data:
        raw, observed, b = data["seq"], data["sample"], data["branches"]
    mask, valid = contract.support(raw, observed, PLAN["r2"]["fixed"])
    check(dev.FIXED == PLAN["r2"]["fixed"] and valid.sum() == PLAN["r2"]["support"], "Changed support")
    expected = []
    for q in range(len(prompts)):
        controls = {}
        for t in dev.FIXED:
            if mask[q, t]:
                values = b[q, dev.POINTS.index(t)]
                controls[t] = {"ids": values[values >= 0].tolist(), "status": labels[q, t]}
        expected.append((observed[q, mask[q]].tolist(), controls))
    rows, _, _ = native_rows(metal.HOME, PROFILE, tok)
    return prompts, keys, expected, [contract.output_plane(rows, random) for random in (False, True)]


def collect(proc, n, guard):
    buf = bytearray()
    while len(buf) < n:
        guard()
        if select.select([proc.stdout], [], [], 1)[0]:
            data = os.read(proc.stdout.fileno(), min(n - len(buf), 1024 * 1024))
            check(data, "Bridge stopped before result")
            buf.extend(data)
    return bytes(buf)


def raw_file(path, packet):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(packet)
    try:
        os.link(tmp.name, path)
    finally:
        os.unlink(tmp.name)


def batch(folder, phase, items, mode, engine, validate):
    """A full packet is the smallest retry unit. Save it before any interpretation."""
    outputs = []
    proc = None
    try:
        for i, (prompt, seed) in enumerate(items):
            path = folder / f"{phase}-{i}.bin"
            check(path.resolve() == path, "Unsafe receipt")
            if not path.exists():
                check(engine is not None, "Missing receipt")
                bridge, fd, guard, publish = engine
                start = time.monotonic()

                def heartbeat(start=start, guard=guard):
                    guard()
                    check(time.monotonic() - start < DECLARATION["maxCaseSeconds"], "Case watchdog")

                heartbeat()
                publish(phase, i, len(items))
                if proc is None:
                    env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
                    cmd = [bridge, metal.HOME / PROFILE["shards"][0]["file"], str(mode)]
                    with (folder / f"{phase}.log").open("ab") as log:
                        proc = subprocess.Popen(
                            cmd,
                            cwd=folder,
                            env=env,
                            stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE,
                            stderr=log,
                            pass_fds=(fd,),
                            start_new_session=True,
                            bufsize=0,
                        )
                data = (" ".join(map(str, [len(prompt), seed, *prompt])) + "\n").encode()
                check(proc.stdin.write(data) == len(data), "Incomplete prompt")
                head = collect(proc, receipts.HEADER.size, heartbeat)
                n, _ = receipts.HEADER.unpack(head)
                check(0 < n <= 8 * 1024**2, "Oversize record")
                packet = head + collect(proc, n, heartbeat)
                raw_file(path, packet)
            else:
                packet = path.read_bytes()
            receipt = {
                "groupIndex": i,
                "seed": seed,
                "prompt": stamp(prompt),
                "mode": mode,
                "data": sha(packet),
            }
            check_path = path.with_suffix(".json")
            if engine:
                runner.bind(check_path, receipt)
            check(
                check_path.resolve() == check_path and runner.read(check_path) == receipt,
                "Private evidence mismatch",
            )
            outputs.append(validate(i, packet))
            if engine:
                engine[3](phase, i + 1, len(items))
        if proc is not None:
            proc.stdin.close()
            check(proc.wait(timeout=20) == 0, "Bridge teardown failed")
    finally:
        if proc is not None:
            runner.stop(proc)
            proc.stdout.close()
            if not proc.stdin.closed:
                proc.stdin.close()
    return outputs


def study(folder, engine, plan):
    tok = Tokenizer.from_file(str(metal.HOME / "tokenizer.json"))
    prompts, keys, prior, planes = capture_data(tok)
    digest = stamp(plan)

    def save(phase, report):
        record = {"study": digest, "stage": phase, "development": True, "report": report}
        data = dict(**record, seal=stamp(record))
        path = folder / (phase + ".json")
        if engine:
            runner.bind(path, data)
        check(runner.read(path) == data, "Report drift")
        return data

    def audit(i, packet):
        return receipts.calibration(packet, i, *prior[i], lambda ids: score(tok, ids, keys[i]))

    groups = batch(folder, "calibration", [(p, 74112) for p in prompts], 0, engine, audit)
    required = {(q, t) for q, (_, checkpoints) in enumerate(prior) for t in checkpoints}
    points = [p for group in groups for p in group]
    calibration = save("calibration", receipts.calibration_report(points, required))
    control = calibration["report"]
    check(
        control["direct"] == 28 and control["predicted"] == control["confirmed"] == 14,
        "Reset audit does not match the live sampler",
    )

    jobs = [(q, s) for s in PLAN["pilot"]["seeds"] for q in range(len(prompts))]

    def pilot(i, packet):
        q, seed = jobs[i]
        trial = receipts.pilot(
            packet,
            q,
            seed,
            stamp(prompts[q]),
            keys[q],
            planes,
            lambda ids: score(tok, ids, keys[q]),
            lambda ids: semantic(tok, ids),
            loop_check,
        )
        return trial

    rows = batch(folder, "pilot", [(prompts[q], s) for q, s in jobs], 1, engine, pilot)
    convergence = save("pilot", receipts.pilot_report(rows))

    checks = {}
    sequences = {}
    for name, mode in [("serial", 2), ("text", 3), ("signs", 4), ("repeat", 2)]:
        [(ids, info)] = batch(
            folder, name, [(prompts[0], 74112)], mode, engine, lambda _, blob: receipts.exact(blob)
        )
        loop_check(ids[: ids.index(CLOSE)] if CLOSE in ids else ids)
        checks[name] = info
        sequences[name] = ids
    baseline = sequences["serial"]
    for name, ids in sequences.items():
        diff = next((i for i, (x, y) in enumerate(zip(baseline, ids)) if x != y), None)
        checks[name]["firstDifference"] = (
            min(len(ids), len(baseline)) if diff is None and ids != baseline else diff
        )
    parity = all(seq == baseline for seq in sequences.values())
    result = save(
        "exact",
        {
            "controls": checks,
            "parity": parity,
            "groups": 1,
            "eligible": False,
            "matchesPilot": stamp(baseline) == rows[0]["original"]["sequence"],
        },
    )
    return {"calibration": calibration["seal"], "pilot": convergence["seal"], "exact": result["seal"]}


def execute(bridge, plan, deadline):
    digest = stamp(plan)
    folder = STUDY / digest
    check(
        folder.resolve() == folder and runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Unsafe study"
    )
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        folder.mkdir(exist_ok=True, mode=0o700)
        runner.bind(folder / "plan.json", plan)
        check(not (folder / "complete.json").exists(), "Already finished")
        stopping = False

        def stop(*_):
            nonlocal stopping
            stopping = True

        signal.signal(signal.SIGINT, stop)
        signal.signal(signal.SIGTERM, stop)

        def guard(active=True):
            check(not stopping and time.time() < deadline - 8 and not (folder / "stop").exists(), "Paused")
            reason, _ = runner.safety(active)
            check(not reason, reason or "ready")

        def publish(phase, n=0, total=0):
            runner.save(
                folder / "state.json",
                {
                    "study": digest,
                    "phase": phase,
                    "completed": n,
                    "total": total,
                    "updated": int(time.time()),
                    "deadline": deadline,
                },
            )
            print(phase, n, total, flush=True)

        awake = subprocess.Popen(["/usr/bin/caffeinate", "-s", "-w", str(os.getpid())])
        try:
            guard(False)
            publish("preparing")
            metal.verify_weights(PROFILE, guard)
            check(identify() == (bridge, plan), "Study changed before start")
            results = study(folder, (bridge, lock.fileno(), guard, publish), plan)
            check(identify() == (bridge, plan), "Study changed while running")
            runner.bind(folder / "complete.json", {"study": digest, "outputs": results})
            publish("complete")
        except Exception:
            publish("review")
            raise
        finally:
            awake.terminate()
            awake.wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--build", type=Path, metavar="PINNED_HEADER_DIRECTORY")
    mode.add_argument("--approve")
    mode.add_argument("--replay", action="store_true")
    parser.add_argument("--deadline", type=int)
    args = parser.parse_args()
    os.umask(0o077)
    if args.build:
        compile_bridge(args.build)
        return
    bridge, plan = identify()
    digest = stamp(plan)
    if args.approve is not None:
        check(
            args.approve == digest and args.deadline and time.time() < args.deadline,
            "Digest and deadline required",
        )
        execute(bridge, plan, args.deadline)
    elif args.replay:
        folder = STUDY / digest
        check(runner.read(folder / "plan.json") == plan, "Manifest drift")
        results = study(folder, None, plan)
        check(
            runner.read(folder / "complete.json") == {"study": digest, "outputs": results}, "Incomplete study"
        )
        print(json.dumps(results))
    else:
        capture_data(Tokenizer.from_file(str(metal.HOME / "tokenizer.json")))
        print(json.dumps({"digest": digest, "limits": DECLARATION["limits"], "launched": False}))


if __name__ == "__main__":
    main()
