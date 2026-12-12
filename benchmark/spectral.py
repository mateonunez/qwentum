"""H4. Estimate hidden states from reserved output logits and fit static spectral edits."""

import json
import tempfile
from pathlib import Path

import numpy as np
from confirmation import (
    CACHE,
    CLOSE,
    CONTEXT,
    GGUF,
    LIB,
    LIVE,
    bank,
    configuration,
    digest,
    evaluate,
    execute,
    guard,
    now,
    patched,
    read_row,
    save,
    warm,
)
from confirmation_followup import stamp, verify
from efficiency import OPEN, REPORT, ROW, START, decode, encode
from phases import ids

LOCK = LIB / "spectral-plan.json"
PROGRESS = LIVE.with_name("spectral.json")
RUN = LIVE.with_name("spectral-test.json")
# Positive ordinates, https://mathworld.wolfram.com/RiemannZetaFunctionZeros.html
GAMMA = [14.134725, 21.022040, 25.010858]
SEED = 74111
GRID = [0] + np.rint(np.expm1(np.linspace(np.log(17), np.log(513), 35))).astype(int).tolist()
BANDS = "ABCD"
N = 6144
CHECK = 512
RATE = 0.01


def freeze():
    p, k = bank("dev")
    tp, tk = bank("0-12")
    assert len(set(map(tuple, p + tp))) == 18
    assert len(set(GRID)) == len(GRID) and max(np.diff(np.log1p(GRID[1:]))) < np.pi / max(GAMMA)
    dev = json.loads(REPORT.read_text())["arms"][0]
    assert dev["prompt"] == digest(json.dumps(p).encode()) and dev["keys"] == digest(bytes(k))
    pilot = json.loads((LIB / "efficiency-plan-0-12.json").read_text())
    assert pilot["prompt"] == digest(json.dumps(tp).encode()) and pilot["keys"] == digest(bytes(tk))
    plan = {
        "dev": dev["prompt"],
        "test": pilot["prompt"],
        "keys": pilot["keys"],
        "control": configuration()[0],
        "budget": 1024,
        "grid": GRID,
        "spectralBands": list(BANDS),
        "riemann": GAMMA,
        "seed": SEED,
        "parameterCount": 6,
        "ridgeFraction": RATE,
        "order": "03142",
        "fitRows": N,
        "checkRows": CHECK,
        "limits": {"maxRelativeError": 0.02, "maxStopError": 0.15},
        "target": "-1 through t=16 or when the correct letter margin after an independent close is <=0.5. +2 above 2, otherwise 0.",
        "adaptive": "Greedy three-peak search on the native stop margin of training trajectories, within the same band. Refit in every fold.",
        "prediction": "Leave one entire development trajectory out. Compare Q8 state-projection RMSE with the zero edit and each other.",
        "generation": "Fresh control plus four static Q8 rows on the 12 prior pilot questions. Compare reasoning tokens, losses, fixes and new wrong answers. Exploratory only.",
    }
    if not LOCK.exists():
        save(LOCK, {"frozen": now(), **plan})
    locked = json.loads(LOCK.read_text())
    assert all(locked[key] == value for key, value in plan.items())
    return locked, p, k, tp, tk


def output_basis():
    with GGUF.open("rb") as f:
        f.seek(START)
        w = decode(f.read(N * ROW)).reshape(N, 2048)
        f.seek(START + 128000 * ROW)
        check = decode(f.read(CHECK * ROW)).reshape(CHECK, 2048)
    return w, check


def probe(report, i, prompt, key, end):
    memory = {}
    observations = []
    budgets = [8]

    def requests():
        memory["mode"] = "generate"
        budgets.append(1024)
        yield prompt
        prefix = memory["prefix"]
        assert len(prefix) == end and len(prefix) >= max(GRID)
        for t in GRID:
            for mode in ("native", "answer"):
                memory["mode"] = mode
                budgets.append(1)
                yield prompt + prefix[:t] + ([CLOSE] if mode == "answer" else [])

    def capture(j, generated, sample, eos, values):
        mode = memory["mode"]
        if mode == "generate":
            memory["prefix"] = generated[: generated.index(CLOSE)] if CLOSE in generated else generated
        elif mode == "native":
            memory["native"] = values.copy()
        else:
            z = memory.pop("native")
            rival = max(z[:CLOSE].max(), z[CLOSE + 1 :].max())
            letters = values[ids].astype(float)
            margin = letters[key] - np.delete(letters, key).max()
            centered = z.astype(float) - float(z.max())
            weights = np.exp(centered)
            entropy = np.log(weights.sum()) - np.dot(weights, centered) / weights.sum()
            observations.append(
                (
                    z[:N].copy(),
                    z[128000 : 128000 + CHECK].copy(),
                    z[CLOSE],
                    z[CLOSE] - rival,
                    margin,
                    z[OPEN],
                    entropy,
                )
            )
            report.update(
                status="running",
                phase="probe",
                done=i * len(GRID) + len(observations),
                updated=now(),
            )
            save(PROGRESS, report)

    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        target = Path(folder) / "arm.gguf"
        patched(target, configuration()[1])
        assert digest(read_row(target, CLOSE)) == report["control"]["row"]
        execute(
            target,
            requests(),
            f"confirm-spectrum-{i}",
            warm,
            context=CONTEXT,
            limit=budgets,
            on_generation=capture,
        )
    assert len(observations) == len(GRID)
    return observations


