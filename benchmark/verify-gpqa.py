"""Re-score complete arms against the GPQA Diamond key using only the standard library."""

import csv
import hashlib
import io
import json
import math
from pathlib import Path
import random
import statistics
import zipfile

root = Path(__file__).resolve().parents[1]
checkpoint = json.loads((root / "public/gpqa.json").read_text())
saved = json.loads((root / "benchmark/gpqa-scores.json").read_text())
assert checkpoint["setup"] == saved["setup"]
with zipfile.ZipFile(root / ".bench-cache/gpqa.zip") as archive:
    source = archive.read("dataset/gpqa_diamond.csv", pwd=b"deserted-untie-orchid")
assert hashlib.sha256(source).hexdigest() == saved["setup"]["csvSha256"]
questions = list(csv.DictReader(io.StringIO(source.decode("utf-8-sig"))))
assert len(questions) == 198
rng = random.Random(saved["setup"]["seed"])
rng.shuffle(questions)
key = []
for row in questions:
    options = [row["Correct Answer"]] + [row["Incorrect Answer " + str(i)] for i in [1, 2, 3]]
    assert options.count(row["Correct Answer"]) == 1
    rng.shuffle(options)
    key.append(options.index(row["Correct Answer"]))
assert hashlib.sha256(bytes(key)).hexdigest() == saved["setup"]["targetsSha256"]
assert checkpoint["status"] == "complete"
assert len(checkpoint["runs"]) == len(saved["runs"]) == 4
for arm, metrics in zip(saved["runs"], checkpoint["runs"]):
    assert arm["phi"] == metrics["phi"]
    assert len(arm["items"]) == metrics["n"] == len(key)
    correct, losses = [], []
    for item, target in zip(arm["items"], key):
        z = item["logits"]
        pick = max(range(4), key=z.__getitem__)
        correct.append(pick == target)
        losses.append(math.log(math.fsum(math.exp(v - z[target]) for v in z)))
        assert pick == item["pick"] and correct[-1] == item["correct"]
        assert abs(losses[-1] - item["loss"]) < 1e-10
    assert sum(correct) == metrics["correct"]
    assert abs(statistics.mean(losses) - metrics["loss"]) < 1e-10
    if arm["phi"] is None:
        baseline = losses
        original = correct
    else:
        delta = [a - b for a, b in zip(baseline, losses)]
        assert abs(statistics.mean(delta) - metrics["pairedGain"]) < 1e-10
        assert sum(b and not a for a, b in zip(original, correct)) == metrics["wins"]
        assert sum(a and not b for a, b in zip(original, correct)) == metrics["losses"]
    print(arm["phi"], sum(correct), len(key), statistics.mean(losses))
