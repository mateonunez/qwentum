"""Private, bounded-context High sessions for registered static CLOSE rows."""

import json
import os
import re
import struct
import subprocess
import tempfile
from contextlib import contextmanager
from pathlib import Path
from time import monotonic

import bench_contract as contract
from transfer import ROOT, TOKENIZER, check, sha, stamp
from transfer_agent import CLOSE, EOS, OPEN, SYSTEM, TEMPLATE, action

CACHE = ROOT / ".bench-cache"
LEGACY_ROWS = ("Original", "H37", "H16.3")
SHORT_ROWS = ("H16.1", "H16.2", "H25.3-E", "H25.3-L", "H29", "H31", "H31.1")
ROW_SIZE = 2176
HEADER = 11026432
OUTPUT = 3035103232
TURN_LIMIT = 256
PREFILL_RATIO = 16


def row_file(arm, frozen):
    """Resolve cache locations from vetted IDs and digests, never user-supplied paths."""
    check(type(arm) is str and arm in frozen["arms"], "Unapproved arm")
    key = frozen["arms"][arm]
    check(type(key) is str and re.fullmatch(r"[a-f0-9]{64}", key), "Invalid CLOSE identity")
    if arm in LEGACY_ROWS:
        path = CACHE / "transfer-nights-v1/rows" / f"{arm}.q8"
    elif arm in SHORT_ROWS:
        path = CACHE / f"short-close-{key}.q8"
    else:
        path = CACHE / "bench-registry-v1/rows" / f"{key}.q8"
    check(path.resolve() == path and path.is_file() and path.stat().st_size == ROW_SIZE, "Invalid CLOSE row")
    return path


def row_bytes(arm, frozen):
    data = row_file(arm, frozen).read_bytes()
    check(len(data) == ROW_SIZE and sha(data) == frozen["arms"][arm], "CLOSE row drift")
    return data


def apply_row(model, original, row, frozen):
    """Modify only a private APFS clone. Match both tensor layout and source bytes."""
    check(__debug__ and not model.samefile(original) and not model.is_symlink(), "Unsafe model clone")
    check(len(row) == ROW_SIZE and sha(row) in frozen["arms"].values(), "Unapproved CLOSE")
    name = b"output.weight"
    spec = struct.pack("<Q", len(name)) + name + struct.pack("<IQQIQ", 2, 2048, 248320, 8, OUTPUT)
    offset = HEADER + OUTPUT + CLOSE * ROW_SIZE
    with model.open("r+b") as handle:
        check(handle.read(HEADER).count(spec) == 1, "Output tensor layout drift")
        check(handle.seek(0, 2) >= HEADER + OUTPUT + 248320 * ROW_SIZE, "Incomplete model")
        handle.seek(offset)
        check(sha(handle.read(ROW_SIZE)) == frozen["arms"]["Original"], "Original CLOSE drift")
        handle.seek(offset)
        handle.write(row)
        handle.seek(offset)
        check(handle.read(ROW_SIZE) == row, "CLOSE readback mismatch")


@contextmanager
def engine(directory, variant, plan):
    from run import DIR, ENGINE, GGUF, PLE, patched
    from tokenizers import Tokenizer

    check(__debug__, "Model preparation requires assertions")
    frozen = contract.registry(plan)
    check(variant in plan["variants"], "Variant outside approved plan")
    row = row_bytes(variant, frozen)
    tok = Tokenizer.from_file(str(TOKENIZER))
    with (ROOT / "public/qwen4.bf16").open("rb") as source:
        matrix = source.read(2097152)
    check(sha(matrix) == frozen["matrix"], "Shared matrix drift")
    check(
        sha(ENGINE.read_bytes())
        == json.loads((ROOT / "public/benchmark-en.json").read_bytes())["engineSha256"],
        "Engine drift",
    )
    # The outer cap is shared by many fresh passes. It is never a KV allocation.
    window = plan["context"] + plan["turnCap"]
    with tempfile.TemporaryDirectory(dir=directory) as tmp, (directory / "engine.log").open("w") as log:
        model = Path(tmp) / "control.gguf"
        patched(model, matrix)
        apply_row(model, GGUF, row, frozen)
        cmd = [
            ENGINE,
            "--serve",
            "--pack",
            model.parent / "pack",
            "--native",
            model,
            "--native-dense-gguf",
            model,
            "--ple-gguf",
            PLE,
            "--expert-profile",
            DIR / "profile.bin",
            "--expert-cache",
            "64",
            "--mmap-experts",
            "--prefill",
            "auto",
            "--max-context",
            str(window),
            "--greedy",
            "--prompt-cache",
            "0",
        ]
        env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR") if k in os.environ}
        env.update(
            STRATA_METAL_STREAM="0",
            STRATA_HC_Q8="0",
            STRATA_PREFILL_CPU_SHARE="0",
            STRATA_METAL_KEEPALIVE_MS="0",
        )
        proc = subprocess.Popen(
            cmd, cwd=tmp, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log, text=True
        )

        def read():
            line = proc.stdout.readline()
            if not line or line.startswith("ERR"):
                raise RuntimeError("Engine unavailable")
            if line.startswith("REUSED "):
                check(line.strip() == "REUSED 0", "Unexpected cache reuse")
            return line

        def generate(ids, left, progress):
            check(len(ids) <= plan["context"] and 0 < left <= plan["turnCap"], "Context overflow")
            out = []
            start = monotonic()
            print(f"GEN {left} " + ",".join(map(str, ids)), file=proc.stdin, flush=True)
            while True:
                line = read()
                if line.startswith("DONE"):
                    break
                if line.startswith("T "):
                    if not out:
                        first = monotonic() - start
                    check(len(out) < left, "Over-budget reply")
                    out.append(int(line.split()[1]))
                    if len(out) % 128 == 0:
                        progress(out, monotonic() - start)
            check(0 < len(out) <= left, "Bad generation length")
            return out, monotonic() - start, first

        try:
            while not read().startswith("READY"):
                pass
            yield tok, generate
        finally:
            proc.stdin.close()
            try:
                proc.wait(timeout=6)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
            proc.stdout.close()


