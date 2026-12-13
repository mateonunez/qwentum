"""Reproduce the Ultima v1 development diagnostics offline. Only JSON goes to stdout."""

import json
from pathlib import Path

import numpy as np
from ultima_methods import minimum_edit

LIB = Path(__file__).resolve().parent
SLACK = 1.05


def first_hit(margins):
    hits = np.flatnonzero(margins > 0)
    return int(hits[0]) if hits.size else None


def first_correct(labels, fixed, n):
    return [
        min((r["t"] for r in labels if r["question"] == i and r["t"] in fixed
             and r["status"] == "correct"), default=None)
        for i in range(n)
    ]


def prefix_signs(targets, length):
    """Zero means out of scope. An absent target protects the entire observed prefix."""
    signs = np.full((len(targets), length), -1, dtype=np.int8)
    for i, t in enumerate(targets):
        if t is not None:
            signs[i, t] = 1
            signs[i, t + 1:] = 0
    return signs


def solve_prefix(h, gaps, signs, epsilon=SLACK):
    """Add up to 15 violated constraints per pass, certifying every included prefix."""
    required = np.flatnonzero(signs)
    active = np.flatnonzero(signs > 0)
    states = h.reshape(-1, h.shape[-1])
    delta = np.zeros(h.shape[-1])
    while True:
        if active.size:
            delta, _ = minimum_edit(
                states[active], gaps.flat[active], signs.flat[active], epsilon, max_steps=15000
            )
        signed = (gaps + h @ delta) * signs
        violated = required[signed.flat[required] < epsilon - 1e-8]
        if not violated.size:
            return delta
        worst = violated[np.argsort(signed.flat[violated], kind="stable")[:15]]
        if np.intersect1d(active, worst).size:
            raise ValueError("Infeasible active constraints")
        active = np.r_[active, worst]


def first_stops(h, gaps, labels, fixed, c, row_hash):
    from efficiency import decode, digest, encode

    def quantize(delta):
        row = encode((c + delta).reshape(-1, 32))
        return digest(row), decode(row).ravel() - c

    points = [r for r in labels if r["status"] in ("correct", "wrong")]
    ij = tuple(np.array([r[k] for r in points]) for k in ("question", "t"))
    signs = np.array([1 if r["status"] == "correct" else -1 for r in points])
    edit, _ = minimum_edit(h[ij], gaps[ij], signs, 1.0, max_steps=15000)
    actual_hash, d72 = quantize(edit)
    if actual_hash != row_hash:
        raise ValueError("Frozen H7.2 Q8 row does not match")
    predicted = gaps + h @ d72
    signed = signs * predicted[ij]

    targets = first_correct(labels, fixed, len(h))
    prefix = prefix_signs(targets, gaps.shape[1])
    _, d73 = quantize(solve_prefix(h, gaps, prefix))
    fitted = gaps + h @ d73
    checked = (prefix * fitted)[prefix != 0]
    held_out = []
    for i in range(len(h)):
        train = prefix.copy()
        train[i] = 0
        _, delta = quantize(solve_prefix(h, gaps, train))
        held_out.append(first_hit(gaps[i] + h[i] @ delta))

    return {
        "targets": targets,
        "h72": {
            "row": actual_hash,
            "constraints": len(points),
            "positive": int((signed > 0).sum()),
            "unitMargin": int((signed >= 1).sum()),
            "norm": round(float(np.linalg.norm(d72)), 6),
            "first": [first_hit(g) for g in predicted],
        },
        "h73": {
            "epsilon": SLACK,
            "constraints": len(checked),
            "positive": int((checked > 0).sum()),
            "minimum": round(float(checked.min()), 6),
            "norm": round(float(np.linalg.norm(d73)), 6),
            "first": [first_hit(g) for g in fitted],
            "heldOut": held_out,
        },
    }


