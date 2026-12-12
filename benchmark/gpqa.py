"""Score GPQA Diamond with a frozen phase ranking. No question text leaves the runner."""

import csv
import fcntl
import io
import json
import random
import tempfile
import zipfile
import urllib.request
from pathlib import Path
from time import perf_counter
import numpy as np
from phases import (
    CACHE,
    ROOT,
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
    matrix,
    report,
    ENGINE,
    TOKENIZER,
)
from forecast import freeze, LOCK

CHART = ROOT / "public/gpqa.json"
REV = "56686c06f5e19865c153de0fdb11be3890014df7"
CHECKSUM = "41d1213cd7a4998605a26c2798500652572007161b3a92817ba46b35befcd305"
CONTEXT = 4096
N = 198


def dataset():
    archive = CACHE / "gpqa.zip"
    if not archive.exists():
        url = f"https://raw.githubusercontent.com/idavidrein/gpqa/{REV}/dataset.zip"
        with urllib.request.urlopen(url, timeout=60) as f:
            archive.write_bytes(f.read())
    with zipfile.ZipFile(archive) as f:
        data = f.read("dataset/gpqa_diamond.csv", pwd=b"deserted-untie-orchid")
    assert digest(data) == CHECKSUM
    rows = list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))
    assert len(rows) == len(set(r["Question"] for r in rows)) == N
    rng = random.Random(347)
    rng.shuffle(rows)
    prompts, targets = [], []
    for row in rows:
        options = [row["Correct Answer"]] + [row[f"Incorrect Answer {i}"] for i in [1, 2, 3]]
        assert all(o.strip() for o in options)
        order = list(range(4))
        rng.shuffle(order)
        targets.append(order.index(0))
        choices = "\n".join(f"{letter}) {options[i]}" for letter, i in zip(LETTERS, order))
        prompt = row["Question"] + "\n" + choices + "\nReply with the letter only."
        prompts.append(tok.encode(TEMPLATE.format(prompt)).ids)
    assert max(map(len, prompts)) + 1 < CONTEXT
    return prompts, targets


def paired(ref, rows):
    n = len(rows)
    x = ref[:n]
    delta = np.array([a["loss"] - b["loss"] for a, b in zip(x, rows)])
    wins = sum(not a["correct"] and b["correct"] for a, b in zip(x, rows))
    losses = sum(a["correct"] and not b["correct"] for a, b in zip(x, rows))
    gain = float(delta.mean())
    # Fixed seed, paired item bootstrap. Descriptive, unadjusted intervals at full length only.
    ci = None
    if n == N:
        rng = np.random.default_rng(347)
        means = rng.choice(delta, (10000, n)).mean(axis=1)
        ci = np.quantile(means, [0.025, 0.975]).tolist()
    return dict(
        pairedGain=gain,
        interval=ci,
        baseCorrect=sum(r["correct"] for r in x),
        wins=wins,
        losses=losses,
        flips=sum(a["pick"] != b["pick"] for a, b in zip(x, rows)),
        increased=int((delta > 0).sum()),
        changedItems=[i + 1 for i, (a, b) in enumerate(zip(x, rows)) if a["pick"] != b["pick"]],
    )


def summary(runs):
    output = []
    for i, run in enumerate(runs):
        rows = run["items"]
        out = {k: v for k, v in run.items() if k != "items"}
        out.update(n=len(rows), correct=sum(a["correct"] for a in rows))
        if rows:
            out.update(
                loss=float(np.mean([r["loss"] for r in rows])),
                medianMs=float(np.median([r["ms"] for r in rows])),
            )
            if i:
                out.update(paired(runs[0]["items"], rows))
        output.append(out)
    return output


def run():
    CACHE.mkdir(exist_ok=True)
    guard = (CACHE / "gpqa.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    f = freeze()
    prompts, targets = dataset()
    assert digest(ENGINE.read_bytes()) == report["engineSha256"]
    assert digest(TOKENIZER.read_bytes()) == report["tokenizerSha256"]
    setup = dict(
        forecastSha256=digest(LOCK.read_bytes()),
        csvSha256=CHECKSUM,
        revision=REV,
        idsSha256=digest(json.dumps(prompts).encode()),
        targetsSha256=digest(bytes(targets)),
        maxInput=max(map(len, prompts)),
        context=CONTEXT,
        model=report["model"],
        engine=report["engine"],
        engineSha256=report["engineSha256"],
        theta=45,
        layer=39,
        columns=[233, 466],
        items=N,
        seed=347,
    )
    scores = ROOT / "benchmark/gpqa-scores.json"
    runs = []
    if scores.exists():
        prev = json.loads(scores.read_text())
        assert prev["setup"] == setup
        runs = prev["runs"]
    phases = [None] + f["selected"]
    for i, r in enumerate(runs):
        assert r["phi"] == phases[i] and r["sha256"] == digest(matrix(phases[i])) and len(r["items"]) == N

    def publish(status, current=None):
        data = dict(
            setup=setup,
            forecast=f,
            status=status,
            updated=now(),
            runs=summary(runs + ([current] if current else [])),
        )
        save(CHART, data)

    current = None
    try:
        for i, phase in enumerate(phases):
            if i < len(runs):
                continue
            tag = "gpqa-" + str(phase if i else "original")
            m = matrix(phase)
            current = dict(phi=phase, sha256=digest(m), started=now(), items=[])
            publish("starting", current)
            start = perf_counter()
            with tempfile.TemporaryDirectory(dir=CACHE) as folder:
                path = Path(folder) / "arm.gguf"
                patched(path, m)

                def capture(j, values, sample):
                    v = values[ids].astype("d")
                    target = targets[j]
                    best = int(v.argmax())
                    loss = float(np.logaddexp.reduce(v) - v[target])
                    current["items"].append(
                        dict(
                            logits=v.tolist(),
                            pick=best,
                            correct=best == target,
                            loss=loss,
                            ms=sample["totalMs"],
                            input=sample["inputTokens"],
                        )
                    )
                    if j == 0 or (j + 1) % 5 == 0 or j + 1 == N:
                        publish("running", current)

                _, _, timing = execute(
                    path, prompts, tag, warm, context=CONTEXT, limit=1, on_sample=capture
                )
                assert len(current["items"]) == N
                q8 = "blk.39.ffn_down_shexp.weight is BF16 in the file: served as Q8_0"
                assert q8 in (CACHE / (tag + ".log")).read_text()
                current.update(readyMs=timing["readyMs"], runtime="Q8_0")
            current.update(finished=now(), seconds=perf_counter() - start)
            runs.append(current)
            current = None
            save(scores, dict(setup=setup, runs=runs))
            publish("running")
        publish("complete")
    except BaseException:
        publish("interrupted", current)
        raise


if __name__ == "__main__":
    run()
