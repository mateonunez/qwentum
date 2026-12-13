"""Last GPQA supplement. Fit only on the six development traces, never on panel answers."""

import numpy as np
import unified as u
from phases import ids, tok
from short_coupling import require
from short_h16 import TARGETS, development, refinements
from short_margins import SCALES, certificate, quantize
from ultima_diagnostics import prefix_signs, solve_prefix


def static_edit(h, gaps, c, d0, mask, labels, fixed):
    """H37: advance stable successes only. Protect all hard prefixes with inequality constraints."""
    easy = [
        i
        for i in range(len(h))
        if all(
            any(r["question"] == i and r["t"] == t and r["status"] == "correct" for r in labels)
            for t in fixed
        )
    ]
    base = next(refinements(h, gaps, mask, d0))[1]
    require(
        u.digest(quantize(c, base)[0])
        == "b4404832798eb7723128c9fd125fdc653794b3ac5a1dd95fd052c2c63b1db046",
        "H16.3",
    )
    candidates = []
    for t in sorted(fixed):
        targets = [min(x, t) if i in easy else x for i, x in enumerate(TARGETS)]
        if targets == TARGETS:
            continue
        signs = prefix_signs(targets, 513)
        # Optimize distance from H16.3 plus an equal L2 penalty. Enforce an additional
        # 0.1 signed margin throughout negative prefixes for the non-stable examples.
        start = base / 2
        adjusted = gaps.copy()
        for i in set(range(len(h))) - set(easy):
            adjusted[i, signs[i] < 0] += 0.1
        delta = start + solve_prefix(h, adjusted + h @ start, signs, 1.0)
        try:
            row, stats = certificate(h, gaps, c, delta, targets, SCALES)
        except ValueError:
            continue
        if stats["norm"] <= 0.419861223:
            candidates.append((sum(x for x in targets if x is not None), stats["norm"], row, stats))
    require(len(candidates) > 0, "H37 has no distinct feasible schedule")
    steps, _, row, audit = min(candidates, key=lambda x: x[:2])
    audit.update(
        stable=easy,
        cost=steps,
        reference=TARGETS,
        bound=0.419861223,
        protectedMargin=1.1,
        row=u.digest(row),
    )
    return row, audit


def rotate(prompt, shift):
    """Move option text, never the question or its instructions. Slot j carries semantic j+shift."""
    text = tok.decode(prompt, skip_special_tokens=False)
    body, end = text.rsplit("\nReply with the letter only.", 1)
    options = []
    for letter in "DCBA":
        body, value = body.rsplit("\n" + letter + ") ", 1)
        options.insert(0, value)
    require(len(set(options)) == 4, "Expected four different choices")
    rotated = "".join("\n" + c + ") " + options[(i + shift) % 4] for i, c in enumerate("ABCD"))
    out = tok.encode(body + rotated + "\nReply with the letter only." + end).ids
    require(out[-1] == u.OPEN and (shift or out == prompt), "Prompt round trip failed")
    return out


def consensus(scores, shifts, initial):
    if len(scores) != 4 or any(z is None for z in scores):
        return initial, None
    semantic = np.array([np.roll(z, s) for z, s in zip(scores, shifts, strict=True)])
    require(semantic.shape == (4, 4) and np.isfinite(semantic).all(), "Bad A-D read")
    mean = semantic.mean(axis=0)
    winner = int(mean.argmax()) if (mean == mean.max()).sum() == 1 else initial
    return winner, mean.tolist()


def signals(states, letters, tokens):
    """Compare two consecutive 32-position windows, with native A-D evidence before the close."""
    assert len(states) == len(tokens) == len(letters) == 64
    norm = states / np.maximum(np.linalg.norm(states, axis=1, keepdims=True), 1e-12)
    similarity = float(np.mean(np.sum(norm[:32] * norm[32:], axis=1)))
    grams = [{tuple(tokens[i : i + 4]) for i in range(j, j + 29)} for j in (0, 32)]
    centered = letters - letters.mean(axis=1, keepdims=True)
    shift = float(np.linalg.norm(centered[:32].mean(axis=0) - centered[32:].mean(axis=0)))
    return similarity, len(grams[0] & grams[1]), shift


def triggered(values, rule):
    similarity, repeated, movement = values
    return similarity >= rule["cosine"] and repeated >= 1 and movement <= rule["movement"]


def methods():
    h, gaps, c, d0, mask, _, labels, fixed = development()
    row, audit = static_edit(h, gaps, c, d0, mask, labels, fixed)
    folder = u.CACHE / ("unified-" + u.stamp([u.load(u.PLAN), u.LIMITS]))
    tokens = np.load(folder / "dense.npz", allow_pickle=False)["seq"].tolist()
    # Restrict the existing least-squares final-state reconstruction to a fixed 64-D sketch.
    rng = np.random.default_rng(74112)
    sketch = rng.normal(size=(2048, 64)) / 8
    w, _ = u.spectral.output_basis()
    projection = w @ np.linalg.solve(w.T @ w, sketch)
    require(np.max(np.abs(w.T @ projection - sketch)) < 1e-6, "Hidden sketch calibration failed")
    observations = []
    for i, trace in enumerate(h):
        for t in fixed:
            window = trace[t - 64 : t]
            observations.append(signals(window @ sketch, window @ w[ids].T, tokens[i][t - 64 : t]))
    rule = dict(
        window=32,
        lag=32,
        ngram=4,
        dimensions=64,
        seed=74112,
        cosine=round(float(np.median([v[0] for v in observations])), 7),
        movement=round(float(np.median([v[2] for v in observations])), 7),
    )
    rule.update(checks=len(observations), triggered=sum(triggered(x, rule) for x in observations))
    return row, audit, projection, rule
