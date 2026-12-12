"""Reproduce the 512-token forecast, with a full period search inside each permutation."""

import json
from itertools import permutations

import numpy as np
from spectral import GAMMA, LIB, LIVE, save

TIMES = np.array([0, 64, 128, 256, 512])
PERIODS = np.arange(128, 1025)


def predict(angles, history, ridge=1.0):
    # Constant term with no penalty, unit ridge on all harmonic coefficients.
    waves = np.concatenate((np.ones((*angles.shape[:-1], 1)), np.cos(angles), np.sin(angles)), axis=-1)
    w = waves[:, :-1]
    wt = w.swapaxes(1, 2)
    penalty = np.eye(w.shape[-1]) * ridge
    penalty[0, 0] = 0
    return (waves[:, -1:] @ np.linalg.solve(wt @ w + penalty, wt))[:, 0] @ history.T


def stats(pred, targets):
    return {
        "mae": float(np.abs(pred - targets).mean()),
        "sign": int((np.sign(pred) == np.sign(targets)).sum()),
    }


def search(pred, targets):
    errors = np.abs(pred - targets)
    top = (errors.sum(axis=1, keepdims=True) - errors).argmin(axis=0)
    return pred[top, np.arange(len(targets))], PERIODS[top].tolist()


def check(values, permutation=False):
    x = values[:, :-1]
    y = values[:, -1]
    baseline = stats(x[:, -1], y)
    time = (2 * np.pi * TIMES[None, :] / PERIODS[:, None])[:, :, None]
    pred = predict(time, x)
    chosen, periods = search(pred, y)
    metric = stats(chosen, y)
    result = {
        "last": baseline,
        "mean": stats(x.mean(axis=1), y),
        "periods": periods,
        "time": metric,
        "riemann": stats(predict(np.log1p(TIMES)[None, :, None] * np.array(GAMMA), x)[0], y),
        "fixed315": stats(pred[315 - 128], y),
    }
    if permutation:
        improvement = baseline["mae"] - metric["mae"]
        wins = 0
        for perm in permutations(y):
            targets = np.array(perm)
            fitted, _ = search(pred, targets)
            wins += int(
                stats(x[:, -1], targets)["mae"] - stats(fitted, targets)["mae"] >= improvement - 1e-12
            )
        result["permutationsAtLeastAsGood"] = wins
        result["lowerPenalty"] = stats(search(predict(time, x, 0.1), y)[0], y)
    return result


if __name__ == "__main__":
    d = json.loads(LIVE.with_name("trajectories.json").read_text())
    output = []
    for i, arm in enumerate(d["arms"]):
        matched = [row for row in arm["rows"] if [p["t"] for p in row["points"][:5]] == TIMES.tolist()]
        values = np.array([[p["margin"] for p in row["points"][:5]] for row in matched])
        output.append({"phi": arm["phi"], "n": len(matched), **check(values, i == 0)})
    print(output[0])
    save(LIB / "period.json", output)
