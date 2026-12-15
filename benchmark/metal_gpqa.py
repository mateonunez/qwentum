"""Reconstruct the archived GPQA panels using the new tokenizer and verify every panel digest."""

import csv
import io
import json
import random
import re
import zipfile
from pathlib import Path

from transfer import ROOT, check, sha as digest
from transfer_agent import CLOSE, OPEN

CACHE = ROOT / ".bench-cache"
CONTEXT, BUDGET = 6144, 1024
LETTERS = "ABCD"
TEMPLATE = (
    "<|im_start|>system\nReasoning effort is set to high.<|im_end|>\n"
    "<|im_start|>user\n{}<|im_end|>\n<|im_start|>assistant\n<think>"
)
MAIN = "acdeeac8f622267f2cd727d7d474202ea08dec80f7d3c3593b3ef8644f19b8e3"
CHECKSUM = "41d1213cd7a4998605a26c2798500652572007161b3a92817ba46b35befcd305"
EXT = "0926ee24949d02ed6748eb75a2611546c34479e30ddc42efd01d6f1681aaa48a"


# Frozen order and letter scoring from efficiency.py, independent of Compact and its tokenizer.
def extended(tok):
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
    template = TEMPLATE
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


def strict(tok, generated, eos, key):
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


def bank(tok, plan):
    prompts, keys = extended(tok)
    seen = {}
    manifest = json.loads(Path(__file__).with_name("unified-plan.json").read_bytes())
    for lane, items in zip(manifest["lanes"][:2], plan["lanes"], strict=True):
        indices = [n - 1 for n in lane["ids"]]
        inputs = [prompts[i] for i in indices]
        labels = [keys[i] for i in indices]
        check(digest(json.dumps(inputs).encode()) == lane["prompts"], "GPQA prompt drift")
        check(digest(bytes(labels)) == lane["targets"], "GPQA label drift")
        check(items["ids"] == [f"E{n}" for n in lane["ids"]], "GPQA order drift")
        check(items["caps"] == [lane["budget"]], "GPQA budget drift")
        for task, ids, key in zip(items["ids"], inputs, labels, strict=True):
            check(task not in seen and len(ids) + lane["budget"] <= CONTEXT, "GPQA context or overlap")
            seen[task] = dict(ids=ids, expected=key, cap=lane["budget"])
    check(len(seen) == 31, "Incomplete panels")
    return seen
