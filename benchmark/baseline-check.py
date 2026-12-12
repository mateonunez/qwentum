"""Measure label frequencies and compare local grading protocols without inference."""

import json
from pathlib import Path
from gpqa import dataset, digest
from margin_run import holdout

root = Path(__file__).resolve().parents[1]
_, key = dataset()
prior = json.loads((root / "benchmark/gpqa-scores.json").read_text())
assert digest(bytes(key)) == prior["setup"]["targetsSha256"]
z = [r["logits"] for r in prior["runs"][0]["items"]]


def pick(row):
    return max(range(4), key=row.__getitem__)


choices = list(map(pick, z))
rows = json.loads((root / "public/benchmark-en.json").read_text())["rows"]
report = dict(
    correct=sum(a == b for a, b in zip(key, choices)),
    labels=[key.count(i) for i in range(4)],
    choices=[choices.count(i) for i in range(4)],
    firstToken=sum("ABCD"[pick(r["before"]["probabilities"])] == r["expected"] for r in rows),
    generated=sum(r["before"]["correct"] for r in rows),
)
_, test_key, _ = holdout()
scores = json.loads((root / "benchmark/margin-scores.json").read_text())
assert digest(bytes(test_key)) == scores["setup"]["banks"]["main"]["targets"]
base = scores["runs"][3]
assert base["mode"] == "base" and len(base["items"]) == len(test_key)
test_choices = [pick(r["logits"]) for r in base["items"]]
report["main"] = dict(
    correct=sum(a == b for a, b in zip(test_key, test_choices)),
    labels=[test_key.count(i) for i in range(4)],
    choices=[test_choices.count(i) for i in range(4)],
)
(root / "benchmark/baseline-check.json").write_text(json.dumps(report, indent=2) + "\n")
