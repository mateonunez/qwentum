"""Reproduce the two-anchor spectral construction on Diamond 66."""

import json

import numpy as np
from efficiency import (
    CLOSE,
    END,
    GGUF,
    LIB,
    OPEN,
    REPORT,
    decode,
    digest,
    encode,
    read_row,
)
from phases import save

PERIODS = [200, 300, 315, 330, 500, 700]
TARGET = np.array([-1.0, 2.0])


def solution(states, times, period):
    anchors = states[[0, -1]]
    if period is None:
        return anchors.T @ np.linalg.solve(anchors @ anchors.T, TARGET)
    u = np.exp(-2j * np.pi * times / period) @ (states - states.mean(axis=0))
    plane = np.column_stack([u.real, u.imag])
    return plane @ np.linalg.solve(anchors @ plane, TARGET)


def replay():
    source = json.loads(REPORT.read_text())["arms"][0]["rows"]
    weights = np.stack([decode(read_row(GGUF, t)).ravel() for t in (CLOSE, OPEN, END)])
    z = np.array([[[p[f] for f in ("close", "opening", "end")] for p in r["probes"][:4]] for r in source])
    times = np.array([p["t"] for p in source[2]["probes"][:4]])
    gaps = np.array([[p["close"] - p["rival"] for p in r["probes"][:4]] for r in source])
    records = []
    raw = {}
    for n in (2, 3):
        w = weights[:n]
        gram = w @ w.T
        states = np.linalg.solve(gram, z[2, :, :n].T).T @ w
        assert np.allclose(states @ w.T, z[2, :, :n])
        center = solution(states, times, None)
        for period in [None, *PERIODS, *(["mirror"] if n == 3 else [])]:
            delta = (
                2 * center - solution(states, times, 315)
                if period == "mirror"
                else solution(states, times, period)
            )
            coeff = np.linalg.solve(gram, w @ delta)
            predicted = z[:, :, :n] @ coeff
            assert np.allclose(predicted[2, [0, -1]], TARGET)
            row = encode((weights[0] + delta).reshape(64, 32))
            raw[n, period] = row
            coeff[0] += 1
            records.append(
                {
                    "dimension": n,
                    "period": period,
                    "coeff": coeff.tolist(),
                    "hash": digest(row),
                    "changed": int((decode(row).ravel() != weights[0]).sum()),
                    "main138": predicted[4].tolist(),
                    "flips": int(((gaps > 0) != ((gaps + predicted) > 0)).sum()),
                    "norm": float(np.linalg.norm(delta)),
                    "q8Norm": float(np.linalg.norm(decode(row).ravel() - weights[0])),
                    "anchorQ8": (states[[0, -1]] @ (decode(row).ravel() - weights[0])).tolist(),
                }
            )
    assert len({raw[2, p] for p in PERIODS}) == 1
    assert digest(raw[2, 315]) == json.loads((LIB / "selective.json").read_text())["row"]
    return records, raw


if __name__ == "__main__":
    results, _ = replay()
    save(LIB / "dimensions.json", results)
    for r in results:
        print(
            r["dimension"],
            r["period"],
            r["hash"][:6],
            np.round(r["coeff"], 6),
            r["changed"],
            r["flips"],
            np.round(r["main138"], 3),
        )
