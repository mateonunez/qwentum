"""Run from the repository root on the local Apple Silicon machine."""

import argparse
from itertools import chain
from time import perf_counter
import hashlib
import json
from pathlib import Path
import random
import subprocess
import numpy as np
from tokenizers import Tokenizer
import os
import struct
import tempfile
import re

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".bench-cache"
BASE = Path.home() / ".local/share/strata/Strata-data/models/qwen4-35b-a3b"
MODEL = BASE / "Qwen4-35B-A3B-Compact.strata"
PLE = BASE / "Qwen4-35B-A3B-PLE-Q4.gguf"
TOKENIZER = BASE / "metal/compact/hf/tokenizer-compat/tokenizer.json"
LETTERS = "ABCD"
TEMPLATE = (
    "<|im_start|>system\nReasoning effort is set to off.<|im_end|>\n"
    "<|im_start|>user\n{}<|im_end|>\n<|im_start|>assistant\n<think></think>"
)


def cases(bank, instruction):
    rng = random.Random(347)
    items = []
    for line in bank.read_text().splitlines():
        category, question, *options = line.split("|")
        assert len(set(options)) == len(options) == 4
        if len(items) % 12 == 0:
            positions = list(range(4)) * 3
            rng.shuffle(positions)
        answer = positions.pop()
        correct = options.pop(0)
        rng.shuffle(options)
        options.insert(answer, correct)
        prompt = question + "\n" + "\n".join(f"{a}) {v}" for a, v in zip(LETTERS, options))
        items.append(
            dict(
                category=category,
                prompt=prompt + "\n" + instruction,
                expected=LETTERS[answer],
            )
        )
    return items


ENGINE = (
    Path.home() / ".local/share/strata/components/shapes/q4_lite/engine/0.1.77-macos-arm64-metal/strata"
)
DIR = BASE / "metal/compact"
GGUF = DIR / "Compact.gguf"


def patched(path, matrix):
    # APFS copy-on-write. Redirect only this tensor to an appended, aligned BF16 payload.
    subprocess.run(["cp", "-c", GGUF, path], check=True)
    assert not path.samefile(GGUF)
    with path.open("r+b") as f:
        header = f.read(11026432)
        name = b"blk.39.ffn_down_shexp.weight"
        needle = struct.pack("<Q", len(name)) + name + struct.pack("<IQQIQ", 2, 512, 2048, 8, 1981808640)
        assert header.count(needle) == 1 and len(matrix) == 2097152
        offset = f.seek(0, 2)
        assert offset % 16384 == 0
        f.write(matrix)
        f.seek(header.index(needle) + len(needle) - 12)
        f.write(struct.pack("<IQ", 30, offset - len(header)))

    pack = path.parent / "pack"
    subprocess.run(["cp", "-cR", DIR / "pack", pack], check=True)
    index = pack / "index.txt"
    assert not (pack / "dense.bin").samefile(DIR / "pack/dense.bin") and not index.samefile(
        DIR / "pack/index.txt"
    )
    with (pack / "dense.bin").open("ab") as dense:
        start = dense.tell()
        dense.write(matrix)
    text = index.read_text()
    old = "blk.39.ffn_down_shexp.weight 0 0 0 0 798606848 0 512 2048 8 0 32"
    new = f"blk.39.ffn_down_shexp.weight 0 4 {start} 2097152 1826771456 2097152 512 2048 0 0 1"
    assert old in text
    index.write_text(text.replace(old, new).replace("pool 1826771456", "pool 1828868608"))