def collect(report, p, k):
    dev = json.loads(REPORT.read_text())["arms"][0]["rows"]
    w, check = output_basis()
    c = decode(read_row(GGUF, CLOSE)).ravel()
    chunks = []
    for i, prompt in enumerate(p):
        dest = CACHE / f"spectral-{report['plan']}-{i}.npz"
        if not dest.exists():
            observations = probe(report, i, prompt, k[i], dev[i]["reasoning"])
            logits, other, stop, gaps, margins, opening, entropy = map(np.array, zip(*observations))
            # The output head is linear. Fit only the reserved first N rows, excluding C and O.
            h = np.linalg.solve(w.T @ w, w.T @ logits.T).T
            rel = np.linalg.norm(h @ check.T - other, axis=1) / np.linalg.norm(other, axis=1)
            err = np.abs(h @ c - stop)
            tmp = dest.with_suffix(".part.npz")
            unit = h / np.linalg.norm(h, axis=1, keepdims=True)
            cos = (unit[1:] * unit[:-1]).sum(axis=1)
            np.savez(
                tmp,
                h=h,
                gaps=gaps,
                margins=margins,
                rel=rel,
                err=err,
                opening=opening,
                close=stop,
                entropy=entropy,
                cosinePreviousProbe=cos,
            )
            tmp.replace(dest)
        with np.load(dest) as saved:
            chunks.append({name: saved[name] for name in saved.files})
        report["maxRelativeError"] = max(float(z["rel"].max()) for z in chunks)
        report["maxStopError"] = max(float(z["err"].max()) for z in chunks)
        save(PROGRESS, report)
        for key, bound in report["limits"].items():
            assert report[key] <= bound, (key, report[key], bound)
    save(
        LIB / "spectral-signals.json",
        {
            "grid": GRID,
            "traces": [
                {
                    key: z[key].tolist()
                    for key in ["opening", "close", "entropy", "cosinePreviousProbe", "gaps", "margins"]
                }
                for z in chunks
            ],
        },
    )
    return (np.stack([z[key] for z in chunks]) for key in ["h", "gaps", "margins"])


def waves(freq):
    angle = np.outer(np.log1p(GRID), freq)
    return np.column_stack((np.cos(angle), np.sin(angle)))


def frequencies(gaps):
    lo, hi = GAMMA[0], GAMMA[-1]
    rng = np.random.default_rng(SEED)
    random = lo + (np.arange(3) + rng.random(3)) * (hi - lo) / 3
    # Score the reduction in residual energy on the common log-time grid.
    signal = gaps[:, 1:].astype(float).T
    residual = signal - signal.mean(axis=0)
    grid = np.linspace(lo, hi, 151)
    bases = [np.linalg.qr(waves([x])[1:])[0] for x in grid]
    peaks = []
    for _ in range(3):
        scores = [
            np.linalg.norm(q.T @ residual) if all(abs(x - y) > 1.8 for y in peaks) else -1
            for x, q in zip(grid, bases)
        ]
        j = int(np.argmax(scores))
        assert scores[j] >= 0
        peaks.append(float(grid[j]))
        residual -= bases[j] @ (bases[j].T @ residual)
    return [GAMMA, np.linspace(lo, hi, 3).tolist(), random.tolist(), sorted(peaks)]


def solve(h, target, freq, c):
    design = waves(freq)
    # Fit the same six sine and cosine coefficients in every family.
    gram = design.T @ design
    coef = np.linalg.solve(gram + np.eye(6) * RATE * np.trace(gram) / 6, design.T @ target.mean(axis=0))
    predicted = design @ coef
    head, effect = project(h, np.tile(predicted, len(h)), c)
    return head, effect, coef, predicted


def project(h, desired, c):
    x = h.reshape(-1, 2048)
    kernel = x @ x.T
    ridge = RATE * np.trace(kernel) / len(kernel)
    delta = x.T @ np.linalg.solve(kernel + ridge * np.eye(len(kernel)), desired)
    head = encode((c + delta).reshape(64, 32))
    effect = decode(head).ravel() - c
    return head, effect


