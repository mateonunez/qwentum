"""Reproduce the known Diamond 66 stops before testing spectral edits."""

import json
import tempfile
from pathlib import Path

import numpy as np
from confirmation import LIB, guard
from confirmation_followup import stamp
from dimensions import solution
from efficiency import (
    BUDGET,
    CACHE,
    CLOSE,
    CONTEXT,
    REPORT,
    bank,
    configuration,
    decode,
    digest,
    encode,
    execute,
    patch_head,
    patched,
    strict,
    warm,
)
from phases import ROOT, now, save
from spectral import CHECK, OPEN, N, output_basis


def reference(prompt, key, index):
    name = "h51-original" if index == 0 else "h51-h1"
    archive = json.loads(REPORT.read_text())["arms"][index]
    ref = archive["rows"][2]
    spec, matrix, row = configuration(a=0 if index == 0 else 0.5)
    assert spec == archive["config"]
    record = {}

    def capture(i, ids, timing, eos, z):
        assert digest(z[:CLOSE].tobytes() + z[CLOSE + 1 :].tobytes()) == ref["otherSha256"]
        assert float(z[CLOSE]) == ref["start"]["close"]
        assert ids.index(CLOSE) == ref["reasoning"]
        assert strict(ids, eos, key) == ref["status"] == "correct"
        record.update(stop=ids.index(CLOSE), status="correct", row=spec["row"], ms=timing["totalMs"])
        print(name, record)

    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        path = Path(folder) / "arm.gguf"
        patched(path, matrix)
        if index:
            patch_head(path, row)
        _, answers, _ = execute(
            path, [prompt], name, warm, context=CONTEXT, limit=BUDGET, on_generation=capture
        )
    return answers[0], record


def controls():
    p, k = bank("dev")
    original, base = reference(p[2], k[2], 0)
    h1, edited = reference(p[2], k[2], 2)
    assert h1[: edited["stop"]] == original[: edited["stop"]]
    return original, base, edited


LIVE = ROOT / "public/dimension-probe.json"


def publish(state, **updates):
    state.update(updated=now(), **updates)
    save(LIVE, state)


def extract(prompt, ids, state):
    ref = json.loads(REPORT.read_text())["arms"][0]["rows"][2]
    n = state["total"]
    assert prompt[-1] == OPEN and ids.index(CLOSE) == n - 1
    features = np.empty((n, N + CHECK), dtype=np.float32)
    series = {key: np.empty(n) for key in ("close", "opening", "rival", "entropy")}
    disagreements = []

    def capture(i, z, timing):
        if i == 0:
            assert digest(z[:CLOSE].tobytes() + z[CLOSE + 1 :].tobytes()) == ref["otherSha256"]
            assert float(z[CLOSE]) == ref["start"]["close"]
        if int(z.argmax()) != ids[i]:
            disagreements.append(i)
        features[i, :N] = z[:N]
        features[i, N:] = z[128000 : 128000 + CHECK]
        series["close"][i] = z[CLOSE]
        series["opening"][i] = z[OPEN]
        series["rival"][i] = max(z[:CLOSE].max(), z[CLOSE + 1 :].max())
        centered = z.astype(float) - float(z.max())
        weights = np.exp(centered)
        series["entropy"][i] = np.log(weights.sum()) - np.dot(weights, centered) / weights.sum()
        if i % 16 == 0 or i == n - 1:
            publish(state, count=i + 1, disagreements=len(disagreements))

    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        path = Path(folder) / "arm.gguf"
        patched(path, configuration()[1])
        publish(state, phase="extract")
        execute(
            path,
            (prompt + ids[:i] for i in range(n)),
            "h51-replay",
            None,
            context=CONTEXT,
            limit=1,
            on_sample=capture,
            replay_from=OPEN,
        )
    publish(state, phase="verify")
    return dict(features=features, disagreements=np.asarray(disagreements, dtype=int), **series)


