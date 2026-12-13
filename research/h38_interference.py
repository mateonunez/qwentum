"""Static prompt-conditioned CLOSE edits. Offline only, using development traces."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from research.h31_temporal import (
    development,
    solve_prefix,
    prefix_signs,
    TARGETS,
    CAP,
    certificate,
    SCALES,
    quantize,
    digest,
)
from efficiency import decode
from short_coupling import LIB, read
from ultima_methods import minimum_edit
import numpy as np
import h52


def donors(h, g, c, labels):
    good = [r for r in labels if r["status"] in ("correct", "wrong")]
    ij = tuple(np.array([r[k] for r in good]) for k in ("question", "t"))
    s = np.array([1 if r["status"] == "correct" else -1 for r in good])
    edit = minimum_edit(h[ij], g[ij], s, 1.0, max_steps=15000)[0]
    base = h52.variants()
    coef = read(LIB / "ultima-cycles.json")["geometry"]["models"][-1]["coef"]
    geom = np.array(coef) @ np.stack(
        [decode(base[i][2]).ravel() - c for i in [1, 5, 3]]
    )
    return [quantize(c, x) for x in [edit, geom]]


from short_protected import protect, ROW_HASH


def unit(x):
    return x / np.linalg.norm(x)


def proposals(h, g, mask, b, u, v):
    H = h[:, 0]
    risk = H @ (u - b)
    z = np.tanh((risk - risk.mean()) / max(risk.std(), 1e-10))
    fast, slow = unit(u), unit(v)
    mid = (fast + slow) / 2
    contrast = (slow - fast) / 2
    gate = np.linalg.lstsq(H, z * (H @ contrast), rcond=1e-10)[0]
    for name, k in [("H38-C", 0), ("H38.1", 1), ("H38.2", -1)]:
        start = b + 0.10 * np.linalg.norm(b) * unit(mid + k * gate)
        yield name, protect(h, g, mask, start, 0.55)


from short_margins import HASHES

EXPECTED = {
    "H38-C": "003a90259f7589f4de84da73e384e1c83b11533388077292663deb7100a4b620",
    "H38.1": "c94f041f8c9bf4a69ef6ae31696f34df2ecf736b6be8d8d4dd31338b5c7d782c",
    "H38.2": "f21a48d767afadfa176af9d23fa21d1230a1b3ab33541bae5930fa9ab5cde335",
}
INFO = {
    "H38-C": dict(
        title=["Miscela fissa", "Fixed mixture"],
        help=[
            "Combina in parti uguali le direzioni normalizzate di H7.2 e H7-3D sulla base protetta di H31.",
            "Mix unit H7.2 and H7-3D directions equally with H31 and apply the same protection.",
        ],
        rule="k = 0",
    ),
    "H38.1": dict(
        title=["Interferenza iniziale", "Initial interference"],
        help=[
            "In sviluppo, se H7.2 spinge molto verso la chiusura rispetto a H31, favorisce H7-3D. Una riga fissa approssima questo effetto.",
            "During fitting, favor H7-3D when H7.2 pushes strongly toward stopping relative to H31. A fixed row approximates this effect.",
        ],
        rule="k = +1",
    ),
    "H38.2": dict(
        title=["Interferenza inversa", "Reversed interference"],
        help=[
            "Inverte il segnale iniziale per verificare se conta il verso della correzione.",
            "Reverse the prompt signal to test whether the sign of the correction matters.",
        ],
        rule="k = −1",
    ),
}


def inputs():
    h, g, c, _, _, _, labels, _ = development()
    mask = prefix_signs(TARGETS, 513)
    b = solve_prefix(h, g, mask, 1.0)
    (a, u), (d, v) = donors(h, g, c, labels)
    frozen = {
        r["name"]: r["row"] for r in read(LIB / "unified-weights.json")["configs"]
    }
    if [
        digest(a),
        digest(d),
        digest(quantize(c, b)[0]),
        digest(quantize(c, protect(h, g, mask, b, 0.55))[0]),
    ] != [frozen["H7.2"], frozen["H7-3D"], HASHES["H31"], ROW_HASH]:
        raise ValueError("Donor changed")
    return h, g, c, mask, b, u, v


def build():
    h, g, c, m, b, u, v = inputs()
    rows, audit = {}, {}
    for name, x in proposals(h, g, m, b, u, v):
        row, a = certificate(h, g, c, x, TARGETS, SCALES)
        if digest(row) != EXPECTED[name] or np.linalg.norm(quantize(c, x)[1]) > CAP:
            raise ValueError("H38 drift")
        rows[name] = row
        audit[name] = dict(
            a,
            hash=digest(row),
            shiftAtStart=(h[:, 0] @ (quantize(c, x)[1] - quantize(c, b)[1]))
            .round(6)
            .tolist(),
        )
    return rows, audit


def sensitivity():
    # Only omit the prompt from the interaction fit. Keep donors and constraints frozen.
    h, g, c, m, b, u, v = inputs()
    H = h[:, 0]
    out = []
    for i in range(len(h)):
        train = np.delete(H, i, axis=0)
        r = train @ (u - b)
        z = np.tanh((r - r.mean()) / r.std())
        mid = (unit(v) + unit(u)) / 2
        contrast = (unit(v) - unit(u)) / 2
        gate = np.linalg.lstsq(train, z * (train @ contrast), rcond=1e-10)[0]
        shifts = []
        for k in [0, 1, -1]:
            start = b + 0.10 * np.linalg.norm(b) * unit(mid + k * gate)
            y = quantize(c, protect(h, g, m, start, 0.55))[1]
            shifts.append(float(H[i] @ y))
        target = float(
            np.tanh((H[i] @ (u - b) - r.mean()) / r.std()) * (H[i] @ contrast)
        )
        out.append(
            [
                round(target, 6),
                round(shifts[1] - shifts[0], 6),
                round(shifts[2] - shifts[0], 6),
            ]
        )
    return out


if __name__ == "__main__":
    print(json.dumps({"audit": build()[1], "omittedPrompt": sensitivity()}))
