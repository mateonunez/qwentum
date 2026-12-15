"""Build optional study helpers from pinned headers. No model loads or downloads of weights."""

import argparse
import fcntl
import json
import os
import subprocess
import tempfile
from pathlib import Path

import bench_metal as metal
import bench_runner as runner
from prepare_metal import fetch
from transfer import check, sha
from ud_rows import CACHE, HERE, PROFILE


def tools_source():
    """Fork the pinned bridge in private build space, preserving v4 and its receipt."""
    raw = metal.BRIDGE.read_bytes()
    check(sha(raw) == "c96ebf73bdc5eeb61e67f692a7238172517030ee5f63725ba416de5b951c7d7c", "Unreviewed source")
    text = raw.decode()
    for old, new in [
        ("gpqa ? 31 : -1", "31"), ("if (gpqa) mp.use_extra_bufts", "mp.use_extra_bufts"),
        ("gpqa ? 128 : 256", "128"), ("qwentum-metal-v1 ", "qwentum-tools-31-v1 "),
    ]:
        check(text.count(old) == 1, "Placement drift")
        text = text.replace(old, new)
    return text


def build(headers, target, out):
    check(out.resolve() == out and not out.exists(), "Use a new private build path")
    metal.identity(PROFILE)
    lib = metal.HOME / ("llama-" + PROFILE["release"])
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        if headers is None:
            headers = folder
            base = "https://raw.githubusercontent.com/ggml-org/llama.cpp/" + PROFILE["release"]
            for name, digest in PROFILE["headers"].items():
                url = base + ("/include/" if name == "llama.h" else "/ggml/include/") + name
                fetch(url, headers / name, digest)
        for name, digest in PROFILE["headers"].items():
            file = headers / name
            check(not file.is_symlink() and metal.digest(file) == digest, "Header mismatch")
            if headers != folder:
                (folder / name).write_bytes(file.read_bytes())
        sources = {"codec": HERE / "ud_codec.cpp", "probe": HERE / "ud_probe.cpp", "tools": folder / "tools.cpp"}
        sources["tools"].write_text(tools_source())
        libs = ["-lggml-base"] if target == "codec" else ["-lllama", "-lggml", "-lggml-cpu", "-lggml-base"]
        cmd = ["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2", "-Wall", "-Wextra", "-Werror",
               "-I", folder, sources[target], "-L", lib, "-Wl,-rpath," + str(lib), *libs, "-o", out]
        subprocess.run(cmd, check=True)
        if target == "tools":
            subprocess.run([out, "--version"], check=True)
        return dict(target=target, code=metal.digest(sources[target]), binary=metal.digest(out))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", choices=("probe", "codec", "tools"))
    parser.add_argument("--headers", type=Path)
    args = parser.parse_args()
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    os.umask(0o077)
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        CACHE.mkdir(mode=0o700, exist_ok=True)
        print(json.dumps(build(args.headers, args.target, CACHE / args.target)))


if __name__ == "__main__":
    main()
