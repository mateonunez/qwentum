"""Six frozen arms on the original confirmation sets. Never start the transfer queue."""

import json
import tempfile
from pathlib import Path

import numpy as np
from confirmation import (
    CACHE,
    CLOSE,
    CONTEXT,
    LIB,
    LIVE,
    SETTINGS,
    configuration,
    digest,
    execute,
    guard,
    measure,
    now,
    patched,
    prepare,
    save,
)
from confirmation_followup import stamp, summary, verify
from dimensions import solution
from efficiency import OPEN, decode, encode
from spectral import N, output_basis

NAMES = ["original", "h1", "h2", "min", "315", "mirror"]
# Each arm occupies each position once and follows every other arm once.
ORDERS = ["".join(str((v + i) % 6) for v in [0, 1, 5, 2, 4, 3]) for i in range(6)]


def load(path):
    return json.loads(path.read_text())


def variants():
    arms = [configuration(**s) for s in SETTINGS]
    base, matrix, row = arms[0]
    plan = load(LIB / "h5-probe-plan.json")
    assert base["row"] == plan["original"]
    with np.load(CACHE / "diamond66-h5.npz") as data:
        assert str(data["parent"]) == plan["parent"] == stamp(load(LIB / "dimension-plan.json"))
        h = data["h"]
    assert h.shape == (687, 2048)
    t = np.arange(len(h))
    m = solution(h, t, None)
    d = solution(h, t, 315)
    original = decode(row).ravel()
    for name, delta in zip(NAMES[3:], [m, d, 2 * m - d]):
        encoded = encode((original + delta).reshape(64, 32))
        arms.append(({"name": name, "matrix": base["matrix"], "row": digest(encoded)}, matrix, encoded))
    assert [a[0]["row"] for a in arms[4:]] == [f["row"] for f in plan["forecasts"]]
    assert len({a[0]["row"] for a in arms}) == 6
    return arms


def panels(arms):
    parent, p, k = prepare()
    long = load(LIB / "confirmation-long-plan.json")
    assert long["parent"] == stamp(parent)
    old = verify(parent, LIVE, k)
    selected = long["ids"]
    assert (
        selected == load(LIVE.with_name("confirmation-audit.json"))["discordant"] and len(selected) == 24
    )
    result = []
    for name, source, ids in [("main", parent, old["ids"]), ("long", long, selected)]:
        path = LIVE.with_name(f"dimension-h52-{name}.json")
        prompts = [p[i - 13] for i in ids]
        keys = [k[i - 13] for i in ids]
        assert (
            digest(json.dumps(prompts).encode()) == source["prompts"]
            and digest(bytes(keys)) == source["targets"]
        )
        plan = {
            "parent": stamp(source),
            "calibration": stamp(load(LIB / "h5-probe-plan.json")),
            "ids": ids,
            "budget": source["budget"],
            "names": NAMES,
            "configs": [a[0] for a in arms],
            "orders": ORDERS,
            "blockSize": len(ids) // 6,
            "criteria": parent["criteria"] if name == "main" else None,
            "analysis": "Paired outcomes by arm vs original. Compare 315 with mirror, minimum norm, H1 and H2. The selected 4096 panel is descriptive only. No parameter tuning.",
        }
        lock = LIB / f"h52-{name}-plan.json"
        if not lock.exists():
            save(lock, {"frozen": now(), **plan})
        frozen = load(lock)
        assert all(frozen[key] == v for key, v in plan.items())
        if not path.exists():
            save(
                path,
                {
                    "plan": stamp(frozen),
                    "status": "queued",
                    "updated": now(),
                    "n": len(ids),
                    "ids": ids,
                    "budget": plan["budget"],
                    "arms": [{"config": a[0], "rows": [None] * len(ids)} for a in arms],
                    "runs": [],
                    "forecasts": [None] * len(ids),
                },
            )
        report = load(path)
        assert report["plan"] == stamp(frozen)
        result.append((name, path, frozen, report, prompts, keys))
    return result


def scored(panel, arms, b, i):
    name, path, plan, report, prompts, keys = panel
    size = plan["blockSize"]
    report.update(phase="score", block=b, order=ORDERS[b])
    indices = list(range(b * size, (b + 1) * size))
    measure(
        report,
        path,
        prompts,
        keys,
        i,
        indices,
        f"h52-{name}-{b}-{i}",
        arms.__getitem__,
        check_prefix=True,
    )


def projection(arms):
    # Apply the output least-squares inverse to six rows once, outside inference.
    w, _ = output_basis()
    rows = np.stack([decode(a[2]).ravel() for a in arms])
    return np.ascontiguousarray(w @ np.linalg.solve(w.T @ w, rows.T))


def trace_path(name, b):
    return LIVE.with_name(f"dimension-h52-{name}-block-{b}.json")


