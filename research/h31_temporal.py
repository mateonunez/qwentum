"""Reproduce the H31 time edits offline using only six development prefixes."""

import json
import sys
from itertools import product
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from research.h16_temporal import (
    candidates,
    development,
    certificate,
    quantize,
    SCALES,
    first_hit,
    solve_prefix,
    digest,
)
from ultima_diagnostics import prefix_signs
from short_protected import ROW_HASH
from short_margins import HASHES
import numpy as np

TARGETS = [128, 80, 192, 512, 512, None]
CAP = 0.419861223
EXPECTED = {
    "H31.2": "76214862e4d5f1560b384178cdfa4792720702f3ae5b549cdc08b9a25c85b343",
    "H31.3": "32b3ff0786723d5a76a816d9e7b32dc919940854c65924458f8bed3bcc3d0d6d",
    "H31.4": "863104248ffb89f3c66b9df09bef414b1ebf8bf62185b32f50d510aaca3a72f3",
}
INFO = {
    "H31.2": dict(
        title=["Valore dell’attesa", "Value of waiting"],
        help=[
            "Orienta H31 con i cambi di correttezza tra checkpoint di sviluppo. Mantiene gli stessi punti di chiusura.",
            "Steer H31 using changes in development correctness while preserving its target stops.",
        ],
        rule="r = y(t) − y(next)  ·  Σ t = 1,424",
    ),
    "H31.3": dict(
        title=["Moto in ingresso", "Incoming motion"],
        help=[
            "Aggiunge a H31.2 il moto tra due finestre di sviluppo. La riga resta fissa in generazione.",
            "Add motion between two development windows to the H31.2 direction. The row stays fixed during generation.",
        ],
        rule="unit(u + unit(v − u(u·v)))",
    ),
    "H31.4": dict(
        title=["Conferma al secondo punto", "Second checkpoint confirmation"],
        help=[
            "Se possibile richiede due checkpoint corretti consecutivi in sviluppo e usa il secondo. Non controlla le risposte durante la generazione.",
            "When possible, require consecutive correct development checkpoints and use the second. No online grading.",
        ],
        rule="y(prev) y(t) = 1 when available  ·  Σ t = 1,472",
    ),
}


def confirmed(h, g, c, labels, times):
    choices = []
    for i in range(len(h)):
        good = {
            r["t"]
            for r in labels
            if r["question"] == i and r["status"] == "correct" and r["t"] in times
        }
        pairs = [b for a, b in zip(times, times[1:]) if a in good and b in good]
        choices.append(pairs or sorted(good) or [None])

    def cost(ts):
        return sum(t if t is not None else g.shape[1] for t in ts)

    best = None
    for ts in sorted(product(*choices), key=cost):
        if best and cost(ts) > cost(best[0]):
            break
        x = solve_prefix(h, g, prefix_signs(ts, g.shape[1]), 1.0)
        norm = float(np.linalg.norm(quantize(c, x)[1]))
        if norm > CAP:
            continue
        try:
            certificate(h, g, c, x, list(ts), SCALES)
        except ValueError:
            continue
        if best is None or norm < best[1]:
            best = (list(ts), norm, x)
    if not best:
        raise ValueError("No confirmed schedule")
    return best[0], best[2]


def build():
    h, g, c, _, _, _, labels, times = development()
    times = sorted(times)
    assert times == [80, 128, 192, 256, 384, 512]
    mask = prefix_signs(TARGETS, g.shape[1])
    base = solve_prefix(h, g, mask, 1.0)
    control, decoded = quantize(c, base)
    assert digest(control) == HASHES["H31"]
    edits = {
        name: (TARGETS, x)
        for name, (_, x) in zip(
            ["H31.2", "H31.3"],
            candidates(h, g, mask, labels, times, base, range(len(h))),
            strict=True,
        )
    }
    edits["H31.4"] = confirmed(h, g, c, labels, times)
    rows, audit = {}, {}
    for name, (targets, x) in edits.items():
        row, a = certificate(h, g, c, x, targets, SCALES)
        actual = quantize(c, x)[1]
        if digest(row) != EXPECTED[name] or np.linalg.norm(actual) > CAP:
            raise ValueError(name + " drift")
        rows[name] = row
        audit[name] = dict(
            a,
            hash=digest(row),
            distanceFromH31=round(float(np.linalg.norm(actual - decoded)), 8),
        )
    assert len({HASHES["H31"], ROW_HASH, *EXPECTED.values()}) == 5
    return rows, audit


def folds():
    h, g, c, _, _, _, labels, times = development()
    result = []
    for i in range(len(h)):
        keep = np.flatnonzero(np.arange(len(h)) != i)
        H, G = h[keep], g[keep]
        m = prefix_signs(TARGETS, g.shape[1])[keep]
        b = solve_prefix(H, G, m, 1.0)
        z = prefix_signs([128, 192, 128, 512, 512, None], g.shape[1])[keep]
        xs = [
            b,
            *(x for _, x in candidates(H, G, m, labels, sorted(times), b, keep)),
            solve_prefix(H, G, z, 1.0),
        ]
        result.append([first_hit(g[i] + h[i] @ quantize(c, x)[1]) for x in xs])
    return result


if __name__ == "__main__":
    print(json.dumps({"audit": build()[1], "heldOutFirstStop": folds()}))