def prompt(tok, task, history, left, plan):
    """Never clip the task. Retain the newest tool feedback even after a huge edit."""
    turn_cap = min(plan["turnCap"], left)
    footer = f"\nRemaining budget: {left} generated tokens. This turn: at most {turn_cap}. Return one action."

    def encode(note, text):
        body = (task + note + text + footer).replace("<|", "< |")
        ids = tok.encode(TEMPLATE.format(SYSTEM, body)).ids
        check(ids[-1] == OPEN, "Tokenization mismatch")
        return ids

    def missing(n):
        return f"\n{n} older turns omitted. Files persist." if n else ""

    room = plan["context"]
    ids = encode(missing(len(history)), "")
    check(len(ids) <= room, "Task exceeds context")
    # Walk back from newest to oldest, avoiding repeated encoding of long histories.
    for i in reversed(range(len(history))):
        candidate = encode(missing(i), "".join(history[i:]))
        if len(candidate) <= room:
            ids = candidate
            continue
        if i < len(history) - 1:
            return ids, i + 1, False
        # The newest turn alone overflows. Keep the end of the observation and exit code.
        text = history[-1]
        note = missing(i) + "\nLatest turn clipped. Tail follows:\n"
        while text:
            candidate = encode(note, text)
            if len(candidate) <= room:
                return candidate, i, True
            text = text[len(text) // 2 + 1 :]
        raise ValueError("No space for tool feedback")
    return ids, 0, False


def record(tok, output, capture, op):
    stop = next((i for i, t in enumerate(output) if t in EOS), len(output))
    close = next((i for i, t in enumerate(output[:stop]) if t == CLOSE), stop)
    entry = {"emitted": len(output), "reasoning": close, "action": op}
    if capture:
        entry["text"] = tok.decode(output[:close])
    return entry, close, stop


def solve(session, task, cap, tool, publish, capture_trace, plan):
    tok, generate = session
    turns, history = [], []
    total = reasoning = bad = inputs = 0
    active = tooling = 0.0
    end = "limit"

    def metrics(entries, emitted=0, thought=0, seconds=0.0):
        return {
            "generated": total + emitted,
            "reasoning": reasoning + thought,
            "active": active + seconds,
            "inputs": inputs,
            "turns": len(entries),
            "toolSeconds": tooling,
        }

    while total < cap:
        if len(turns) >= TURN_LIMIT:
            end = "turns"
            break
        left = cap - total
        allowance = min(left, plan["turnCap"])
        ids, omitted, clipped = prompt(tok, task, history, left, plan)
        if inputs + len(ids) > cap * PREFILL_RATIO:
            end = "prefill"
            break
        inputs += len(ids)

        def progress(output, secs):
            entry, close, _ = record(tok, output, plan["capture"], "generating")
            entries = [*turns, entry]
            capture_trace(entries)
            publish("generating", **metrics(entries, len(output), close, secs))

        progress([], 0)
        out, secs, first = generate(ids, allowance, progress)
        check(0 < len(out) <= allowance, "Generation exceeded turn cap")
        entry, close, stop = record(tok, out, plan["capture"], "limit")
        if stop == len(out):
            check(len(out) == allowance, "Unexpected early end")
            op, cmd = "limit", ""
        else:
            op, cmd = action(tok.decode(out[close + 1 : stop])) if close < stop else ("invalid", "")
        total += len(out)
        active += secs
        reasoning += close
        entry.update(
            promptHash=stamp(ids),
            sequenceHash=stamp(out),
            omitted=omitted,
            clipped=clipped,
            first=first,
            seconds=secs,
            action=op,
        )
        turns.append(entry)
        capture_trace(turns.copy())
        publish("tool" if op == "run" else "generated", **metrics(turns))
        if op == "submit":
            end = "submitted"
            break
        if op == "run":
            bad = 0
            started = monotonic()
            output = tool(cmd)
            tooling += monotonic() - started
            history.append(f"\nPrevious action:\n{cmd}\nTool output:\n{output}\n")
        elif op == "limit":
            # Never execute a partial action or classify a context cutoff as a malformed answer.
            bad = 0
            # Keep a bounded scratchpad to avoid starting the same long thought from zero.
            tail = tok.decode(out[max(0, close - 512) : close])
            history.append(
                f"\nUnfinished thought (tail):\n{tail}\nTurn reached {allowance} tokens. "
                "No command executed. Think briefly and finish an action."
            )
        else:
            bad += 1
            if bad >= 3:
                end = "invalid"
                break
            history.append("\nAction rejected. Use <run>commands</run> or <submit/>.")
    return dict(end=end, **metrics(turns))
