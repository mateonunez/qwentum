"""Prepare the 128 Ki-token task profile without launching a model, VM or verifier.

This is a distinct transport for a future operator release. The v6/v8 transport
and its historical receipts retain their 6,144 input and 16,384 context limits.
"""

import argparse
import json
import os
import subprocess
import tempfile
from pathlib import Path
from time import monotonic

import bench_metal as metal
import bench_runner as runner
import ud_campaign as campaign
from prepare_ud_study import tools_source
from transfer import check, sha, stamp
from transfer_night import read
from ud_rows import CACHE, HERE, PROFILE

PLAN = read(HERE / "ud-official-128-v1.json")
PIN = "fac1cccc6b167dfd67632afacad4875718dd44c03823df44a51c4c07e9e53425"
VERSION = "qwentum-tools-31-128k-v1"


def prepare(plan):
    campaign.validate()
    source = read(HERE / "bench-ud-round-v1.json")
    check(plan["digest"] == PIN == stamp({k: v for k, v in plan.items() if k != "digest"}), "Task plan drift")
    check(plan["source"] == source["digest"] == stamp({k: v for k, v in source.items() if k != "digest"})
          and plan["policy"] == campaign.transfer.PIN and plan["registry"] == stamp(PROFILE), "Source drift")
    check(not plan["autoStart"] and plan["reference"] == "Original"
          and plan["inputLimit"] + plan["turnCap"] == plan["modelContext"] == 131072, "Invalid profile")
    check(plan["lanes"] == [dict(lane, caps=[131072]) for lane in campaign.transfer.PLAN["pilotLanes"]],
          "Unexpected task or budget")
    # bench_agent.prompt uses context for the input envelope, not the combined Metal window.
    agent = dict(context=plan["inputLimit"], turnCap=plan["turnCap"], capture=True,
                 lanes=plan["lanes"], variants=[plan["reference"]])
    return agent, campaign.jobs(agent)


def source():
    code = tools_source()
    for before, after in [
        ("qwentum-tools-31-v1 ", VERSION + " "),
        ("gpqa ? 6144 : 16384", "131072"),
        ("const char *file, bool gpqa", "const char *file"),
        ('    const bool gpqa = argc == 3 && std::string(argv[2]) == "--gpqa-31";\n', ""),
        ("argc != 2 && !gpqa", "argc != 2"),
        ("serve(argv[1], gpqa)", "serve(argv[1])"),
        ("n <= 6144 && cap > 0 && cap <= 8192", "n <= 122880 && cap > 0 && cap <= 8192 && n + cap <= 131072"),
    ]:
        check(code.count(before) == 1, "Unreviewed tool bridge")
        code = code.replace(before, after)
    return code


def exchange(proc, ids, cap, seed, progress):
    """Match the pinned Metal wire protocol on a pre-authorized process only."""
    check(0 < len(ids) <= PLAN["inputLimit"] and type(cap) is int and 0 < cap <= PLAN["turnCap"]
          and len(ids) + cap <= PLAN["modelContext"], "Context overflow")
    check(type(seed) is int and 0 <= seed < 2**32 and all(type(i) is int and 0 <= i < metal.VOCAB for i in ids),
          "Invalid input")
    start = monotonic()
    print(len(ids), cap, seed, *ids, file=proc.stdin, flush=True)
    tokens = []
    first = None
    while True:
        line = proc.stdout.readline()
        if line == "DONE\n":
            break
        check(line.startswith("T ") and len(tokens) < cap, "Unexpected decoder response")
        token = int(line[2:])
        check(0 <= token < metal.VOCAB and (not tokens or tokens[-1] not in metal.EOS), "Invalid token stream")
        if not tokens:
            first = monotonic() - start
        tokens.append(token)
        if len(tokens) % 128 == 0:
            progress(tokens, monotonic() - start)
    check(tokens and (len(tokens) == cap or tokens[-1] in metal.EOS), "Truncated generation")
    return tokens, monotonic() - start, first


def build(headers):
    """Use only the existing installation and a separate, content-addressed directory."""
    prepare(PLAN)
    receipt = metal.identity(PROFILE)
    lib = metal.HOME / ("llama-" + PROFILE["release"])
    code = source().encode()
    inputs = dict(plan=PIN, source=sha(code), runtime=stamp(receipt), adapter=metal.digest(Path(__file__)))
    folder = CACHE / "context128" / stamp(inputs)
    check(folder.resolve() == folder, "Unsafe build directory")
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = folder / "bridge"
    with tempfile.TemporaryDirectory() as name:
        tmp = Path(name)
        for header, expected in PROFILE["headers"].items():
            data = (headers / header).read_bytes()
            check(sha(data) == expected, "Header mismatch")
            (tmp / header).write_bytes(data)
        cpp = tmp / "tools.cpp"
        cpp.write_bytes(code)
        exe = tmp / "bridge"
        subprocess.run(["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2",
                        "-Wall", "-Wextra", "-Werror", "-I", tmp, cpp, "-L", lib,
                        "-Wl,-rpath," + str(lib), "-lllama", "-lggml", "-lggml-cpu", "-lggml-base",
                        "-o", exe], check=True)
        version = subprocess.run([exe, "--version"], check=True, text=True, capture_output=True).stdout.strip()
        check(version.startswith(VERSION + " "), "Wrong bridge")
        if not target.exists():
            with target.open("xb") as out:
                out.write(exe.read_bytes())
            target.chmod(0o500)
        check(target.resolve() == target and metal.digest(target) == metal.digest(exe), "Binary drift")
    identity = dict(inputs, binary=metal.digest(target), version=version)
    runner.bind(folder / "identity.json", identity)
    return identity


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--headers", type=Path, help="Build and check the version using existing pinned headers")
    args = parser.parse_args()
    os.umask(0o077)
    agent, jobs = prepare(PLAN)
    print(json.dumps(dict(plan=PIN, jobs=jobs, inputLimit=agent["context"], context=PLAN["modelContext"],
                          version=build(args.headers) if args.headers else None, launched=False,
                          required=PLAN["requires"], memoryChecked=False, isolationChecked=False)))


if __name__ == "__main__":
    main()
