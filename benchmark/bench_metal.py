"""Private, read-only Unsloth GGUF sessions for the v4 Original pilot."""

import hashlib
import json
import os
import struct
import subprocess
from contextlib import contextmanager
from pathlib import Path
from time import monotonic

import bench_contract as contract
from transfer import check, sha, stamp
from transfer_agent import CLOSE, EOS

HOME = Path.home() / ".local/share/qwentum/ud-iq3-xxs-v1"
BRIDGE = Path(__file__).with_name("metal_decode.cpp")
VOCAB = 248320


def digest(path, heartbeat=None):
    with path.open("rb") as f:
        if heartbeat is None:
            return hashlib.file_digest(f, "sha256").hexdigest()
        result = hashlib.sha256()
        last = monotonic()
        while chunk := f.read(8 * 1024**2):
            result.update(chunk)
            if monotonic() - last >= 5:
                heartbeat()
                last = monotonic()
        return result.hexdigest()


def assets(spec):
    """Fingerprint native code and file identities without opening any weights."""
    runtime = HOME / ("llama-" + spec["release"])
    check(HOME.resolve() == HOME and runtime.resolve() == runtime, "Unsafe runtime directory")
    files = [HOME / "decode", HOME / "tokenizer.json", *sorted(runtime.glob("*.dylib"))]
    check(len(files) > 2 and os.access(files[0], os.X_OK), "Missing Metal runtime")
    native = {}
    for path in files:
        check(path.resolve().parent == path.parent and path.is_file(), "Unsafe runtime asset")
        native[path.name] = digest(path)
    check(native["tokenizer.json"] == spec["tokenizer"], "Tokenizer drift")
    shards = {}
    for part in spec["shards"]:
        path = HOME / part["file"]
        check(path.is_file() and path.resolve() == path, "Missing or unsafe GGUF")
        info = path.stat()
        check(info.st_size == part["bytes"], "Incomplete GGUF")
        shards[path.name] = [info.st_size, info.st_mtime_ns, info.st_ino]
    return dict(registry=stamp(spec), source=digest(BRIDGE), native=native, shards=shards)


def identity(spec):
    receipt = HOME / "receipt.json"
    check(not receipt.is_symlink() and receipt.is_file(), "Missing Metal receipt")
    actual = assets(spec)
    check(actual == json.loads(receipt.read_bytes()), "Metal installation drift")
    return actual


def verify_weights(spec, heartbeat=None):
    """Full verification during preparation and once per approved release, outside trial timings."""
    before = assets(spec)
    for part in spec["shards"]:
        check(digest(HOME / part["file"], heartbeat) == part["sha256"], "GGUF checksum mismatch")
    # Q6_K stores 210 bytes per 256 weights. A Compact Q8_0 row cannot be used here.
    header, offset, stride = 11006560, 16500715008, 8 * 210
    tensor = struct.pack("<Q", 13) + b"output.weight" + struct.pack("<IQQIQ", 2, 2048, VOCAB, 14, offset)
    with (HOME / spec["shards"][0]["file"]).open("rb") as f:
        check(f.read(header).count(tensor) == 1, "Q6_K output layout drift")
        f.seek(header + offset + CLOSE * stride)
        check(sha(f.read(stride)) == spec["arms"]["Original"], "Q6_K CLOSE drift")
    check(before == assets(spec), "Installation changed during verification")
    return before


def exchange(proc, ids, cap, seed, progress):
    """Read exact token IDs, including the stop token. Never infer counts from decoded text."""
    check(0 < len(ids) <= 6144 and 0 < cap <= 8192, "Context overflow")
    check(all(type(i) is int and 0 <= i < VOCAB for i in ids), "Invalid input token")
    out = []
    start = monotonic()
    print(len(ids), cap, seed, *ids, file=proc.stdin, flush=True)
    while True:
        line = proc.stdout.readline()
        if line == "DONE\n":
            break
        check(line.startswith("T ") and len(out) < cap, "Unexpected decoder response")
        token = int(line[2:])
        check(0 <= token < VOCAB and (not out or out[-1] not in EOS), "Invalid token stream")
        if not out:
            first = monotonic() - start
        out.append(token)
        if len(out) % 128 == 0:
            progress(out, monotonic() - start)
    check(out and (len(out) == cap or out[-1] in EOS), "Truncated generation")
    return out, monotonic() - start, first


@contextmanager
def engine(directory, variant, plan):
    from tokenizers import Tokenizer

    contract.validate(plan)
    check(plan["version"] == 4 and variant == "Original", "Unregistered Metal variant")
    spec = contract.registry(plan)
    identity(spec)
    tok = Tokenizer.from_file(str(HOME / "tokenizer.json"))
    for text, token in (("<think>", 248068), ("</think>", CLOSE), ("<|im_end|>", 248046)):
        check(tok.token_to_id(text) == token, "Control token drift")
    command = [HOME / "decode", HOME / spec["shards"][0]["file"]]
    if plan["lanes"][0]["suite"].startswith("gpqa-") and plan["revision"] == 2:
        command.append("--gpqa-31")
    env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
    with (directory / "engine.log").open("w") as log:
        proc = subprocess.Popen(
            command, cwd=directory, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log, text=True
        )
        turn = 0

        def generate(ids, left, progress):
            nonlocal turn
            check(len(ids) <= plan["context"] and left <= plan["turnCap"], "Plan overflow")
            result = exchange(proc, ids, left, spec["seed"] + turn, progress)
            turn += 1
            return result

        try:
            check(proc.stdout.readline() == "READY\n", "Metal unavailable")
            yield tok, generate
        finally:
            try:
                proc.stdin.close()
                proc.wait(timeout=6)
            except (BrokenPipeError, subprocess.TimeoutExpired):
                proc.kill()
                proc.wait()
            proc.stdout.close()
        check(proc.returncode == 0, "Decoder failed")