def equal_windows(gaps, labels, fixed):
    from ultima_cycles import spectrum

    answers = {(r["question"], r["t"]): r["status"] for r in labels}
    times = [t for t in fixed if t >= 192]
    pairs = []
    for i, signal in enumerate(gaps):
        rates = {}
        for t in times:
            scan = spectrum(signal[t - 192:t])
            if len(scan) != 113:
                raise ValueError("Unequal lag coverage")
            rates[t] = max(r for _, r in scan)
        high, low = max(rates, key=rates.get), min(rates, key=rates.get)
        if high == low:
            raise ValueError("No distinguishable extreme")
        pairs.append((high, low))
    return {
        "times": times,
        "highCorrect": sum(answers[i, a] == "correct" for i, (a, _) in enumerate(pairs)),
        "lowCorrect": sum(answers[i, b] == "correct" for i, (_, b) in enumerate(pairs)),
        "timeWins": sum(a > b for a, b in pairs),
        "gapWins": sum(bool(gaps[i, a] > gaps[i, b]) for i, (a, b) in enumerate(pairs)),
    }


def spectra(h):
    """Scan both estimators in feature blocks. Omit a whole trajectory per fold."""
    periods = np.arange(16, 129)
    angle = 2 * np.pi * periods[:, None] ** -1.0 * np.arange(512)
    basis = np.concatenate((np.cos(angle), -np.sin(angle)))
    n = len(h)
    coherent = np.zeros((n + 1, len(periods)))
    power = np.zeros_like(coherent)
    for j in range(0, h.shape[-1], 64):
        x = h[:, :512, j:j + 64]
        waves = basis @ (x - x.mean(axis=1, keepdims=True))
        total = waves.sum(axis=0)
        energy = np.square(waves).sum(axis=2)
        for i in range(n + 1):
            summed = total if i == n else total - waves[i]
            squares = energy.sum(axis=0) if i == n else energy.sum(axis=0) - energy[i]
            coherent[i] += np.square(summed).sum(axis=1).reshape(2, -1).sum(axis=0)
            power[i] += squares.reshape(2, -1).sum(axis=0)

    def peak(values):
        # Dividing by the number of questions does not change the peak within a fold.
        peaks = periods[values.argmax(axis=1)].tolist()
        return {"period": peaks[-1], "heldOut": peaks[:-1]}

    return {"coherent": peak(coherent), "power": peak(power)}


def build():
    from confirmation_followup import stamp
    from efficiency import CACHE, CLOSE, GGUF, decode, digest, read_row
    from high import PANEL

    plan = json.loads((LIB / "unified-plan.json").read_text())
    frozen = json.loads((LIB / "unified-weights.json").read_text())
    budget = json.loads((LIB / "unified-budget.json").read_text())
    if stamp(plan) != frozen["plan"] or budget != frozen["profile"]:
        raise ValueError("Unexpected plan or resource profile")
    cache = CACHE / ("unified-" + stamp([plan, budget]))
    audit = frozen["audit"]
    rows = {r["name"]: r["row"] for r in frozen["configs"]}
    labels = json.loads((cache / "labels.json").read_text())
    raw = read_row(GGUF, CLOSE)
    if stamp(labels) != audit["labelDigest"] or digest(raw) != rows["Original"]:
        raise ValueError("Unexpected labels or original row")
    with np.load(cache / "dense.npz", allow_pickle=False) as data:
        h, gaps = data["h"], data["gaps"]
    if h.shape != (6, 513, 2048) or gaps.shape != h.shape[:2] or len(PANEL) != len(h):
        raise ValueError("Unexpected development cache")
    fixed = plan["development"]["forced"]
    stops = first_stops(h, gaps, labels, fixed, decode(raw).ravel(), rows["H7.2"])
    h72 = stops["h72"]
    if (h72["constraints"], h72["positive"], h72["unitMargin"]) != tuple(
        audit["H72"][k] for k in ("constraints", "positive", "satisfied")
    ):
        raise ValueError("Pointwise audit mismatch")
    peaks = spectra(h)
    if peaks["coherent"]["period"] != audit["H12"]["period"]:
        raise ValueError("Coherent spectrum mismatch")
    return {
        "version": 1,
        "plan": frozen["plan"],
        "weights": stamp(frozen["configs"]),
        "labelDigest": audit["labelDigest"],
        "questions": [f"{split.title()} {i}" for split, i in PANEL],
        "fixed": fixed,
        **stops,
        "h11": {**audit["H11"], "lowTimes": [r["t"] for r in labels if r["extreme"] == "low"]},
        "equalWindows": equal_windows(gaps, labels, fixed),
        "spectra": peaks,
    }


if __name__ == "__main__":
    print(json.dumps(build(), indent=2, allow_nan=False))
