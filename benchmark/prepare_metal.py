"""Install the pinned private Apple Silicon runtime and original GGUF. Never run inference."""

import argparse
import fcntl
import json
import os
import platform
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

import bench_contract as contract
from bench_metal import BRIDGE, HOME, digest, verify_weights
from transfer import ROOT, check

PILOT = BRIDGE.with_name("bench-ud-pilot.json")
RESERVE = 12 * 1024**3


def fetch(url, dest, expected, size=None):
    """Resume only into our private partial. A wrong file never becomes a usable asset."""
    tmp = dest.with_name(dest.name + ".part")
    check(not dest.is_symlink() and not tmp.is_symlink(), "Unsafe download path")
    if dest.exists():
        check(digest(dest) == expected, f"Existing file differs: {dest.name}")
        return
    if not size or not tmp.exists() or tmp.stat().st_size != size:
        print("Fetching", dest.name, flush=True)
        subprocess.run(
            ["/usr/bin/curl", "-q", "--fail", "--location", "--proto", "=https",
             "--silent", "--show-error", "--retry", "5", "--connect-timeout", "20",
             "--speed-limit", "1024", "--speed-time", "120", "--continue-at", "-",
             "--output", tmp, url], check=True,
        )
    check(size is None or tmp.stat().st_size == size, "Incomplete download")
    check(digest(tmp) == expected, f"Checksum failed: {dest.name}")
    tmp.rename(dest)


def install_runtime(spec, build):
    tag = spec["release"]
    src = "https://raw.githubusercontent.com/ggml-org/llama.cpp/" + tag
    for name, checksum in spec["headers"].items():
        folder = "/include/" if name == "llama.h" else "/ggml/include/"
        fetch(src + folder + name, build / name, checksum)
    release = f"https://github.com/ggml-org/llama.cpp/releases/download/{tag}"
    archive = build / "llama.tar.gz"
    fetch(f"{release}/llama-{tag}-bin-macos-arm64.tar.gz", archive, spec["archive"])
    lib = HOME / ("llama-" + tag)
    check(not lib.is_symlink(), "Unsafe library directory")
    with tarfile.open(archive, "r:gz") as tar:
        members = [
            m for m in tar if Path(m.name).parent == Path(lib.name)
            and (Path(m.name).name == "LICENSE" or Path(m.name).name.startswith(("libggml", "libllama.")))
        ]
        tar.extractall(HOME, members=members, filter="data")
    exe = HOME / "decode"
    check(not exe.is_symlink(), "Unsafe bridge path")
    subprocess.run(
        ["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2", "-Wall", "-Wextra", "-Werror",
         "-I", build, BRIDGE, "-L", lib, "-Wl,-rpath,@loader_path/" + lib.name,
         "-lllama", "-lggml", "-lggml-base", "-o", exe], check=True,
    )
    subprocess.run([exe, "--version"], check=True)
    subprocess.run([exe, "--devices"], check=True)
    fetch("https://huggingface.co/Qwen/Qwen4-35B-A3B/resolve/" + spec["tokenizerRevision"]
          + "/tokenizer-compat/tokenizer.json", HOME / "tokenizer.json", spec["tokenizer"])


def space_required(spec):
    remaining = 0
    for part in spec["shards"]:
        path = HOME / part["file"]
        partial = path.with_name(path.name + ".part")
        check(not path.is_symlink() and not partial.is_symlink(), "Unsafe weight path")
        have = path if path.exists() else partial
        remaining += max(0, part["bytes"] - (have.stat().st_size if have.exists() else 0))
    return RESERVE + remaining


def install(spec):
    check(shutil.disk_usage(HOME).free >= space_required(spec), "Keep 12 GiB free after installation")
    for part in spec["shards"]:
        check(shutil.disk_usage(HOME).free >= space_required(spec), "Insufficient space to continue")
        url = f"https://huggingface.co/{spec['repo']}/resolve/{spec['revision']}/UD-IQ3_XXS/"
        fetch(url + part["file"], HOME / part["file"], part["sha256"], part["bytes"])
    receipt = verify_weights(spec)
    with tempfile.NamedTemporaryFile(mode="w", dir=HOME, delete=False) as out:
        json.dump(receipt, out, sort_keys=True)
    os.replace(out.name, HOME / "receipt.json")
    print("Both shards and the Q6_K CLOSE row verified. No inference.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime-only", action="store_true", help="Build and check the bridge without GGUF files")
    args = parser.parse_args()
    check(platform.system() == "Darwin" and subprocess.check_output(
        ["/usr/sbin/sysctl", "-n", "hw.optional.arm64"], text=True).strip() == "1", "Apple Silicon required")
    os.umask(0o077)
    spec = contract.registry(contract.load(PILOT))
    lock = ROOT / ".bench-cache/gpqa.lock"
    check(lock.is_file() and not lock.is_symlink(), "Existing local benchmark workspace required")
    with lock.open() as handle:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        HOME.mkdir(mode=0o700, parents=True, exist_ok=True)
        check(HOME.resolve() == HOME, "Unsafe install directory")
        install_lock = HOME / "install.lock"
        check(not install_lock.is_symlink(), "Unsafe installation lock")
        with install_lock.open("a") as lease:
            fcntl.flock(lease, fcntl.LOCK_EX | fcntl.LOCK_NB)
            with tempfile.TemporaryDirectory(dir=HOME) as tmp:
                install_runtime(spec, Path(tmp))
            if not args.runtime_only:
                install(spec)


if __name__ == "__main__":
    main()