def execute(
    path,
    prompts,
    tag,
    warmup,
    *,
    context=512,
    limit=8,
    on_sample=None,
    on_generation=None,
    on_progress=None,
    replay_from=None,
    replay_start=None,
    pacer=None,
    router_probe=None,
):
    cmd = [
        ENGINE,
        "--serve",
        "--pack",
        path.parent / "pack",
        "--native",
        path,
        "--native-dense-gguf",
        path,
        "--ple-gguf",
        PLE,
        "--expert-profile",
        DIR / "profile.bin",
        "--expert-cache",
        str(pacer.expert_cache) if pacer else "64",
        "--mmap-experts",
        "--prefill",
        "auto",
        "--max-context",
        str(context),
        "--greedy",
        "--prompt-cache",
        "0" if replay_from is None else (str(pacer.checkpoints) if pacer else "1"),
    ]
    if replay_from is not None:
        # A diagnostic replay requests one next-token distribution per growing prefix.
        assert warmup is None and limit == 1 and on_sample is not None
        cmd.extend(["--turn-token", str(replay_from)])
    dump = path.parent / "logits"
    env = {k: os.environ[k] for k in ("HOME", "TMPDIR", "PATH") if k in os.environ}
    env.update(
        STRATA_METAL_STREAM="0",
        STRATA_HC_Q8="0",
        STRATA_PREFILL_CPU_SHARE="0",
        STRATA_METAL_KEEPALIVE_MS="0",
        STRATA_DUMP_FIRST_LOGITS=str(dump),
    )
    if router_probe is not None:
        # Development capability check only. Never enable on a scored panel.
        if tag != "dev-router-38" or limit != 1 or warmup is not None:
            raise ValueError("Router dump requires the isolated one-token development check")
        env.update(STRATA_DUMP_MOE_INPUT=str(path.parent / "moe"), STRATA_DUMP_MOE_LAYER="38")
        if router_probe:
            cmd.extend(["--dump-routing", str(path.parent / "routes")])
    output = []
    answers = []
    samples = []
    launch = perf_counter()
    with (
        (CACHE / (tag + ".log")).open("w") as log,
        subprocess.Popen(
            cmd, env=env, cwd=CACHE, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log, text=True
        ) as proc,
    ):
        try:

            def read():
                line = proc.stdout.readline()
                if not line or line.startswith("ERR"):
                    raise RuntimeError(f"{line} Check {tag}.log")
                if line.startswith("REUSED "):
                    new_trace = replay_start is not None and replay_start()
                    if replay_from is not None and new_trace:
                        # Replayed prompts can share a system prefix. The caller verifies the
                        # entire first distribution against an uncached reference.
                        assert 0 <= int(line.split()[1]) < len(ids)
                    else:
                        expected = len(ids) - 1 if replay_from is not None and output else 0
                        assert line.strip() == f"REUSED {expected}"
                if line.startswith("READY") or (line.startswith("DONE ") and replay_from is None):
                    print(tag, len(output), line.strip(), flush=True)
                return line

            while not read().startswith("READY"):
                pass
            ready_ms = (perf_counter() - launch) * 1000
            for ids in chain([warmup] if warmup else [], prompts):
                dest = Path(f"{dump}.{len(output)}")
                budget = limit if isinstance(limit, int) else limit[len(output)]
                assert len(ids) + budget <= context
                request = f"GEN {budget} " + ",".join(map(str, ids))
                if pacer:
                    pacer.before()
                start = perf_counter()
                print(request, file=proc.stdin, flush=True)
                answer = []
                while True:
                    line = read()
                    if line.startswith("T "):
                        if not answer:
                            first_ms = (perf_counter() - start) * 1000
                        answer.append(int(line.split()[1]))
                        if on_progress and len(answer) % 256 == 0:
                            on_progress(len(output) - int(bool(warmup)), len(answer))
                    if line.startswith("DONE"):
                        elapsed_ms = (perf_counter() - start) * 1000
                        break
                samples.append(
                    dict(firstMs=first_ms, totalMs=elapsed_ms, emitted=len(answer), inputTokens=len(ids))
                )
                values = np.fromfile(dest, "<f4")
                assert (
                    len(values) == 248320 and np.isfinite(values).all() and answer[0] == values.argmax()
                )
                if on_sample and len(output) >= int(bool(warmup)):
                    on_sample(len(output) - int(bool(warmup)), values, samples[-1])
                output.append(values if replay_from is None else np.empty(0, dtype=np.float32))
                dest.unlink()
                end = next((i for i, t in enumerate(answer) if t in (248046, 248044)), len(answer))
                if on_generation and len(output) > int(bool(warmup)):
                    on_generation(
                        len(output) - 1 - int(bool(warmup)),
                        answer[:end],
                        samples[-1],
                        end < len(answer),
                        values,
                    )
                answers.append(answer[:end])
                if pacer:
                    pacer.settle(start, len(answer))
        finally:
            proc.stdin.close()
            try:
                proc.wait(timeout=12)
            except subprocess.TimeoutExpired:
                proc.terminate()
    skip = int(bool(warmup))
    return (
        np.stack(output[skip:]),
        answers[skip:],
        dict(tag=tag, readyMs=ready_ms, samples=samples[skip:]),
    )


def digest(b):
    return hashlib.sha256(b).hexdigest()


def bf16(raw):
    return (np.frombuffer(raw, "<u2").astype("uint32") << 16).view("float32").reshape(2048, 512)


def record(tok, values, letters, target, generated):
    text = tok.decode(generated, skip_special_tokens=True).strip()
    match = re.match(r"^\s*\**([ABCD])(?!\w)", text)
    answer = match[1] if match else None
    values = values.astype("d")
    choice = int(values.argmax())
    centered = values - values[choice]
    log_z = np.log(np.exp(centered).sum())
    logp = centered[letters] - log_z
    return dict(
        token=tok.decode([choice], skip_special_tokens=False),
        tokenId=choice,
        boldProbability=float(np.exp(centered[tok.token_to_id("**")] - log_z)),
        answer=answer,
        output=text,
        tokenIds=generated,
        correct=answer == LETTERS[target],
        nll=float(-logp[target]),
        probabilities=np.exp(logp).tolist(),
    )