def controls(h, target, c):
    # Secondary checks only. The 315-token period was proposed on these six questions.
    grid = np.array(GRID, dtype=float)
    dt = np.diff(grid)
    width = (np.r_[0.0, dt] + np.r_[dt, 0.0]) / 2
    kernel = width * np.exp(-2j * np.pi * grid / 315.0)
    estimates = {k: np.empty_like(target) for k in ["constant", "direct", "period315"]}
    for i in range(len(h)):
        train = np.arange(len(h)) != i
        states = h[train]
        y = target[train].ravel()
        estimates["constant"][i] = y.mean()
        _, direct = project(states, y, c)
        estimates["direct"][i] = h[i] @ direct
        # A nonuniform quadrature approximation, centered per trajectory.
        mean = np.average(states, axis=1, weights=width)
        u = kernel @ (states - mean[:, None, :]).mean(axis=0)
        basis = np.column_stack([u.real, u.imag])
        basis /= np.linalg.norm(basis)
        design = states.reshape(-1, 2048) @ basis
        gram = design.T @ design
        coeff = np.linalg.solve(gram + np.eye(2) * RATE * np.trace(gram) / 2, design.T @ y)
        head = encode((c + basis @ coeff).reshape(64, 32))
        estimates["period315"][i] = h[i] @ (decode(head).ravel() - c)
    return {name: float(np.mean((estimate - target) ** 2) ** 0.5) for name, estimate in estimates.items()}


def fit(h, gaps, margins):
    c = decode(read_row(GGUF, CLOSE)).ravel()
    target = np.where((np.array(GRID) <= 16) | (margins <= 0.5), -1.0, np.where(margins > 2.0, 2.0, 0.0))
    predictions = np.empty((4, *target.shape))
    signals = np.empty_like(predictions)
    for i in range(len(h)):
        train = np.arange(len(h)) != i
        for j, freq in enumerate(frequencies(gaps[train])):
            _, effect, _, curve = solve(h[train], target[train], freq, c)
            predictions[j, i] = h[i] @ effect
            signals[j, i] = curve

    def rmse(prediction):
        return float(np.mean((prediction - target) ** 2) ** 0.5)

    results = []
    variants = [configuration()]
    for j, freq in enumerate(frequencies(gaps)):
        head, effect, coef, curve = solve(h, target, freq, c)
        spec = {"name": "H4-" + BANDS[j], "matrix": variants[0][0]["matrix"], "row": digest(head)}
        variants.append((spec, variants[0][1], head))
        results.append(
            {
                "name": spec["name"],
                "freq": freq,
                "coef": coef.tolist(),
                "curve": curve.tolist(),
                "rmse": rmse(predictions[j]),
                "waveRMSE": rmse(signals[j]),
                "relativeNorm": float(np.linalg.norm(effect) / np.linalg.norm(c)),
                "changed": int(np.count_nonzero(effect)),
            }
        )
    assert len({v[0]["row"] for v in variants}) == 5
    return variants, results, rmse(0.0), controls(h, target, c)


def run():
    plan, p, k, tp, tk = freeze()
    report = {
        "plan": stamp(plan),
        "control": plan["control"],
        "limits": plan["limits"],
        "status": "starting",
        "phase": "probe",
        "done": 0,
        "total": len(p) * len(GRID),
        "grid": GRID,
        "arms": [],
        "updated": now(),
    }
    if json.loads(PROGRESS.read_text()).get("status") == "complete":
        return
    save(PROGRESS, report)
    try:
        h, gaps, margins = collect(report, p, k)
        variants, results, zero, checks = fit(h, gaps, margins)
        spec = {
            "parent": stamp(plan),
            "ids": list(range(1, 13)),
            "budget": plan["budget"],
            "configs": [v[0] for v in variants],
        }
        report.update(
            status="running",
            phase="test",
            done=report["total"],
            arms=results,
            zeroRMSE=zero,
            secondaryRMSE=checks,
            configs=spec["configs"],
            updated=now(),
        )
        save(PROGRESS, report)
        evaluate(
            RUN, spec, tp, tk, [(list(range(12)), plan["order"])], "confirm-h4", variants.__getitem__
        )
        measured = verify(spec, RUN, tk)
        pilot = json.loads(REPORT.read_text())["arms"][-3]
        assert pilot["config"] == plan["control"]
        report["controlDifferences"] = [
            j + 1
            for j, (x, y) in enumerate(zip(measured["arms"][0]["rows"], pilot["rows"]))
            if any(x[key] != y[key] for key in ("status", "emitted", "reasoning"))
        ]
        report.update(status="complete", phase="done", updated=now())
        save(PROGRESS, report)
    except BaseException:
        report.update(status="interrupted", updated=now())
        save(PROGRESS, report)
        raise


if __name__ == "__main__":
    with guard():
        run()
