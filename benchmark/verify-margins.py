"""Audit the margin scores using the original GPQA answer key and only the standard library."""

import csv
import hashlib
import io
import json
import math
import statistics
import sys
from pathlib import Path
import random
import zipfile

root = Path(__file__).resolve().parents[1]


def read(name):
    return json.loads((root / name).read_text())


d = read("public/margins.json")
scores = read("benchmark/margin-scores.json")
anchors = read("benchmark/gpqa-scores.json")["runs"]
prev = anchors[0]["items"]
assert scores["setup"] == d["setup"]
with zipfile.ZipFile(root / ".bench-cache/gpqa.zip") as f:

    def get(split, i):
        data = f.read(f"dataset/gpqa_{split}.csv", pwd=b"deserted-untie-orchid")
        assert hashlib.sha256(data).hexdigest() == d["forecast"]["csv"][i]
        return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))

    diamond = get("diamond", 0)
    main = get("main", 1)
seen = {r["Question"] for r in diamond}
outside = [r for r in main if r["Question"] not in seen]
assert len(seen) == 198 and len(outside) == 250


def keys(rows, split):
    rng = random.Random(347)
    rng.shuffle(rows)
    key = []
    duplicates = []
    for i, r in enumerate(rows):
        options = [r["Correct Answer"]] + [r["Incorrect Answer " + str(j)] for j in range(1, 4)]
        tagged = list(enumerate(options))
        rng.shuffle(tagged)
        key.append(next(k for k, (label, _) in enumerate(tagged) if label == 0))
        if options.count(options[0]) > 1:
            duplicates.append(i + 1)
    summary = d["setup"]["banks"][split]
    assert hashlib.sha256(bytes(key)).hexdigest() == summary["targets"]
    assert duplicates == summary["ambiguous"]
    return key, duplicates


targets = dict(diamond=keys(diamond, "diamond"), main=keys(outside, "main"))


def check(items, key):
    assert len(items) == len(key)
    output = []
    for row, k in zip(items, key):
        z = row["logits"]
        assert len(z) == 4
        m = z[k] - max(z[:k] + z[k + 1 :])
        assert m != 0 and (m > 0) == row["correct"]
        output.append(m)
    return output


def predict(j, k, phi, mode):
    # 152° and 332° are antipodal. 197° is a quarter of a half turn after 152°.
    angle = math.radians(phi - 152)
    values = []
    for base, a, b, c in zip(*(arm["items"][j]["logits"] for arm in anchors)):
        center = (a + c) / 2
        u = (a - c) / 2
        v = math.sqrt(2) * (b - center) - u
        wave = u * math.cos(angle) + v * math.sin(angle)
        values.append(center + wave if mode == "rotation" else base + 2 * wave)
    return values[k] - max(values[:k] + values[k + 1 :])


audit = []
for i, r in enumerate(scores["runs"]):
    s = d["runs"][i]
    assert r["sha256"] == s["sha256"] == d["forecast"]["arms"][i]["sha256"]
    assert r["runtime"] == "Q8_0"
    key, amb = targets[r["split"]]
    result = check(r["items"], key)
    assert sum(m > 0 for m in result) == s["correct"]
    if r["mode"] == "base":
        continue
    base = check(prev if r["split"] == "diamond" else scores["runs"][3]["items"], key)
    wins = [j for j, (a, b) in enumerate(zip(base, result), 1) if a < 0 < b]
    losses = [j for j, (a, b) in enumerate(zip(base, result), 1) if b < 0 < a]
    assert s["wins"] == wins and s["losses"] == losses and sum(m > 0 for m in base) == s["baseCorrect"]
    for row in s["changes"]:
        j = row["id"] - 1
        assert base[j] == row["before"] and result[j] == row["after"]
    print(r["split"], r["mode"], r["phi"], s["baseCorrect"], s["correct"], wins, losses)
    if r["split"] == "diamond":
        forecast = [predict(j, k, r["phi"], r["mode"]) for j, k in enumerate(key)]
        c = d["forecast"]["curves"][r["mode"]]
        for point in c["crossing"]:
            assert abs(forecast[point["id"] - 1] - point["values"][r["phi"]]) < 1e-10
        print(
            "MAE forecast / unchanged",
            statistics.mean(abs(a - b) for a, b in zip(forecast, result)),
            statistics.mean(abs(a - b) for a, b in zip(base, result)),
        )
        mismatches = sum((a > 0) != (b > 0) for a, b in zip(forecast, result))
        print("Sign disagreements", mismatches)
        audit.append(
            dict(
                sha256=r["sha256"],
                phase=r["phi"],
                mode=r["mode"],
                n=len(key),
                signErrors=mismatches,
                crossings=len(wins) + len(losses),
                error=statistics.mean(abs(a - b) for a, b in zip(forecast, result)),
                unchangedError=statistics.mean(abs(a - b) for a, b in zip(base, result)),
            )
        )
        for j in [66, 115]:
            print(j, base[j - 1], forecast[j - 1], result[j - 1])
    if amb:
        print(
            "Excluding ambiguous items",
            [
                (sum(v > 0 for j, v in enumerate(values, 1) if j not in amb), len(key) - len(amb))
                for values in (base, result)
            ],
        )
if d["status"] == "complete":
    assert len(scores["runs"]) == 5

if "--export" in sys.argv:
    assert len(audit) == 3
    (root / "benchmark/margin-audit.json").write_text(
        json.dumps(dict(plan=d["setup"]["plan"], results=audit), indent=2) + "\n"
    )
