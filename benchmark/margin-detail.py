"""Summarize paired movements at 294 degrees on the previous held-out set."""

import json
from statistics import median
from margin_run import LIB, SCORES, holdout, digest, score, LETTERS
from high import PANEL
from gpqa import dataset

_, key, _ = holdout()
evidence = json.loads(SCORES.read_text())
assert digest(bytes(key)) == evidence["setup"]["banks"]["main"]["targets"]
original, edit = evidence["runs"][3:]
assert original["phi"] is None and edit["phi"] == 294
before, after = (
    [score(row["logits"], k) for row, k in zip(run["items"], key)] for run in (original, edit)
)
delta = [b - a for a, b in zip(before, after)]
bad = [i for i, a in enumerate(before) if a < 0]
examples = []
diamond = json.loads((LIB / "gpqa-scores.json").read_text())
_, diamond_key = dataset()
assert digest(bytes(diamond_key)) == evidence["setup"]["banks"]["diamond"]["targets"]
panel = []
for bank, n in PANEL:
    if bank == "main":
        margins = [before[n - 1], after[n - 1]]
    else:
        margins = [
            score(run["items"][n - 1]["logits"], diamond_key[n - 1])
            for run in (diamond["runs"][0], evidence["runs"][0])
        ]
    panel.append(dict(split=bank, id=n, margins=margins))
for group in [bad, [i for i, a in enumerate(before) if a > 0]]:
    i = min(group, key=lambda i: abs(before[i]))
    examples.append(dict(id=i + 1, before=before[i], after=after[i]))
report = dict(
    source=digest(SCORES.read_bytes()),
    diamondSource=digest((LIB / "gpqa-scores.json").read_bytes()),
    panel=panel,
    errors=len(bad),
    closer=sum(delta[i] > 0 for i in bad),
    gap=median(abs(before[i]) for i in bad),
    shift=median(abs(delta[i]) for i in bad),
    near=sum(abs(before[i]) < 0.1 for i in bad),
    examples=examples,
    labels=[
        dict(letter=l, n=key.count(k), improved=sum(v > 0 for v, j in zip(delta, key) if j == k))
        for k, l in enumerate(LETTERS)
    ],
)
(LIB / "margin-detail.json").write_text(json.dumps(report, indent=2) + "\n")