def analyse(data, state):
    w, check = output_basis()
    z = data["features"]
    h = np.linalg.solve(w.T @ w, w.T @ z[:, :N].T).T
    other = z[:, N:]
    rel = np.linalg.norm(h @ check.T - other, axis=1) / np.linalg.norm(other, axis=1)
    original, edited = [decode(configuration(a=a)[2]).ravel() for a in (0, 0.5)]
    err = np.abs(h @ original - data["close"])
    baseline = data["close"] - data["rival"]
    margin = baseline + h @ (edited - original)
    direct = h @ edited - data["rival"]

    def first(x):
        hits = np.flatnonzero(x > 0)
        return int(hits[0]) if hits.size else None

    metrics = {"n": len(h), "maxRelativeError": float(rel.max()), "maxStopError": float(err.max())}
    print(metrics, "baseline", first(baseline), "replay", first(margin), "direct", first(direct))
    publish(state, metrics=metrics)
    assert not len(data["disagreements"]), "replay differs from original"
    assert first(baseline) == state["base"]["stop"] and not np.any(baseline == 0)
    assert rel.max() < 0.02 and err.max() < 0.15, "reconstruction tolerance exceeded"
    predicted = first(margin)
    until = min(state["h1"]["stop"], predicted if predicted is not None else len(h) - 1)
    assert not np.any(margin[: until + 1] == 0), "ambiguous tie"
    print("last two", margin[until - 1 : until + 1], "prior maximum", margin[:until].max())
    plan = json.loads((LIB / "dimension-plan.json").read_text())
    assert plan["control"] == configuration()[0] and plan["anchors"] == [0, len(h) - 1]
    units = h / np.linalg.norm(h, axis=1, keepdims=True)
    save(
        LIB / "dimension-signals.json",
        {
            **{key: data[key].tolist() for key in ["close", "opening", "entropy"]},
            "cosinePreviousToken": (units[1:] * units[:-1]).sum(axis=1).tolist(),
        },
    )
    np.savez(CACHE / "diamond66-h5.npz", h=h, metrics=json.dumps(metrics), parent=stamp(plan))
    publish(
        state,
        status="complete",
        phase="result",
        predicted=predicted,
        direct=first(direct),
        originalMargins=baseline.tolist(),
        h1Margins=margin[: until + 1].tolist(),
    )


def forecast_pair(h, baseline):
    # Compute both forecasts before generating either variant.
    w = decode(configuration()[2]).ravel()
    times = np.arange(len(h))
    center = solution(h, times, None)
    selected = solution(h, times, 315)
    forecasts = []
    rows = []
    for name, d in [("315", selected), ("mirror", 2 * center - selected)]:
        row = encode((w + d).reshape(64, 32))
        rows.append(row)
        delta = decode(row).ravel() - w
        margins = baseline + h @ delta
        hits = np.flatnonzero(margins > 0)
        first = int(hits[0]) if hits.size else None
        forecasts.append(
            {
                "name": name,
                "row": digest(row),
                "norm": float(np.linalg.norm(delta)),
                "predicted": first,
                "margins": margins[: first + 1 if first is not None else len(h)].tolist(),
            }
        )
    return forecasts, rows


def verify_pair(state, ids):
    assert state["predicted"] == state["direct"] == state["h1"]["stop"] and state["disagreements"] == 0
    with np.load(CACHE / "diamond66-h5.npz") as f:
        assert str(f["parent"]) == stamp(json.loads((LIB / "dimension-plan.json").read_text()))
        forecasts, rows = forecast_pair(f["h"], np.array(state["originalMargins"]))
    path = LIB / "h5-probe-plan.json"
    prompts, keys = bank("dev")
    plan = {
        "parent": stamp(json.loads((LIB / "dimension-plan.json").read_text())),
        "prompt": digest(json.dumps(prompts[2]).encode()),
        "original": state["base"]["row"],
        "budget": BUDGET,
        "forecasts": [{k: v for k, v in a.items() if k != "margins"} for a in forecasts],
    }
    if not path.exists():
        save(path, dict(frozen=now(), **plan))
    frozen = json.loads(path.read_text())
    assert all(frozen[k] == v for k, v in plan.items())
    publish(state, phase="pair", status="running", arms=forecasts, plan=stamp(frozen))
    for arm, row in zip(forecasts, rows):

        def capture(i, generated, timing, eos, z, arm=arm):
            ref = json.loads(REPORT.read_text())["arms"][0]["rows"][2]
            assert digest(z[:CLOSE].tobytes() + z[CLOSE + 1 :].tobytes()) == ref["otherSha256"]
            stop = generated.index(CLOSE) if CLOSE in generated else None
            shared = min(stop if stop is not None else len(generated), state["base"]["stop"])
            arm.update(
                stop=stop,
                status=strict(generated, eos, keys[2]),
                prefixMatch=generated[:shared] == ids[:shared],
                ms=timing["totalMs"],
                tokens=len(generated),
                finished=now(),
            )
            print(arm["name"], stop, arm["status"], arm["prefixMatch"])
            publish(state)

        def progress(i, n, arm=arm):
            arm.update(generated=n)
            publish(state)

        with tempfile.TemporaryDirectory(dir=CACHE) as folder:
            target = Path(folder) / "arm.gguf"
            patched(target, configuration()[1])
            patch_head(target, row)
            arm.update(started=now())
            publish(state)
            execute(
                target,
                [prompts[2]],
                "h51-" + arm["name"],
                warm,
                context=CONTEXT,
                limit=BUDGET,
                on_generation=capture,
                on_progress=progress,
            )
    publish(state, status="complete", phase="result")


if __name__ == "__main__":
    with guard():
        state = {"status": "running", "arms": [], "phase": "controls", "count": 0, "total": 687}
        publish(state)
        try:
            ids, base, edited = controls()
            publish(state, base=base, h1=edited, phase="check")
            analyse(extract(bank("dev")[0][2], ids, state), state)
            verify_pair(state, ids)
        except BaseException:
            publish(state, status="interrupted")
            raise
