"""Measure the frozen GPQA margin experiment and stream aggregate snapshots."""

import csv
import fcntl
import io
import json
import random
import tempfile
import zipfile
from time import perf_counter
from pathlib import Path
import numpy as np
from phases import (
    LIB,
    ROOT,
    CACHE,
    ENGINE,
    TOKENIZER,
    TEMPLATE,
    LETTERS,
    tok,
    warm,
    ids,
    patched,
    execute,
    now,
    digest,
    save,
)
from gpqa import dataset, CONTEXT
from margin_plan import freeze, PLAN, MAIN, SOURCE, weights, margins

CHART = ROOT / "public/margins.json"
SCORES = LIB / "margin-scores.json"


def holdout():
    with zipfile.ZipFile(CACHE / "gpqa.zip") as f:

        def read(name):
            b = f.read(f"dataset/gpqa_{name}.csv", pwd=b"deserted-untie-orchid")
            if name == "main":
                assert digest(b) == MAIN
            return list(csv.DictReader(io.StringIO(b.decode("utf-8-sig"))))

        def key(row):
            return " ".join(row["Question"].split()).casefold()

        diamond = {key(r) for r in read("diamond")}
        rows = [r for r in read("main") if key(r) not in diamond]
    assert len(rows) == len(set(map(key, rows))) == 250
    rng = random.Random(347)
    rng.shuffle(rows)
    prompts, targets, ambiguous = [], [], []
    for j, row in enumerate(rows):
        opts = [row["Correct Answer"]] + [row[f"Incorrect Answer {i}"] for i in [1, 2, 3]]
        if opts.count(opts[0]) > 1:
            ambiguous.append(j + 1)
        order = list(range(4))
        rng.shuffle(order)
        targets.append(order.index(0))
        choices = "\n".join(f"{l}) {opts[k]}" for l, k in zip(LETTERS, order))
        prompts.append(
            tok.encode(
                TEMPLATE.format(row["Question"] + "\n" + choices + "\nReply with the letter only.")
            ).ids
        )
    assert max(map(len, prompts)) + 1 < CONTEXT
    return prompts, targets, ambiguous


def score(z, k):
    return float(z[k] - max(v for i, v in enumerate(z) if i != k))


def summarize(arm, ref, ys, f, ambig):
    a = {k: v for k, v in arm.items() if k != "items"}
    data = arm["items"]
    n = len(data)
    marks = [score(it["logits"], k) for it, k in zip(data, ys)]
    a.update(n=n, correct=sum(it["correct"] for it in data))
    if n:
        a.update(medianMs=float(np.median([r["ms"] for r in data])))
    if ref is None:
        return a
    before = ref[:n]
    wins = [j + 1 for j, (b, r) in enumerate(zip(before, data)) if r["correct"] and not b["correct"]]
    losses = [j + 1 for j, (b, r) in enumerate(zip(before, data)) if b["correct"] and not r["correct"]]
    watch = set(wins + losses)
    forecast = {}
    if a["split"] == "diamond":
        for c in f["curves"][a["mode"]]["crossing"]:
            forecast[c["id"]] = c["values"][a["phi"]]
            if (c["original"] > 0) != (forecast[c["id"]] > 0):
                watch.add(c["id"])
    changed = []
    for j in sorted(watch):
        k = j - 1
        changed.append(
            dict(
                id=j,
                before=score(ref[k]["logits"], ys[k]),
                predicted=forecast.get(j),
                after=marks[k] if j <= n else None,
            )
        )
    a.update(
        baseCorrect=sum(r["correct"] for r in before),
        wins=wins,
        losses=losses,
        changes=changed,
        ties=marks.count(0.0),
        ambiguous=ambig,
    )
    return a


def run():
    CACHE.mkdir(exist_ok=True)
    guard = (CACHE / "gpqa.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    f = freeze()
    prev = json.loads(SOURCE.read_text())
    assert digest(ENGINE.read_bytes()) == prev["setup"]["engineSha256"]
    assert (
        digest(TOKENIZER.read_bytes())
        == json.loads((ROOT / "public/benchmark-en.json").read_text())["tokenizerSha256"]
    )
    banks = dict(diamond=(*dataset(), []), main=holdout())
    setup = dict(
        plan=digest(PLAN.read_bytes()),
        engine=prev["setup"]["engine"],
        model=prev["setup"]["model"],
        context=CONTEXT,
        banks={
            s: dict(n=len(p), ids=digest(json.dumps(p).encode()), targets=digest(bytes(y)), ambiguous=amb)
            for s, (p, y, amb) in banks.items()
        },
    )
    assert setup["banks"]["diamond"]["ids"] == prev["setup"]["idsSha256"]
    anchors = prev["runs"][0]["items"]
    runs = []
    if SCORES.exists():
        saved = json.loads(SCORES.read_text())
        assert setup == saved["setup"]
        runs = saved["runs"]
        for k, r in enumerate(runs):
            assert all(r[j] == v for j, v in f["arms"][k].items())
            assert len(r["items"]) == len(banks[r["split"]][0])

    def publish(status, current=None):
        output = []
        for r in runs + ([current] if current else []):
            split = r["split"]
            ref = anchors if split == "diamond" else None if r["mode"] == "base" else runs[3]["items"]
            output.append(summarize(r, ref, banks[split][1], f, banks[split][2]))
        save(
            CHART,
            dict(
                setup=setup,
                forecast=f,
                runs=output,
                status=status,
                updated=now(),
                baseline=sum(a["correct"] for a in anchors),
            ),
        )

    current = None
    try:
        for i, spec in enumerate(f["arms"]):
            if i < len(runs):
                continue
            p, y, _ = banks[spec["split"]]
            tag = f"margin-{i}"
            m = weights(spec["mode"], spec["phi"])
            assert digest(m) == spec["sha256"]
            current = dict(**spec, started=now(), items=[])
            publish("starting", current)
            start = perf_counter()
            with tempfile.TemporaryDirectory(dir=CACHE) as folder:
                path = Path(folder) / "arm.gguf"
                patched(path, m)

                def capture(j, values, sample):
                    v = values[ids].astype("d")
                    current["items"].append(
                        dict(
                            logits=v.tolist(),
                            correct=int(v.argmax()) == y[j],
                            ms=sample["totalMs"],
                            input=sample["inputTokens"],
                        )
                    )
                    if j == 0 or (j + 1) % 5 == 0 or j + 1 == len(p):
                        publish("running", current)

                _, _, timing = execute(path, p, tag, warm, context=CONTEXT, limit=1, on_sample=capture)
                assert len(current["items"]) == len(p)
                assert (
                    "blk.39.ffn_down_shexp.weight is BF16 in the file: served as Q8_0"
                    in (CACHE / (tag + ".log")).read_text()
                )
                current.update(readyMs=timing["readyMs"], runtime="Q8_0")
            current.update(finished=now(), seconds=perf_counter() - start)
            runs.append(current)
            current = None
            save(SCORES, dict(setup=setup, runs=runs))
            publish("running")
        publish("complete")
    except BaseException:
        publish("interrupted", current)
        raise


if __name__ == "__main__":
    run()
