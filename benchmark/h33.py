"""Offline H33 coverage and the key-blind decision rule for the separate H33.1 pilot."""

import json
from hashlib import sha256
from math import exp, isfinite
from pathlib import Path
from statistics import fmean

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "benchmark/h33-screen.json"
GRID = [0, 64, 128, 256, 512, 1024]


def candidates(history):
    """All four logits must use one ordering throughout. Last observation is terminal."""
    if not history or any(len(z) != 4 or not all(map(isfinite, z)) for z in history):
        raise ValueError("Expected finite four-way probes")
    top = sorted(range(4), key=lambda i: (-history[-1][i], i))
    winner, second = top[:2]
    if len(history) == 1:
        return winner, second, second
    means = [fmean(z[i] for z in history[:-1]) for i in range(4)]
    challenger = min(top[1:], key=lambda i: (-means[i], i))
    return winner, second, challenger


def verify(winner, challenger, forward, reverse):
    """Input logits in displayed slot order for two otherwise identical independent checks."""
    if winner == challenger or len(forward) != 2 or len(reverse) != 2:
        raise ValueError("Need distinct candidates and two paired checks")
    plus, minus = forward[1] - forward[0], reverse[0] - reverse[1]
    if not all(map(isfinite, (plus, minus))):
        raise ValueError("Incomplete verification")
    return dict(answer=challenger if min(plus, minus) > 0 else winner,
                common=(plus + minus) / 2, order=(plus - minus) / 2)


def screen(row):
    points = row["points"]
    if [p["t"] for p in points] != sorted({min(x, row["end"]) for x in GRID}):
        raise ValueError("Mismatched checkpoints")
    # trajectory.py stores z_key - z_other. Restore relative logits with a consistent anonymous
    # order, and require the scored candidates to be invariant under all key positions.
    outcomes = set()
    for label in range(4):
        history = []
        for point in points:
            z = [-g for g in point["gaps"]]
            z.insert(label, 0.0)
            history.append(z)
        winner, second, challenger = candidates(history)
        outcomes.add((winner == label, label in (winner, second), label in (winner, challenger)))
    if len(outcomes) != 1:
        raise ValueError("Ambiguous score under relabeling")
    return outcomes.pop()


def totals(rows):
    return [sum(col) for col in zip(*rows, strict=True)]


def audit():
    path = ROOT / "public/trajectories.json"
    d = json.loads(path.read_bytes())
    if d["grid"] != GRID or d["status"] != "complete" or len(d["arms"]) != 5:
        raise ValueError("Unexpected archive")
    rows = [r for a in d["arms"] for r in a["rows"]]
    groups = []
    for i, item in enumerate(d["items"]):
        scores = [screen(a["rows"][i]) for a in d["arms"]]
        groups.append(dict(name=item["split"].title() + " " + str(item["id"]), counts=totals(scores),
                           gains=sum(c and not b for _, b, c in scores),
                           losses=sum(b and not c for _, b, c in scores)))
    i85 = next(i for i, g in enumerate(groups) if g["name"] == "Main 85")
    original = next(a for a in d["arms"] if a["phi"] is None)
    curve = []
    for p in original["rows"][i85]["points"]:
        weights = [1., *(exp(-gap) for gap in p["gaps"])]
        curve.append([p["t"], round(100 / sum(weights), 8), round(100 * max(weights[1:]) / sum(weights), 8)])
    other = json.loads((ROOT / "public/efficiency.json").read_bytes())
    phase = next(a for a in other["arms"] if a["tag"] == "early-band" and a["config"]["phi"] == 100)
    intermediate = [p for r in rows for p in r["points"][:-1]]
    return dict(source=sha256(path.read_bytes()).hexdigest(), n=len(rows), groups=groups,
                coverage=totals(map(screen, rows)), without85=totals(g["counts"] for g in groups if g != groups[i85]),
                phase100=totals(map(screen, phase["rows"])), main85=curve, probes=len(intermediate),
                probeSeconds=round(sum(p["ms"] for p in intermediate) / 1000, 3),
                generationSeconds=round(sum(r["generationMs"] for r in rows) / 1000, 3))


if __name__ == "__main__":
    result = audit()
    if OUT.exists() and json.loads(OUT.read_text()) != result:
        raise ValueError("Archive changed, review before replacing the screen")
    if not OUT.exists():
        OUT.write_text(json.dumps(result, indent=2) + "\n")
    print(result)
