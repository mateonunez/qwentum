"""Day Zero GPQA bridges. This entry point compiles and checks samplers without opening a model."""
import argparse
import os
import re
import secrets
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import ud_round as u
from transfer import check, sha, stamp
from transfer_night import read
from ud_round import bench_baseline, future, metal, model, process, runner, source

BUILD = u.CACHE / "metal37-v1"
STANDARD = "27281d808ad9603fb39e6ad3b6fd06ec22d1ff01becd8adb7dba6b4a3ba29984"


def sources():
    """Specialize only the placement. Keep the 31-layer binaries and receipts immutable."""
    base = {"standard": future.CPP.read_bytes(), "short": u.route.CPP.read_bytes(),
            "long": u.extended.bridge_source()}
    old = b"mp.n_gpu_layers = 31;"
    check(sha(base["standard"]) == STANDARD and sha(base["short"]) == u.extended.CPP_PIN
          and all(src.count(old) == 1 for src in base.values()), "Unreviewed GPQA source")
    return {name: src.replace(old, b"mp.n_gpu_layers = 37;") for name, src in base.items()}


def build(headers):
    metal.identity(u.PROFILE)
    lib = metal.HOME / ("llama-" + u.PROFILE["release"])
    check(BUILD.resolve() == BUILD, "Unsafe build directory")
    BUILD.mkdir(mode=0o700, parents=True, exist_ok=True)
    records = {}
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)
        for name, expected in u.PROFILE["headers"].items():
            data = (headers / name).read_bytes()
            check(sha(data) == expected, "Unexpected header")
            (path / name).write_bytes(data)
        for name, code in sources().items():
            exe = path / name
            subprocess.run(["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2",
                            "-Wall", "-Wextra", "-Werror", "-I", path, "-x", "c++", "-", "-L", lib,
                            "-Wl,-rpath," + str(lib), "-lllama", "-lggml", "-lggml-cpu", "-lggml-base",
                            "-o", exe], input=code, check=True, timeout=60)
            target = BUILD / name
            check(target.resolve() == target, "Unsafe bridge")
            if not target.exists():
                with target.open("xb") as out:
                    out.write(exe.read_bytes())
                target.chmod(0o500)
            check(metal.digest(target) == metal.digest(exe), "Existing build differs")
            records[name] = dict(source=sha(code), binary=metal.digest(exe))
    for stage, cap in [("short", 1024), ("long", 4096)]:
        result = subprocess.run([BUILD / stage, "--smoke"], capture_output=True, check=True, timeout=20)
        check(result.stdout.strip() == f"{cap} clone checks".encode(), "Synthetic sampler check failed")
    runner.bind(BUILD / "identity.json", records)


def release(plan):
    check(plan["version"] == 12 and plan["cycle"] == "metal37-v1" and
          plan["execution"] == dict(u.SHORT["execution"], gpuLayers=37), "Invalid placement")
    binaries = {}
    for name, code in sources().items():
        exe = BUILD / name
        check(exe.resolve() == exe and os.access(exe, os.X_OK), "Build the Day Zero bridges first")
        binaries[name] = dict(source=sha(code), binary=metal.digest(exe))
    check(read(BUILD / "identity.json") == binaries, "Day Zero binary drift")
    files = (*u.c.SOURCES, "ud_round.py", "ud_group.py", "ud_metal37.py", "ud_divergence.py",
             "ud_divergence_long.py", "ud_future.py", "ud_future_screen.py")
    return stamp(dict(plan=plan["digest"], runtime=runner.identity(u.c.first.PARENT), binaries=binaries,
                      sources={name: metal.digest(u.HERE / name) for name in files}))


def parity(streams, observation):
    """Audit the whole rotated question only after all paths have been independently sampled."""
    if "P119" in streams:
        anchor = u.route.parity_anchor(streams["Original"], streams["H16.3"])
        u.route.check_match(streams["P119"], observation, anchor)
    for arm, tokens in streams.items():
        if arm in future.PLAN["variants"] and source(arm) != arm:
            parent = streams[source(arm)]
            future.match(arm, tokens, (stamp(future.prefix(parent)), stamp(parent)))


