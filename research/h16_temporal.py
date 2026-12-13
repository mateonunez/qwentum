"""Offline H16.4 and H16.5. No registration, model writes or inference."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "benchmark"))
import numpy as np
from short_h16 import development, refinements, HASHES, TARGETS
from short_margins import certificate, quantize, SCALES
from ultima_diagnostics import solve_prefix, first_hit
from efficiency import digest
import json


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-12)


EXPECTED = {
    "H16.4": "a6ed38b3b5c474153825bfb0d530e07dc5f973c359d8d344ec3c8cd0a2c35175",
    "H16.5": "57aa26f035448d78a94302ba93960d16d08f1774af6efc2b80376a174b236783",
}
INFO = {
    "H16.4": {
        "title": ["Valore di continuare", "Value of continuing"],
        "help": [
            "Usa i cambi di correttezza tra checkpoint di sviluppo per orientare la riga di chiusura di H16.1.",
            "Use correctness changes between development checkpoints to steer the H16.1 stop row.",
        ],
        "rule": "r = y(t) − y(next) · direction = u",
    },
    "H16.5": {
        "title": ["Direzione in ingresso", "Incoming direction"],
        "help": [
            "Combina posizione e moto dei percorsi di sviluppo in una sola riga statica Q8. Durante la generazione non legge la velocità.",
            "Combine development position and motion in a single static Q8 row. No velocity readout during generation.",
        ],
        "rule": "direction = unit(u + unit(v − u(u·v)))",
    },
}


def candidates(h, g, mask, labels, times, base, indices):
    y = np.array(
        [
            [
                int(
                    next(
                        r["status"]
                        for r in labels
                        if r["question"] == i and r["t"] == t
                    )
                    == "correct"
                )
                for t in times
            ]
            for i in indices
        ]
    )
    # Positive labels favor stopping, negative labels favor deferral.
    gain = y[:, :-1] - y[:, 1:]
    now = np.stack([h[:, t - 16 : t].mean(1) for t in times[:-1]], axis=1)
    prev = np.stack([h[:, t - 32 : t - 16].mean(1) for t in times[:-1]], axis=1)
    pos, vel = unit(now), unit(now - prev)

    def axis(z):
        return unit(np.einsum("ij,ijk->k", gain, z - z.mean(0)))

    u = axis(pos)
    v = axis(vel)
    orth = unit(v - (v @ u) * u)
    for name, direction in [("H16.4", u), ("H16.5", unit(u + orth))]:
        start = base + 0.10 * np.linalg.norm(base) * direction
        delta = start + solve_prefix(h, g + h @ start, mask, 1.0)
        yield name, delta


def build():
    h, g, c, d0, mask, _, labels, times = development()
    times = sorted(times)
    assert times == [80, 128, 192, 256, 384, 512]
    base = dict(refinements(h, g, mask, d0))["H16.1"]
    base_row = quantize(c, base)[0]
    assert digest(base_row) == HASHES["H16.1"]
    rows = {}
    audit = {}
    for name, delta in candidates(h, g, mask, labels, times, base, range(len(h))):
        row, stats = certificate(h, g, c, delta, TARGETS, SCALES)
        if digest(row) != EXPECTED[name] or stats["norm"] > 0.419861223:
            raise ValueError(f"{name} changed or exceeded the H29 budget")
        rows[name] = row
        actual = quantize(c, delta)[1]
        stats["hash"] = digest(row)
        stats["distanceFromH161"] = round(
            float(np.linalg.norm(actual - quantize(c, base)[1])), 8
        )
        audit[name] = stats
    assert len({base_row, *rows.values()}) == 3
    return rows, audit


def folds():
    results = []
    h, g, c, d0, mask, _, labels, times = development()
    for test in range(6):
        hold = h[test]
        margin = g[test]
        train = np.arange(len(h)) != test
        H, G, M = h[train], g[train], mask[train]
        b = dict(refinements(H, G, M, solve_prefix(H, G, M, 1.0)))["H16.1"]
        hits = []
        variants = dict(
            candidates(H, G, M, labels, sorted(times), b, np.flatnonzero(train))
        )
        for delta in [b, *variants.values()]:
            x = margin + hold @ quantize(c, delta)[1]
            hits.append(first_hit(x))
        results.append(hits)
    return results


if __name__ == "__main__":
    audit = build()[1]
    diagnostic = folds()
    print(json.dumps({"audit": audit, "heldOutFirstStop": diagnostic}, indent=2))
