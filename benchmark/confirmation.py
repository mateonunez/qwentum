"""Prospective paired confirmation on frozen GPQA Extended questions E13 to E96."""

import fcntl
import json
import tempfile
from pathlib import Path
from time import perf_counter

from efficiency import (
    CACHE,
    CLOSE,
    CONTEXT,
    GGUF,
    LIB,
    ROOT,
    bank,
    configuration,
    digest,
    execute,
    now,
    patch_head,
    patched,
    read_row,
    save,
    strict,
    warm,
)
from phases import ENGINE, TOKENIZER

LIVE = ROOT / "public/confirmation.json"
LOCK = LIB / "confirmation-plan.json"
ORDERS = ["012", "120", "201", "021", "210", "102"]
SETTINGS = [{}, {"a": 0.5}, {"a": 0.5, "scale_only": True}]
BUDGET = 1024


def prepare():
    old = json.loads((LIB / "efficiency-plan-0-12.json").read_text())
    p0, k0 = bank("0-12")
    p, k = bank("12-96")
    assert digest(json.dumps(p0).encode()) == old["prompt"] and digest(bytes(k0)) == old["keys"]
    assert len(set(map(tuple, p + p0))) == 96 and [k.count(i) for i in range(4)] == [21] * 4
    assert max(map(len, p)) + 4096 <= CONTEXT
    configs = [configuration(**s)[0] for s in SETTINGS]
    assert configs == old["arms"]
    engine = digest(ENGINE.read_bytes())
    tokenizer = digest(TOKENIZER.read_bytes())
    assert engine == json.loads((LIB / "gpqa-scores.json").read_text())["setup"]["engineSha256"]
    assert tokenizer == json.loads((ROOT / "public/benchmark-en.json").read_text())["tokenizerSha256"]
    plan = {
        "start": 13,
        "n": 84,
        "budget": BUDGET,
        "context": CONTEXT,
        "blockSize": 14,
        "orders": ORDERS,
        "prompts": digest(json.dumps(p).encode()),
        "targets": digest(bytes(k)),
        "dataset": old["source"],
        "configs": configs,
        "engine": engine,
        "tokenizer": tokenizer,
        "criteria": {
            "minTokenSavings": 15,
            "minTimeSavings": 10,
            "maxLosses": 0,
            "minNetCorrect": 0,
            "bootstrapDraws": 20000,
            "seed": 20261212,
            "confidence": 0.95,
        },
        "primary": "All criteria must hold on the 84 matched prompts. The paired 95% bootstrap interval for token savings must exclude zero in the beneficial direction.",
        "secondary": "Rerun all questions with different status or final letter across the three versions at 4096 tokens. Preserve primary outcomes.",
        "transfer": "Test the same three configurations at 1024 tokens on a separate English math and programming panel.",
    }
    if not LOCK.exists():
        assert not LIVE.exists()
        save(LOCK, dict(frozen=now(), **plan))
    frozen = json.loads(LOCK.read_text())
    assert all(frozen[key] == v for key, v in plan.items())
    return frozen, p, k


def classify(generated, eos, values, sample, key):
    status = strict(generated, eos, key)
    choice = None
    if status in ("correct", "wrong"):
        choice = next(i for i in range(4) if strict(generated, eos, i) == "correct")
    return {
        "status": status,
        "choice": choice,
        **({"closeCount": generated.count(CLOSE), "naturalEnd": eos} if status == "invalid" else {}),
        "emitted": sample["emitted"],
        "ms": sample["totalMs"],
        "firstMs": sample["firstMs"],
        "reasoning": generated.index(CLOSE) if CLOSE in generated else len(generated),
        "stopLogit": float(values[CLOSE]),
        "others": digest(values[:CLOSE].tobytes() + values[CLOSE + 1 :].tobytes()),
    }


def original_variants(which):
    return configuration(**SETTINGS[which])


def measure(report, path, prompts, keys, which, indices, tag, variant, *, check_prefix=False):
    config, matrix, head = variant(which)
    assert config == report["arms"][which]["config"]
    arm = report["arms"][which]
    todo = [j for j in indices if arm["rows"][j] is None]
    if not todo:
        return
    run = {"tag": tag, "arm": which, "indices": todo, "started": now()}
    report["runs"].append(run)
    report.update(active=which, item=todo[0], generated=0)

    def publish(status):
        report.update(status=status, updated=now())
        save(path, report)

    def progress(i, n):
        report.update(item=todo[i], generated=n)
        publish("running")

    def capture(i, generated, sample, eos, values):
        j = todo[i]
        row = classify(generated, eos, values, sample, keys[j])
        if check_prefix:
            row["prefix"] = digest(json.dumps(generated[:row["reasoning"]]).encode())
            row["closed"] = CLOSE in generated
        for a in report["arms"]:
            other = a["rows"][j]
            if other is not None:
                assert row["others"] == other["others"] and row["stopLogit"] != other["stopLogit"]
        assert arm["rows"][j] is None
        arm["rows"][j] = row
        report.update(item=todo[min(i + 1, len(todo) - 1)], generated=0)
        publish("running")
        print(tag, j, row["status"], row["emitted"], flush=True)

    publish("starting")
    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        target = Path(folder) / "arm.gguf"
        start = perf_counter()
        patched(target, matrix)
        if which:
            patch_head(target, head)
        assert digest(read_row(target, CLOSE)) == config["row"]
        run["stageMs"] = 1000 * (perf_counter() - start)
        _, _, info = execute(
            target,
            [prompts[j] for j in todo],
            tag,
            warm,
            context=CONTEXT,
            limit=[8] + [report["budget"]] * len(todo),
            on_generation=capture,
            on_progress=progress,
        )
        assert (
            "blk.39.ffn_down_shexp.weight is BF16 in the file: served as Q8_0"
            in (CACHE / (tag + ".log")).read_text()
        )
        assert all(arm["rows"][j] is not None for j in todo)
        run.update(readyMs=info["readyMs"], finished=now())
    publish("running")


def evaluate(path, plan, prompts, keys, blocks, label, variant=original_variants):
    stamp = digest(json.dumps(plan, sort_keys=True).encode())
    existing = json.loads(path.read_text()) if path.exists() else None
    data = (
        existing
        if existing and existing["status"] != "queued"
        else {
            "started": now(),
            "plan": stamp,
            "n": len(keys),
            "budget": plan["budget"],
            "ids": plan["ids"] if "ids" in plan else list(range(13, 97)),
            "arms": [{"config": c, "rows": [None] * len(keys)} for c in plan["configs"]],
            "runs": [],
        }
    )
    assert data["plan"] == stamp
    if data.get("status") == "complete":
        return
    try:
        for i, (indices, order) in enumerate(blocks):
            for name in order:
                measure(data, path, prompts, keys, int(name), indices, f"{label}-{i}-{name}", variant)
        assert all(all(a["rows"]) for a in data["arms"])
        assert digest(read_row(GGUF, CLOSE)) == plan["configs"][0]["row"]
        data.update(status="complete", active=None, item=None, generated=0, updated=now())
        save(path, data)
    except BaseException:
        data.update(status="interrupted", updated=now())
        save(path, data)
        raise


def guard():
    CACHE.mkdir(exist_ok=True)
    file = (CACHE / "gpqa.lock").open("a")
    fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)
    return file


if __name__ == "__main__":
    with guard():
        plan, p, k = prepare()
        blocks = [(list(range(i * 14, (i + 1) * 14)), order) for i, order in enumerate(ORDERS)]
        evaluate(LIVE, plan, p, k, blocks, "confirm")
