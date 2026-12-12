"""Private matched High generations with a targeted edit to the reasoning stop row."""

import csv
import fcntl
import io
import json
import random
import re
import struct
import tempfile
import zipfile
from pathlib import Path
from time import perf_counter

import numpy as np
from gpqa import CHECKSUM
from high import CLOSE, CONTEXT, OUT, prepare
from margin_plan import MAIN, weights
from phases import (
    CACHE,
    LIB,
    ROOT,
    TEMPLATE,
    digest,
    execute,
    ids,
    now,
    patched,
    raw,
    save,
    tok,
    warm,
)
from run import GGUF, LETTERS

BUDGET = 1024
OPEN = 248068
END = 248046
START = 11026432 + 3035103232
ROW = 2176
BLOCK = np.dtype([("scale", "<f2"), ("q", "i1", 32)])
REPORT = ROOT / "public/efficiency.json"
PLAN = LIB / "efficiency-plan.json"
EXT = "0926ee24949d02ed6748eb75a2611546c34479e30ddc42efd01d6f1681aaa48a"


def read_row(path, i):
    with path.open("rb") as f:
        header = f.read(11026432)
        name = b"output.weight"
        spec = struct.pack("<Q", len(name)) + name + struct.pack("<IQQIQ", 2, 2048, 248320, 8, 3035103232)
        assert header.count(spec) == 1 and f.seek(0, 2) >= START + ROW * 248320
        f.seek(START + i * ROW)
        return f.read(ROW)


def decode(b):
    z = np.frombuffer(b, dtype=BLOCK)
    return z["scale"].astype(float)[:, None] * z["q"]


def encode(w):
    blocks = np.empty(64, dtype=BLOCK)
    scales = np.abs(w).max(axis=1) / 127
    assert np.all(scales > 0) and np.isfinite(scales).all()
    blocks["scale"] = scales
    blocks["q"] = np.rint(w / scales[:, None]).clip(-127, 127).astype("i1")
    return blocks.tobytes()


def mix_stop(a, b):
    # Interfere the two contrasts with the closing direction. No letter rows participate.
    close, opening, end = [decode(read_row(GGUF, i)) for i in [CLOSE, OPEN, END]]
    target = close + a * (close - opening) + b * (end - opening)
    result = encode(target) if a or b else read_row(GGUF, CLOSE)
    assert np.linalg.norm(decode(result) - target) / np.linalg.norm(target) < 0.02
    return result


def patch_head(path, encoded):
    assert path.is_relative_to(CACHE) and not path.samefile(GGUF)
    assert len(encoded) == ROW and read_row(path, CLOSE) == read_row(GGUF, CLOSE)
    with path.open("r+b") as f:
        f.seek(START + CLOSE * ROW)
        f.write(encoded)
    assert read_row(path, CLOSE) == encoded


def extended():
    def norm(s):
        return " ".join(s.split()).casefold()

    with zipfile.ZipFile(CACHE / "gpqa.zip") as f:

        def read(name, sha):
            data = f.read(f"dataset/gpqa_{name}.csv", pwd=b"deserted-untie-orchid")
            assert digest(data) == sha
            return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))

        old = {norm(r["Question"]) for r in read("main", MAIN) + read("diamond", CHECKSUM)}
        rows = [r for r in read("extended", EXT) if norm(r["Question"]) not in old]
    assert len(set(norm(r["Question"]) for r in rows)) == len(rows) == 98
    rng = random.Random(74109)
    rng.shuffle(rows)
    template = TEMPLATE.replace("set to off.", "set to high.").removesuffix("</think>")
    prompts, keys = [], []
    for r in rows:
        opts = [r["Correct Answer"]] + [r[f"Incorrect Answer {i}"] for i in [1, 2, 3]]
        if len(set(map(norm, opts))) != 4 or not all(o.strip() for o in opts):
            continue
        if len(keys) % 4 == 0:
            positions = list(range(4))
            rng.shuffle(positions)
        target = positions.pop()
        others = opts[1:]
        rng.shuffle(others)
        others.insert(target, opts[0])
        choices = "\n".join(f"{letter}) {o}" for letter, o in zip(LETTERS, others))
        user = r["Question"] + "\n" + choices + "\nReply with the letter only."
        prompt = tok.encode(template.format(user)).ids
        assert prompt[-1] == OPEN
        if len(prompt) + BUDGET + 32 >= CONTEXT:
            positions.append(target)
            continue
        prompts.append(prompt)
        keys.append(target)
    return prompts, keys