def replay(panel, arms, b, weights):
    name, path, plan, report, prompts, _keys = panel
    size = plan["blockSize"]
    indices = [i for i in range(size * b, size * (b + 1)) if report["forecasts"][i] is None]
    if not indices:
        return
    archive = load(LIVE if name == "main" else LIVE.with_name("confirmation-long.json"))
    assert report["ids"] == archive["ids"]

    def publish(i, count):
        report.update(
            status="running",
            phase="forecast",
            active=None,
            block=b,
            item=i,
            generated=count,
            updated=now(),
        )
        save(path, report)

    publish(indices[0], 0)
    trajectory = []

    def requests():
        for i in indices:
            trajectory.clear()
            publish(i, 0)
            prefix = []
            assert prompts[i][-1] == OPEN
            for _ in range(plan["budget"]):
                yield prompts[i] + prefix
                token = trajectory[-1][0]
                if token in (CLOSE, 248046, 248044):
                    break
                prefix.append(token)
            tokens = [v[0] for v in trajectory]
            z = np.stack([v[1] for v in trajectory])
            shifts = np.stack([v[2] for v in trajectory])
            reference = archive["arms"][0]["rows"][i]
            end = tokens[-1]
            close = len(tokens) - 1 if end == CLOSE else None
            reason = len(tokens) - int(end in (CLOSE, 248046, 248044))
            err = max(v[3] for v in trajectory)
            valid = bool(
                initial
                and err < 0.15
                and reason == reference["reasoning"]
                and np.flatnonzero(z[:, 0] > 0).tolist() == ([] if close is None else [close])
            )
            predictions = []
            traces = []
            for j in range(len(arms)):
                hit = np.flatnonzero(z[:, j] > 0)
                stop = int(hit[0]) if len(hit) else None
                length = stop + 1 if stop is not None else len(z)
                t = int(z[:length, j].argmax()) if stop is None else stop
                predictions.append(
                    {
                        "stop": stop,
                        "peak": t,
                        "margin": float(z[t, j]),
                        "shift": float(shifts[t, j]),
                        "prefix": digest(
                            json.dumps(tokens[: stop if stop is not None else reason]).encode()
                        ),
                    }
                )
                traces.append(np.round(z[:length, j], 5).tolist())
            q = plan["ids"][i]
            store = trace_path(name, b)
            block = load(store) if store.exists() else {}
            if block.get("plan") != report["plan"]:
                block = {"plan": report["plan"], "series": {}}
            block["series"][str(q)] = traces if valid else []
            save(store, block)
            report["forecasts"][i] = {
                "valid": valid,
                "n": len(tokens),
                "maxCloseError": err,
                "predictions": predictions,
                "finished": now(),
            }
            publish(i, len(tokens))
            print(name, "trace", q, valid, reason, [v["stop"] for v in predictions], flush=True)

    initial = False

    def capture(_, values, timing):
        nonlocal initial
        i = report["item"]
        if not trajectory:
            ref = archive["arms"][0]["rows"][i]
            initial = (
                digest(values[:CLOSE].tobytes() + values[CLOSE + 1 :].tobytes()) == ref["others"]
                and float(values[CLOSE]) == ref["stopLogit"]
            )
        projected = values[:N] @ weights
        shifts = projected - projected[0]
        rival = float(max(values[:CLOSE].max(), values[CLOSE + 1 :].max()))
        gap = float(values[CLOSE]) - rival
        trajectory.append(
            (int(values.argmax()), gap + shifts, shifts, float(abs(projected[0] - values[CLOSE])))
        )
        if len(trajectory) % 256 == 0:
            publish(i, len(trajectory))

    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        target = Path(folder) / "arm.gguf"
        patched(target, arms[0][1])
        execute(
            target,
            requests(),
            f"h52-trace-{name}-{b}",
            None,
            context=CONTEXT,
            limit=1,
            on_sample=capture,
            replay_from=OPEN,
            replay_start=lambda: not trajectory,
        )


def audit(panel):
    name, path, plan, report, _prompts, keys = panel
    assert all(all(a["rows"]) for a in report["arms"])
    assert all(report["forecasts"])
    report.update(status="complete", phase="done", item=None, active=None, generated=0, updated=now())
    # Check before publishing a completed snapshot.
    check = CACHE / f"h52-{name}-check.json"
    save(check, report)
    verify(plan, check, keys)
    check.unlink()
    criteria = load(LIB / "confirmation-plan.json")["criteria"]
    stats = summary(report, criteria)
    if name == "long":
        stats.pop("criteria")
        for s in stats["arms"]:
            s.pop("passed")
    report["audit"] = stats["arms"]
    report["comparisons"] = {}
    for i in [1, 2, 3, 5]:
        pair = {**report, "arms": [report["arms"][i], report["arms"][4]]}
        difference = summary(pair, criteria)["arms"][1]
        difference.pop("passed")
        report["comparisons"][NAMES[i]] = difference
    save(path, report)


def run(*, panel_name=None):
    arms = variants()
    tasks = panels(arms)
    weights = projection(arms)
    for panel in tasks:
        name, path, plan, report, _prompts, keys = panel
        if panel_name is not None and name != panel_name:
            continue
        if report["status"] == "paused":
            if panel_name != name:
                continue
            report.pop("pausedAt", None)
        if report["status"] == "complete":
            verify(plan, path, keys)
            continue
        try:
            for b, order in enumerate(ORDERS):
                if b == 0:
                    scored(panel, arms, b, 0)
                replay(panel, arms, b, weights)
                for i in order:
                    scored(panel, arms, b, int(i))
            audit(panel)
        except BaseException:
            report.update(status="interrupted", updated=now())
            save(path, report)
            raise


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--panel", choices=("main", "long"), help="Run only this panel, resuming it if paused")
    args = parser.parse_args()
    with guard():
        run(panel_name=args.panel)