def evaluate(english):
    bank = ROOT / ("benchmark/english.txt" if english else "benchmark/questions.txt")
    rows = cases(bank, "Reply with the letter only." if english else "Rispondi con la sola lettera.")
    tok = Tokenizer.from_file(str(TOKENIZER))
    prompts = [tok.encode(TEMPLATE.format(row["prompt"])).ids for row in rows]
    CACHE.mkdir(exist_ok=True)
    original = (ROOT / "public/qwen4.bf16").read_bytes()[:2097152]
    edited = subprocess.check_output(["node", "benchmark/edit.mjs"], cwd=ROOT)
    a, b = map(bf16, [original, edited])
    changed = np.flatnonzero(np.any(a != b, axis=0))
    assert changed.tolist() == [233, 466] and np.count_nonzero(a != b) == 4086
    timing = []
    warmup = tok.encode(TEMPLATE.format("Reply with just the letter A.")).ids if english else None
    if english:
        edit_timing = json.loads(subprocess.check_output(["node", "benchmark/time-edit.mjs"], cwd=ROOT))
    arms = []
    responses = []
    order = [("original", original), ("edited", edited)]
    if english:
        order.append(("edited-repeat", edited))
    order.append(("repeat", original))
    for tag, matrix in order:
        with tempfile.TemporaryDirectory(dir=CACHE) as folder:
            path = Path(folder) / "arm.gguf"
            start = perf_counter()
            patched(path, matrix)
            staging_ms = (perf_counter() - start) * 1000
            values, answers, run = execute(path, prompts, tag, warmup)
            run["stageMs"] = staging_ms
            timing.append(run)
            responses.append(answers)
            (CACHE / (tag + ".json")).write_text(json.dumps(answers))
            np.save(CACHE / (tag + ".npy"), values)
            arms.append(values)
    before, after, control = arms[0], arms[1], arms[-1]
    assert responses[0] == responses[-1]
    if english:
        assert responses[1] == responses[2] and np.array_equal(after, arms[2])
    noise = float(np.max(np.abs(before - control)))
    assert noise == 0 and np.isfinite(after).all()
    assert not np.array_equal(before, after)
    assert np.all(np.abs(before - after).max(axis=1) > 0)
    assert len(set(map(tuple, prompts))) == len(prompts) == 48
    ids = [tok.encode(c).ids for c in LETTERS]
    assert all(len(v) == 1 for v in ids)
    indices = np.array(ids).ravel()
    for i, row in enumerate(rows):
        target = LETTERS.index(row["expected"])
        row.update(
            before=record(tok, before[i], indices, target, responses[0][i]),
            after=record(tok, after[i], indices, target, responses[1][i]),
            maxLogitChange=float(np.abs(after[i] - before[i]).max()),
            controlMaxLogitChange=float(np.abs(control[i] - before[i]).max()),
        )
        print(
            i + 1,
            row["expected"],
            repr(row["before"]["token"]),
            repr(row["after"]["token"]),
            round(row["before"]["nll"], 4),
            round(row["after"]["nll"] - row["before"]["nll"], 8),
        )

    def checksum(path):
        with path.open("rb") as f:
            return hashlib.file_digest(f, "sha256").hexdigest()

    result = dict(
        model="Qwen4-35B-A3B-Compact",
        engine="Strata Metal 0.1.77",
        modelSha256=checksum(MODEL),
        pleSha256=checksum(PLE),
        tokenizerSha256=checksum(TOKENIZER),
        originalSha256=digest(original),
        editedSha256=digest(edited),
        idsSha256=digest(json.dumps(prompts).encode()),
        template=TEMPLATE,
        maxNewTokens=8,
        decoding="greedy",
        ggufSha256=checksum(GGUF),
        engineSha256=checksum(ENGINE),
        questionsSha256=checksum(bank),
        prefixTokens=sum(map(len, prompts)),
        controlMaxLogitChange=noise,
        layer=39,
        theta=45,
        phi=347,
        columns=changed.tolist(),
        changed=int(np.count_nonzero(a != b)),
        rows=rows,
    )
    for path, key in [(MODEL, "modelSha256"), (PLE, "pleSha256")]:
        assert path.with_suffix(path.suffix + ".done").read_text().split()[1] == result[key]
    if english:
        result.update(
            promptLanguage="en",
            timing=timing,
            editTiming=edit_timing,
            editedControlMaxLogitChange=float(np.abs(after - arms[2]).max()),
            hardware=subprocess.check_output(
                ["sysctl", "-n", "machdep.cpu.brand_string"], text=True
            ).strip(),
        )
    tmp = CACHE / "results.json"
    tmp.write_text(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n")
    tmp.replace(ROOT / ("public/benchmark-en.json" if english else "public/benchmark.json"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--english", action="store_true")
    evaluate(parser.parse_args().english)
