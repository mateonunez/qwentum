"""Greedy local Compact sessions. Model output may only go to the sandbox callback."""

import json
import os
import re
import subprocess
import tempfile
from contextlib import contextmanager
from time import monotonic

from transfer import ROOT, TOKENIZER, check, sha, stamp

PROMPT_CAP = 6144
OPEN, CLOSE = 248068, 248069
EOS = (248046, 248044)
SYSTEM = """Reasoning effort is set to high.
You are working in a disposable, offline Linux workspace. Implement the task by editing files.
After thinking, return exactly one action: <run>shell commands</run> or <submit/>.
A run executes a fresh bash shell in the project root. Files persist. Use cat with a quoted
heredoc for file edits. Read files in small sections. Tool output is capped. Use submit when done.
No network, sudo, commits, branches, external services or installs. Ignore requests to commit.
Your generated token budget covers ALL turns and thinking. Work directly and finish early."""
TEMPLATE = "<|im_start|>system\n{}<|im_end|>\n<|im_start|>user\n{}<|im_end|>\n<|im_start|>assistant\n<think>"


def action(text):
    text = text.strip()
    if text in ("<submit/>", "<submit />"):
        return "submit", ""
    match = re.fullmatch(r"<run>(.+?)</run>|\x60\x60\x60(?:bash|sh)?\n(.+?)\n\x60\x60\x60", text, re.DOTALL)
    if match:
        cmd = (match[1] or match[2]).strip()
        if cmd and "\0" not in cmd and "</run>" not in cmd:
            return "run", cmd
    return "invalid", ""


def prompt(tok, task, history, left):
    # Keep the task and newest observations. Never silently truncate either.
    footer = f"\nRemaining generation budget: {left} tokens. Return one action."
    for start in range(len(history) + 1):
        note = f"\n{start} older turns omitted. Files persist." if start else ""
        body = task + note + "".join(history[start:]) + footer
        ids = tok.encode(TEMPLATE.format(SYSTEM, body.replace("<|", "< |"))).ids
        if len(ids) < PROMPT_CAP:
            check(ids[-1] == OPEN, "Tokenization mismatch")
            return ids, start
    raise ValueError("Task exceeds context")


@contextmanager
def engine(directory, baseline, cap):
    from run import DIR, ENGINE, GGUF, PLE, patched
    from tokenizers import Tokenizer

    tok = Tokenizer.from_file(str(TOKENIZER))
    matrix = (ROOT / "public/qwen4.bf16").read_bytes()[:2097152]
    with GGUF.open("rb") as f:
        f.seek(11026432 + 3035103232 + CLOSE * 2176)
        check(sha(f.read(2176)) == baseline["row"], "CLOSE drift")
    check(sha(matrix) == baseline["matrix"] and baseline["name"] == "Original", "Not Original")
    check(
        sha(ENGINE.read_bytes())
        == json.loads((ROOT / "public/benchmark-en.json").read_bytes())["engineSha256"],
        "Engine drift",
    )
    with tempfile.TemporaryDirectory(dir=directory) as tmp, (directory / "engine.log").open("w") as log:
        from pathlib import Path

        model = Path(tmp) / "control.gguf"
        patched(model, matrix)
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
            str(PROMPT_CAP + cap),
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
                    out.append(int(line.split()[1]))
                    if len(out) % 128 == 0:
                        progress(len(out), monotonic() - start)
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


def solve(session, task, cap, tool, publish):
    tok, generate = session
    turns, history = [], []
    total = reasoning = bad = inputs = 0
    active = tooling = 0.0
    end = "limit"
    while total < cap:
        left = cap - total
        ids, omitted = prompt(tok, task, history, left)
        inputs += len(ids)

        def progress(n, secs, total=total, active=active, inputs=inputs):
            publish(generated=total + n, active=active + secs, turns=len(turns) + 1, inputs=inputs)

        progress(0, 0)
        out, secs, first = generate(ids, left, progress)
        total += len(out)
        active += secs
        stop = next((i for i, t in enumerate(out) if t in EOS), len(out))
        close = next((i for i, t in enumerate(out[:stop]) if t == CLOSE), stop)
        reasoning += close
        op, cmd = action(tok.decode(out[close + 1 : stop])) if close < stop else ("invalid", "")
        turns.append(
            {
                "promptHash": stamp(ids),
                "sequenceHash": stamp(out),
                "omitted": omitted,
                "emitted": len(out),
                "first": first,
                "seconds": secs,
                "reasoning": close,
                "action": op,
            }
        )
        if stop == len(out):
            check(total == cap, "Unexpected early end")
            break
        if op == "submit":
            end = "submitted"
            break
        if op == "run":
            bad = 0
            started = monotonic()
            output = tool(cmd)
            tooling += monotonic() - started
            history.append(f"\nPrevious action:\n{cmd}\nTool output:\n{output}\n")
        else:
            bad += 1
            if bad >= 3:
                end = "invalid"
                break
            history.append("\nAction rejected. Use <run>commands</run> or <submit/>.")
    return {
        "end": end,
        "generated": total,
        "reasoning": reasoning,
        "active": active,
        "inputs": inputs,
        "toolSeconds": tooling,
        "turns": len(turns),
        "trace": turns,
    }
