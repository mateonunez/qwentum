"""Offline geometry only. Read archived probes and three GGUF rows. Never start the engine."""

import json

import numpy as np
from dimensions import PERIODS, TARGET, replay, solution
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

OUT = LIB / "h5-geometry.json"
LEVELS = [0, 1, 2, 4, 8, 16, 24, 32, 64, 80, 88]


def audit():
    saved = json.loads((LIB / "dimensions.json").read_text())
    _, raw = replay()
    by_period = {r["period"]: r for r in saved if r["dimension"] == 3}
    for period, record in by_period.items():
        assert digest(raw[3, period]) == record["hash"]
    arms = {a["tag"]: a for a in json.loads(REPORT.read_text())["arms"]}
    control = arms["stop-calibration"]
    items = json.loads((REPORT.parent / "high.json").read_text())["items"]
    assert items[2]["split"] == "diamond" and items[2]["id"] == 66
    points = []
    for item, row in zip(items, control["rows"], strict=True):
        probes = row["probes"][:4]
        assert [p["mode"] for p in probes] == ["start", "early", "middle", "late"]
        points.extend({**p, "question": item["split"].title() + " " + str(item["id"])} for p in probes)
    assert len(points) == 24
    z = np.array([[p["close"], p["opening"], p["end"]] for p in points])
    rival = np.array([p["rival"] for p in points])
    original = z[:, 0] - rival
    anchors = [8, 11]
    assert [points[i]["t"] for i in anchors] == [0, 686]
    w = np.stack([decode(read_row(GGUF, t)).ravel() for t in (CLOSE, OPEN, END)])
    assert digest(read_row(GGUF, CLOSE)) == control["config"]["row"]
    states = np.linalg.solve(w @ w.T, z.T).T @ w
    assert np.allclose(states @ w.T, z)
    center = np.array(by_period[None]["coeff"])
    free = np.array(by_period[315]["coeff"]) - center
    m = center @ w - w[0]
    v = free @ w
    assert abs(m @ v) < 1e-10
    assert np.allclose(z[anchors] @ free, 0)
    assert np.allclose(z[anchors] @ center - z[anchors, 0], TARGET)
    normalized = []
    for period in PERIODS:
        row = np.array(by_period[period]["coeff"])
        # Match the edit norm, leaving only two possible directions on this line.
        scale = (row - center) @ free / (free @ free)
        assert np.allclose(row, center + scale * free, rtol=0, atol=1e-10)
        displacement = (row - center) @ w
        matched = center @ w + displacement * np.linalg.norm(v) / np.linalg.norm(displacement)
        encoded = encode(matched.reshape(64, 32))
        assert encoded == raw[3, 315 if scale > 0 else "mirror"]
        normalized.append({"period": period, "scale": float(scale), "matchedHash": digest(encoded)})

    # Keep both anchors when checking dependence on the two interior samples.
    h = states[anchors[0] : anchors[1] + 1]
    times = np.array([points[i]["t"] for i in range(anchors[0], anchors[1] + 1)])
    dropped = []
    for omit in (1, 2):
        keep = np.arange(4) != omit
        hashes = []
        for period in PERIODS:
            change = solution(h[keep], times[keep], period)
            assert np.allclose(h[[0, -1]] @ change, TARGET)
            hashes.append(digest(encode((w[0] + change).reshape(64, 32))))
        dropped.append({"omitted": int(times[omit]), "hashes": hashes})

    # Alternative time weights for the same four irregular observations.
    widths = np.diff(times)
    weights = (np.r_[0, widths] + np.r_[widths, 0]) / 2
    centered = h - np.average(h, axis=0, weights=weights)
    for record in normalized:
        wave = (weights * np.exp(-2j * np.pi * times / record["period"])) @ centered
        plane = np.column_stack([wave.real, wave.imag])
        alternative = plane @ np.linalg.solve(h[[0, -1]] @ plane, TARGET)
        coefficient = (alternative - m) @ v / (v @ v)
        assert np.allclose(alternative, m + coefficient * v)
        record["trapezoidScale"] = float(coefficient)

    def changes(gaps):
        return np.flatnonzero((original > 0) != (gaps > 0)).tolist()

    def sample(scale):
        weights = (center + scale * free) @ w
        encoded = encode(weights.reshape(64, 32))
        actual = decode(encoded).ravel() - w[0]
        shift = z @ (center + scale * free) - z[:, 0]
        projected = states @ actual
        return {
            "scale": scale,
            "norm": float(np.linalg.norm(weights - w[0])),
            "q8Norm": float(np.linalg.norm(actual)),
            "hash": digest(encoded),
            "flips": changes(original + shift),
            "projectedQ8Flips": changes(original + projected),
            "projectedQ8Anchors": projected[anchors].tolist(),
            "maxAnchorError": float(np.max(np.abs(projected[anchors] - TARGET))),
            "maxProbeError": float(np.max(np.abs(projected - shift))),
        }

    base = z @ center - rival
    slope = z @ free
    assert not changes(base)
    crossings = [(float(-b / s), i) for i, (b, s) in enumerate(zip(base, slope)) if abs(s) > 1e-10]
    first = {}
    for sign, label in [(1, "positive"), (-1, "negative")]:
        scale, i = min((pair for pair in crossings if pair[0] * sign > 0), key=lambda x: abs(x[0]))
        first[label] = {"scale": scale, "index": i, "closes": bool(original[i] < 0)}

    calibration = []
    for tag in ("stop-half", "stop-scale"):
        arm = arms[tag]
        assert (
            arm["prompt"] == control["prompt"] and arm["config"]["matrix"] == control["config"]["matrix"]
        )
        config = arm["config"]
        a = config["a"]
        shift = (config["gain"] - 1) * z[:, 0] if "gain" in config else a * (z[:, 0] - z[:, 1])
        actual = [
            r["reasoning"] - c["reasoning"] for r, c in zip(arm["rows"], control["rows"], strict=True)
        ]
        calibration.append({"tag": tag, "flips": changes(original + shift), "reasoningDelta": actual})

    return {
        "periods": normalized,
        "leaveOneOut": dropped,
        "freeSquaredFraction": float(v @ v / ((m + v) @ (m + v))),
        "first": first,
        "probes": [
            {
                "question": p["question"],
                "token": p["t"],
                "original": float(original[i]),
                "center": float(base[i]),
                "slope": float(slope[i]),
            }
            for i, p in enumerate(points)
        ],
        "controls": calibration,
        "pairs": [{"plus": sample(x), "minus": sample(-x)} for x in LEVELS],
    }


if __name__ == "__main__":
    OUT.write_text(json.dumps(audit(), indent=2, allow_nan=False) + "\n")
