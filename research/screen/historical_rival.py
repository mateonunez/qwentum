"""Historical rival distillation. Offline only, no runner, model writes or verifier."""

import json
import sys
from hashlib import sha256
from pathlib import Path

import numpy as np

from research.screen.ceilings import archive_tokens
from research.screen.future_weights import quantized

ROOT = Path(__file__).resolve().parents[2]
GRID = [0, 64, 128, 256, 512]
REPORTS = {
    "short": "public/dimension-h33-v1.json",
    "long": "public/dimension-gpqa-focus-v1.json",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    return sha256((ROOT / path).read_bytes()).hexdigest()


def read(path):
    return json.loads((ROOT / path).read_bytes())


def center(x):
    return x - x.mean(axis=-1, keepdims=True)


def restore(points, slot):
    """The archive dropped one slot and stored differences to it. Remove the common offset."""
    gaps = np.array([p["gaps"] for p in points], dtype=float)
    require(
        gaps.shape == (6, 3) and np.isfinite(gaps).all() and slot in range(4),
        "Bad probes",
    )
    return center(np.insert(-gaps, slot, 0.0, axis=1))


def rank(scores):
    require(
        len(scores) == len(set(scores)) == 4 and np.isfinite(scores).all(),
        "Ambiguous order",
    )
    return np.argsort(-scores).tolist()


def rival(scores, winner):
    return next(i for i in rank(scores) if i != winner)


def complement(winner, second, cheap):
    """If the two alternatives agree, retain the terminal runner-up."""
    require(
        {winner, second, cheap} <= set(range(4)) and winner not in (second, cheap),
        "Bad options",
    )
    if second == cheap:
        return second
    return (set(range(4)) - {winner, second, cheap}).pop()


def fit(states, targets, native):
    """Dual ridge around the decoded head. One training example per leading index."""
    x = states.reshape(-1, native.shape[1])
    y = targets.reshape(len(x), 4)
    gram = x @ x.T
    penalty = np.trace(gram) / len(x)
    require(penalty > 0 and np.isfinite(penalty), "Degenerate state")
    residual = y - center(x @ native.T)
    delta = np.linalg.solve(gram + np.eye(len(x)) * penalty, residual).T @ x
    # A separate readout protects the entire original decode.
    return np.stack([quantized(w) for w in native + delta])


def predict(states, teacher, native, held):
    """Never use the held-out teacher during estimation, including for the negative controls."""
    train = np.arange(len(states)) != held
    x, y = states[train], teacher[train]
    current = states[held]
    result = {"native": native @ current.mean(0), "last": native @ current[-1]}
    for name, inputs, targets, state in (
        ("P104", x, y, current.mean(0)),
        ("P105", x[:, -1], y.mean(1), current[-1]),
    ):
        for suffix, labels in (("", targets), ("Shift", np.roll(targets, 1, axis=0))):
            result[name + suffix] = fit(inputs, labels, native) @ state
    return result


def screen(states, forced, native, slots):
    """Final forced scores condition the diagnostic. They never enter a student weight."""
    history = forced[:, :-1]
    require(
        states.shape[:2] == history.shape[:2]
        and len(slots) == len(states)
        and history.shape[-1] == 4,
        "Mismatched traces",
    )
    records = []
    for i, label in enumerate(slots):
        scores = predict(states, history, native, i)
        target = history[i].mean(0)
        final = forced[i, -1]
        winner, second = rank(final)[:2]
        teacher = rival(target, winner)
        alternatives = {k: rival(z, winner) for k, z in scores.items()}
        fourth = complement(winner, second, alternatives["native"])
        alternatives.update(
            top2=second,
            P106=fourth,
            teacher=teacher,
            P107=complement(winner, alternatives["last"], alternatives["native"]),
        )
        records.append(
            {
                "group": "dev-" + str(i + 1),
                "discarded": teacher != second,
                "matches": {k: v == teacher for k, v in alternatives.items()},
                "covered": {k: label in (winner, v) for k, v in alternatives.items()},
                "allWinners": {
                    "P107": sum(
                        complement(
                            w, rival(scores["last"], w), rival(scores["native"], w)
                        )
                        == rival(target, w)
                        for w in range(4)
                    ),
                    **{
                        k: sum(rival(z, w) == rival(target, w) for w in range(4))
                        for k, z in scores.items()
                    },
                },
            }
        )
    return records


def certificate(common, order):
    """Min of two signed margins. These observations belong only to the teacher."""
    require(np.isfinite([common, order]).all(), "Missing verification margin")
    return common - abs(order)


def diagnostics(panel):
    """Post-hoc proxy using the archived forced runner-up and native history on matched replays."""
    arms = {a["name"]: a["rows"] for a in panel["arms"]}
    require(
        panel["status"] == "complete" and len(set(panel["ids"])) == panel["n"],
        "Incomplete panel",
    )
    rows = arms["H33.1"]
    require(len(rows) == panel["n"], "Missing H33 observations")
    result = []
    for q, row, quick, two in zip(
        panel["ids"], rows, arms["H33.4"], arms["H33-Top2"], strict=True
    ):
        require(
            row
            and quick
            and two
            and all(
                row[k] == quick[k] == two[k]
                for k in ("sequence", "baseChoice", "baseStatus", "eligible")
            ),
            "Inconsistent replay",
        )
        if not row["eligible"]:
            continue
        m = row["memory"]
        if m["winner"] != row["baseChoice"]:
            continue
        require(
            m["cheap"] == quick["challenger"]
            and m["second"] == two["challenger"]
            and m["rival"] == row["challenger"],
            "Mismatched policies",
        )
        pred = complement(m["winner"], m["second"], m["cheap"])
        teach = m["rival"]
        common, order = (row["verification"][k] for k in ("common", "order"))
        margin = certificate(common, order)
        require(
            row["choice"] == (teach if margin > 0 else row["baseChoice"]), "Bad switch"
        )
        result.append(
            {
                "group": f"E{q}",
                "teacherMean": common,
                "teacherMin": margin,
                "requests": row["requests"],
                "disagree": m["second"] != m["cheap"],
                "top2": m["second"] == teach,
                "native": m["cheap"] == teach,
                "P106": pred == teach,
                "fix": row["baseStatus"] == "wrong" and row["status"] == "correct",
                "loss": row["baseStatus"] == "correct" and row["status"] != "correct",
                "baseCorrect": row["baseStatus"] == "correct",
                "switched": row["baseChoice"] != row["choice"],
            }
        )
    return {
        "n": len(rows),
        "eligible": sum(r["eligible"] for r in rows),
        "exposed": [f"E{i}" for i in panel["ids"]],
        "teacherRequests": sum(r["requests"] for r in rows),
        "teacherExtraInput": sum(r["extraInput"] for r in rows),
        "comparisons": result,
    }


def development():
    archive, _ = archive_tokens()
    cache = ROOT / ".bench-cache"
    require((cache / "gpqa.zip").is_file(), "Local development archive required")
    sys.path.insert(0, str(ROOT / "benchmark"))
    from efficiency import GGUF, bank, decode, ids, read_row

    plan = read("benchmark/h33-plan-v1.json")
    data = read("public/trajectories.json")
    arm = data["arms"][0]
    dev = read("public/efficiency.json")["arms"][0]
    prompts, slots = bank("dev")
    require(
        len(prompts) == len(slots) == 6 and list(ids) == plan["letters"],
        "Unexpected slots",
    )
    require(
        sha256(json.dumps(prompts).encode()).hexdigest() == dev["prompt"]
        and sha256(bytes(slots)).hexdigest() == dev["keys"],
        "Invalid development order",
    )
    require(
        data["promptSha256"] == read("public/high.json")["promptSha256"]
        and data["items"] == read("public/high.json")["items"],
        "Prompt mismatch",
    )
    require(
        arm["phi"] is None
        and arm["sha256"] == dev["config"]["matrix"]
        and data["status"] == "complete",
        "Wrong arm",
    )
    probes = []
    for row, original, slot in zip(arm["rows"], dev["rows"], slots, strict=True):
        end = row["end"]
        require(
            end == original["reasoning"]
            and end > GRID[-1]
            and [p["t"] for p in row["points"]] == GRID + [end],
            "Unaligned checkpoint",
        )
        probes.append(restore(row["points"], slot))
    path = (
        cache
        / "unified-c118a61078edc636b3ddadbed653fc375c470c7dcbe0630e9dc0708c0c7564a9/dense.npz"
    )
    with np.load(path, allow_pickle=False) as dense:
        require(
            dense["h"].shape == (6, 513, 2048)
            and dense["relative"] < 0.02
            and dense["error"] < 0.15,
            "Bad reconstruction",
        )
        states = dense["h"][:, GRID]
    raw = [read_row(GGUF, i) for i in ids]
    weights = np.stack([decode(r).ravel() for r in raw])
    head_digest = sha256(b"".join(raw)).hexdigest()
    require(
        head_digest
        == "12f00b8314458c63a57e328bf26e7d6e935e1ca1b1ecfd726de701461a66fc96",
        "Unrecognized output weights",
    )
    return (
        archive,
        head_digest,
        screen(states, np.array(probes), weights, slots),
    )


def audit():
    archive, weights, dev = development()
    paths = [
        "research/screen/historical_rival.py",
        "research/screen/future_weights.py",
        "research/screen/ceilings.py",
        "benchmark/h33-plan-v1.json",
        "benchmark/h33_lane.py",
        "benchmark/h33.py",
        "benchmark/efficiency.py",
        "benchmark/unified_fit.py",
        "public/efficiency.json",
        "public/high.json",
        "public/trajectories.json",
        *REPORTS.values(),
    ]
    return {
        "family": "historical-rival-v1",
        "split": "development",
        "archive": archive,
        "head": weights,
        "sources": {name: digest(name) for name in paths},
        "grid": GRID,
        "newModelRequests": 0,
        "teacherOnly": ["P108"],
        "proxyOnly": ["P106"],
        "requiresTerminalRunnerUp": ["top2", "P106"],
        "proxyWinner": "archived-forced",
        "fit": ["P104", "P105"],
        "readoutBytes": 4 * (2048 // 32) * 34,
        "macsPerReadout": 4 * 2048,
        "search": [
            "native",
            "last",
            "P104",
            "P104Shift",
            "P105",
            "P105Shift",
            "top2",
            "P106",
            "P107",
            "P108.mean",
            "P108.min",
        ],
        "nativeTimeMs": None,
        "studentGrades": None,
        "development": dev,
        "diagnostic": {
            name: diagnostics(read(path)["panels"][0]) for name, path in REPORTS.items()
        },
    }


if __name__ == "__main__":
    print(json.dumps(audit(), indent=2, allow_nan=False))