def bank(split):
    if split == "dev":
        banks, items, prompts = prepare()
        prior = json.loads(OUT.read_text())
        assert digest(json.dumps(prompts).encode()) == prior["promptSha256"] and items == prior["items"]
        return prompts[1::2], [banks[it["split"]][1][it["id"] - 1] for it in items]
    start, stop = map(int, split.split("-"))
    prompts, keys = extended()
    assert start % 4 == 0 and stop % 4 == 0 and 0 <= start < stop <= len(keys)
    return prompts[start:stop], keys[start:stop]


def strict(generated, eos, key):
    # Accept only an unambiguous single-letter answer after a single natural stop.
    if CLOSE not in generated:
        return "unfinished"
    if generated.count(CLOSE) != 1 or not eos:
        return "invalid"
    text = tok.decode(generated[generated.index(CLOSE) + 1 :], skip_special_tokens=True).strip()
    match = re.fullmatch(r"[\s*($\\\[\]{}]*(?:boxed\{)?([A-D])[\s*.$)\]{}!]*", text)
    if not match:
        return "invalid"
    return "correct" if match[1] == LETTERS[key] else "wrong"


def configuration(phi=None, a=0, b=0, scale_only=False):
    m = raw if phi is None else weights("contrast", phi)
    head = mix_stop(a, b)
    spec = dict(phi=phi, a=a, b=b, matrix=digest(m))
    if scale_only:
        # Match the norm of the actual Q8 mix, retaining the control's signed codes.
        original = read_row(GGUF, CLOSE)
        target_norm = float(np.linalg.norm(decode(head)))
        gain = target_norm / float(np.linalg.norm(decode(original)))
        blocks = np.frombuffer(original, dtype=BLOCK).copy()
        blocks["scale"] = blocks["scale"].astype(float) * gain
        head = blocks.tobytes()
        assert abs(float(np.linalg.norm(decode(head))) / target_norm - 1) < 0.001
        spec["gain"] = gain
    return dict(**spec, row=digest(head)), m, head