def audit(folder, plan, protocol, tok, bank, job, peers):
    path = folder / str(job["index"])
    row, trace, _, loop = u.c.first.validated_trace(path, plan, job, protocol, bank[job["id"]], tok)
    log = (path / "engine.log").read_text()
    check("offloaded 37/42 layers to GPU" in log and all(
        re.search(r"llama_context: " + key + r"\s+= " + str(val) + r"\b", log)
        for key, val in (("n_ctx", plan["context"]), ("n_batch", plan["execution"]["batch"]),
                         ("n_ubatch", plan["execution"]["microBatch"]))), "Metal placement or context drift")
    streams = peers.setdefault(job["id"], {})
    streams[job["variant"]] = trace["turns"][0]["tokenIds"]
    if job["variant"] == "P119":
        peers["observation"] = read(path / "result.json")["observation"]
    if (job["index"] + 1) % len(plan["variants"]) == 0:
        check(set(streams) == set(plan["variants"]), "Incomplete question")
        parity(streams, peers.get("observation"))
        peers.clear()
    return row, bool(loop or row["repeatTokens"] >= plan["execution"]["repeatHold"])


def prepare(plan, parent):
    check(u.SHORT["digest"] == u.PIN == stamp({k: v for k, v in u.SHORT.items() if k != "digest"}),
          "Day Zero registry drift")
    future.schedule(future.PLAN)
    u.extended.schedule()
    protocol = release(plan)
    weights = u.weights()
    check(all(sha(weights[source(a)]) == digest for a, digest in plan["closeRows"].items()), "Row drift")
    tok, bank = u.c.inputs()
    for job in u.c.jobs(plan):
        question = bank[job["id"]]
        check(question["cap"] == job["cap"] and len(question["ids"]) + job["cap"] <= plan["context"],
              "GPQA prompt or budget drift")
    if plan["stage"] == "long":
        check(parent and parent["stage"] == "short" and parent["version"] == 12 and
              plan["requiresShort"] == dict(revision=parent["revision"], digest=parent["digest"]),
              "Long requires its own Day Zero Short")
        folder = u.c.ROOT / parent["digest"]
        check(folder.resolve() == folder, "Unsafe Short directory")
        if not (folder / "live.json").exists() or read(folder / "live.json")["state"] != "complete":
            return plan, None, weights, {}
        jobs, expected, peers = u.c.jobs(parent), release(parent), {}
        live = u.extended.closed(folder, parent, expected, jobs)
        for job, row in zip(jobs, live["rows"], strict=True):
            check(audit(folder, parent, expected, tok, bank, job, peers) == (row, False), "Short receipt mismatch")
    return plan, protocol, weights, {}


def command(plan, arm, gguf):
    if arm == "P119":
        return [BUILD / plan["stage"], future.ORIGINAL, gguf]
    return [BUILD / "standard", gguf, future.ORIGINAL, future.PLAN["afterClose"].get(arm, "keep")]


class Round(u.Round):
    def verify(self, job):
        return audit(self.folder, self.plan, self.protocol, self.tok, self.bank, job, self.anchors)

    # v10 binds its trial to the original bridge and archived anchors. Preserve that sealed source.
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

        def watch(gguf):
            nonlocal current
            with process(path, command(self.plan, arm, gguf), lock) as proc:
                with ThreadPoolExecutor(max_workers=1) as pool:
                    work = pool.submit(generate, proc)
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
            metrics = watch(gguf)
        if isinstance(metrics, str):
            return metrics
        wall = time.monotonic() - start
        check(self.protocol == release(self.plan), "Runtime drift")
        result = dict(job=job, tag=tag, protocol=self.protocol, wall=wall, **metrics)
        result["seal"] = stamp(result)
        runner.validate_result(result, job, self.protocol)
        runner.save(path / "result.json", result)
        _, loop = self.verify(job)
        check(self.reload(job), "Uncommitted result")
        self.publish("running")
        return "review" if loop else None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--headers", type=Path, required=True)
    os.umask(0o077)
    build(parser.parse_args().headers)
    print("Metal 37 bridges ready. Synthetic sampler clone checks passed. No model loaded.")