def measure(split, settings, tag, probe=False, fallback=False, plan=None, trace=False):
    assert split == "dev" or plan is not None
    assert not (trace and probe)
    guard = (CACHE / "gpqa.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    prompts, keys = bank(split)
    build_start = perf_counter()
    spec, m, encoded = configuration(**settings)
    edit_ms = 1000 * (perf_counter() - build_start)
    data = (
        json.loads(REPORT.read_text()) if REPORT.exists() else dict(started=now(), budget=BUDGET, arms=[])
    )
    if plan:
        assert plan["prompt"] == digest(json.dumps(prompts).encode()) and plan["keys"] == digest(
            bytes(keys)
        )
        assert spec in plan["arms"] and split == plan["split"]
        data.setdefault("plans", {})[split] = plan
    if data["arms"] and not data["arms"][-1].get("finished"):
        assert data["arms"][-1]["tag"] == tag
        data["arms"].pop()
    assert all(r["tag"] != tag for r in data["arms"])
    arm = dict(
        tag=tag,
        trace=trace,
        editMs=edit_ms,
        split=split,
        config=spec,
        started=now(),
        prompt=digest(json.dumps(prompts).encode()),
        keys=digest(bytes(keys)),
        n=len(keys),
        rows=[],
    )
    data["arms"].append(arm)

    def publish(status="running"):
        data.update(status=status, updated=now())
        save(REPORT, data)

    def features(z):
        return dict(
            close=float(z[CLOSE]),
            opening=float(z[OPEN]),
            end=float(z[END]),
            rival=float(max(z[:CLOSE].max(), z[CLOSE + 1 :].max())),
        )

    memory = {}
    budgets = [8]

    def requests():
        for i, prompt in enumerate(prompts):
            data.update(item=i, generated=0, mode="answer")
            budgets.append(BUDGET)
            publish()
            yield prompt
            if fallback and "try" in memory:
                data.update(mode="fallback")
                budgets.append(16)
                publish()
                yield prompt + memory.pop("try") + [CLOSE]
            if trace:
                from trajectory import GRID

                prefix = memory.pop("prefix")
                for t in sorted(set(min(t, len(prefix)) for t in GRID)):
                    data.update(mode="trace", t=t)
                    budgets.append(1)
                    publish()
                    yield prompt + prefix[:t] + [CLOSE]
                del prefix
                arm["rows"][-1]["finished"] = now()
                publish()
            if probe:
                prefix = memory.pop("prefix")
                boundaries = [n + 1 for n, u in enumerate(prefix) if tok.decode([u]).endswith("\n")]
                for name, t in [("early", 128), ("middle", 512), ("late", len(prefix))]:
                    position = max((p for p in boundaries if p <= t), default=min(t, len(prefix)))
                    if name == "late" and arm["rows"][-1]["closed"]:
                        position = len(prefix)
                    if position in [r["t"] for r in arm["rows"][-1]["probes"]]:
                        continue
                    data.update(mode=name)
                    budgets.append(1)
                    publish()
                    yield prompt + prefix[:position]
                data.update(mode="after")
                budgets.append(1)
                publish()
                yield prompt + prefix + [CLOSE]
                del prefix

    def progress(j, count):
        data.update(generated=count)
        publish()

    def capture(j, generated, sample, eos, values):
        i = data["item"]
        if data["mode"] == "answer":
            status = strict(generated, eos, keys[i])
            closed = CLOSE in generated
            n = generated.index(CLOSE) if closed else len(generated)
            row = dict(
                status=status,
                closed=closed,
                reasoning=n,
                emitted=sample["emitted"],
                ms=sample["totalMs"],
                firstMs=sample["firstMs"],
            )
            row["start"] = features(values)
            row["otherSha256"] = digest(values[:CLOSE].tobytes() + values[CLOSE + 1 :].tobytes())
            if fallback and not closed:
                memory["try"] = generated
            if trace:
                memory["prefix"] = generated[:n]
                row.update(natural=closed, end=n, generationMs=sample["totalMs"], points=[])
            if probe:
                memory["prefix"] = generated[:n]
                row["probes"] = [dict(t=0, mode="start", **features(values))]
            arm["rows"].append(row)
            print(tag, i, status, n, flush=True)
        elif data["mode"] == "fallback":
            arm["rows"][-1]["fallback"] = dict(
                status=strict([CLOSE] + generated, eos, keys[i]),
                ms=sample["totalMs"],
                emitted=sample["emitted"],
            )
        elif data["mode"] == "trace":
            z = values[ids].astype("d")
            gaps = z[keys[i]] - np.delete(z, keys[i])
            arm["rows"][-1]["points"].append(
                dict(t=data["t"], gaps=gaps.tolist(), margin=float(gaps.min()), ms=sample["totalMs"])
            )
        else:
            row = arm["rows"][-1]
            point = dict(t=sample["inputTokens"] - len(prompts[i]), mode=data["mode"], **features(values))
            if data["mode"] == "after":
                point.update(correct=int(values[ids].argmax()) == keys[i])
            row["probes"].append(point)
        publish()

    publish("starting")
    try:
        with tempfile.TemporaryDirectory(dir=CACHE) as folder:
            stage_start = perf_counter()
            path = Path(folder) / "arm.gguf"
            patched(path, m)
            if spec["a"] or spec["b"]:
                patch_head(path, encoded)
            arm["stageMs"] = 1000 * (perf_counter() - stage_start)
            _, _, info = execute(
                path,
                requests(),
                tag,
                warm,
                context=CONTEXT,
                limit=budgets,
                on_generation=capture,
                on_progress=progress,
            )
            assert (
                "blk.39.ffn_down_shexp.weight is BF16 in the file: served as Q8_0"
                in (CACHE / (tag + ".log")).read_text()
            )
            assert len(arm["rows"]) == arm["n"]
            arm.update(readyMs=info["readyMs"], finished=now())
        data.pop("mode")
        data.pop("t", None)
        publish("review")
    except BaseException:
        publish("interrupted")
        raise
    return arm


if __name__ == "__main__":
    measure("dev", {}, "stop-calibration", probe=True)
