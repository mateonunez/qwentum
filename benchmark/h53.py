"""Stage four comparison panels offline. Only --run starts calibration and generation."""

import argparse
import json

import numpy as np
import spectral
from confirmation import (
    CACHE,
    CONTEXT,
    LIB,
    LIVE,
    SETTINGS,
    configuration,
    digest,
    evaluate,
    guard,
    now,
    prepare,
    save,
)
from confirmation_followup import stamp, summary, verify
from confirmation_tasks import transfer
from dimensions import TARGET, solution
from efficiency import decode, encode

PLAN = LIB / "h53-plan.json"
PROBE = LIB / "h53-projection.json"
NAMES = ["original", "h1", "h2", "min", "H4-A", "H4-B", "H4-C", "H4-D", "H5.3-A", "H5.3-B", "H5.3-C"]


def prepare_panel():
    parent, prompts, keys = prepare()
    previous = json.loads((LIB / "confirmation-long-plan.json").read_text())
    assert previous["parent"] == stamp(parent) and previous["budget"] == 4096
    ids = previous["ids"]
    assert ids == sorted(set(ids))
    selected = [prompts[q - parent["start"]] for q in ids]
    answers = [keys[q - parent["start"]] for q in ids]
    assert digest(json.dumps(selected).encode()) == previous["prompts"]
    assert digest(bytes(answers)) == previous["targets"]
    start = ids.index(29)
    selected, answers = selected[start:], answers[start:]
    assert all(len(p) + previous["budget"] <= CONTEXT for p in selected)
    spectral_plan, dev, _, _, _ = spectral.freeze()
    assert not set(map(tuple, dev)).intersection(map(tuple, selected))
    controls = [configuration(**s) for s in SETTINGS]
    assert [v[0] for v in controls] == parent["configs"]
    assert spectral_plan["control"] == controls[0][0]
    draft = {
        "status": "prepared",
        "source": stamp(previous),
        "ids": ids[start:],
        "budget": previous["budget"],
        "prompts": digest(json.dumps(selected).encode()),
        "targets": digest(bytes(answers)),
        "reference": ["original", "h1", "h2"],
        "controls": parent["configs"],
        "spectral": {
            "calibration": stamp(spectral_plan),
            "names": ["H4-" + band for band in spectral_plan["spectralBands"]],
            "status": "pending_calibration",
        },
        "names": NAMES,
        "archived": ["H5 315", "H5 Mirror"],
        "overlap": [29],
    }
    tp, tk = transfer()
    ref = json.loads((LIB / "confirmation-transfer-plan.json").read_text())
    assert digest(json.dumps(tp).encode()) == ref["prompts"] and digest(bytes(tk)) == ref["targets"]
    inputs = [
        ("short", list(range(13, 27)), 1024, prompts[:14], keys[:14]),
        ("long", draft["ids"], 4096, selected, answers),
        ("math", list(range(1, 9)), 1024, tp[:8], tk[:8]),
        ("python", list(range(1, 9)), 1024, tp[8:], tk[8:]),
    ]
    seen = set(map(tuple, dev))
    draft["lanes"] = []
    for i, (name, indices, budget, p, k) in enumerate(inputs):
        assert len(indices) == len(k) == len(p)
        assert all(len(q) + budget <= CONTEXT for q in p)
        assert seen.isdisjoint(map(tuple, p))
        seen.update(map(tuple, p))
        # Integer indices also handle the eleventh arm. Reverse and rotate per panel.
        order = np.roll(np.arange(len(NAMES))[:: 1 if i % 2 == 0 else -1], 3 * i).tolist()
        draft["lanes"].append(
            {
                "name": name,
                "ids": indices,
                "budget": budget,
                "prompts": digest(json.dumps(p).encode()),
                "targets": digest(bytes(k)),
                "order": order,
            }
        )
    draft["criteria"] = {
        **parent["criteria"],
        "maxNewWrongNet": 0,
        "independentConfirmationRequired": True,
    }
    return draft, inputs, controls


def calibrate_h4(draft, controls):
    """Call under the benchmark lock only when starting the new comparison.

    Reuse the six development trajectories and skip the separate 12-item pilot.
    No selected Extended prompt or answer participates in the fit.
    """
    plan, dev, keys, _, _ = spectral.freeze()
    assert stamp(plan) == draft["spectral"]["calibration"]
    report = {
        "plan": stamp(plan),
        "control": plan["control"],
        "limits": plan["limits"],
        "status": "starting",
        "phase": "probe",
        "done": 0,
        "total": len(dev) * len(spectral.GRID),
        "grid": spectral.GRID,
        "arms": [],
        "updated": now(),
    }
    save(spectral.PROGRESS, report)
    try:
        fitted, results, zero, checks = spectral.fit(*spectral.collect(report, dev, keys))
        variants = with_h4(draft, controls, fitted)
        report.update(
            status="complete",
            phase="fit",
            done=report["total"],
            arms=results,
            zeroRMSE=zero,
            secondaryRMSE=checks,
            configs=[v[0] for v in fitted],
            updated=now(),
        )
        save(spectral.PROGRESS, report)
        return variants
    except BaseException:
        report.update(status="interrupted", updated=now())
        save(spectral.PROGRESS, report)
        raise


def with_h4(draft, controls, fitted):
    """Attach the four fitted H4 rows once, preserving the original and both legacy controls."""
    assert [v[0] for v in controls] == draft["controls"]
    assert fitted[0][0] == controls[0][0]
    assert [v[0]["name"] for v in fitted[1:]] == draft["spectral"]["names"]
    variants = [*controls, *fitted[1:]]
    assert len({spec["row"] for spec, _, _ in variants}) == len(variants)
    for spec, matrix, row in variants:
        assert digest(matrix) == spec["matrix"] == controls[0][0]["matrix"]
        assert digest(row) == spec["row"]
    return variants


def protected_rows():
    calibration = json.loads(LIVE.with_name("dimension-probe.json").read_text())
    assert calibration["status"] == "complete" and calibration["disagreements"] == 0
    with np.load(CACHE / "diamond66-h5.npz") as f:
        assert str(f["parent"]) == stamp(json.loads((LIB / "dimension-plan.json").read_text()))
        h = f["h"]
    assert h.shape == (687, 2048)
    base = np.array(calibration["originalMargins"])
    assert np.flatnonzero(base > 0).tolist() == [686]
    original, matrix, row = configuration()
    assert original["row"] == calibration["base"]["row"]
    c = decode(row).ravel()
    t = np.arange(len(h))
    m = solution(h, t, None)
    v = m - solution(h, t, 315)
    # 16 generated tokens, plus the initial state and the final constraint.
    basis = h[np.r_[0:17, 686]]
    protected = v - basis.T @ np.linalg.solve(basis @ basis.T, basis @ v)
    protected *= np.linalg.norm(v) / np.linalg.norm(protected)
    assert np.max(np.abs(basis @ protected)) < 1e-8
    assert np.allclose(h[[0, -1]] @ m, TARGET)

    def row_at(alpha, direction):
        return encode((c + m + alpha * direction).reshape(64, 32))

    def trace(encoded):
        delta = decode(encoded).ravel() - c
        margin = base + h @ delta
        hit = np.flatnonzero(margin > 0)
        first = int(hit[0]) if hit.size else None
        return {
            "row": digest(encoded),
            "stop": first,
            "maxBefore134": float(margin[:134].max()),
            "at134": float(margin[134]),
            "norm": float(np.linalg.norm(delta)),
            "q8Leak": float(np.abs(basis @ (delta - m)).max()),
            "margins": margin[: first + 1 if first is not None else len(h)].round(6).tolist(),
        }

    rows = []
    for name, alpha in zip(["min", *NAMES[-3:]], [0, 2, -2, 1]):
        encoded = row_at(alpha, protected)
        rows.append(
            ({"name": name, "matrix": original["matrix"], "row": digest(encoded)}, matrix, encoded)
        )
    old = json.loads((LIB / "h52-main-plan.json").read_text())
    assert rows[0][0]["row"] == old["configs"][3]["row"]
    assert [digest(row_at(a, v)) for a in [-1, 1]] == [s["row"] for s in old["configs"][4:]]
    sweep = [
        {"scale": a, "raw": trace(row_at(a, v)), "protected": trace(row_at(a, protected))}
        for a in [1, 1.25, 1.87, 1.95, 2, -2]
    ]
    return rows, {
        "source": calibration["plan"],
        "protected": [*range(17), 686],
        "maxResidual": float(np.abs(basis @ protected).max()),
        "sweep": sweep,
    }


def stage():
    draft, inputs, controls = prepare_panel()
    rows, projection = protected_rows()
    draft["protectedRows"] = [v[0] for v in rows]
    draft["projection"] = stamp(projection)
    for path, artifact in [(PROBE, projection), (PLAN, draft)]:
        if path.exists():
            assert json.loads(path.read_text()) == artifact, f"Changed input: {path.name}"
        else:
            save(path, artifact)
    return draft, inputs, controls, rows


def judge(report, criteria):
    stats = summary(report, criteria)["arms"]
    wrong = stats[0]["outcomes"].get("wrong", 0)
    for i, s in enumerate(stats):
        # The primary decision rule uses the requested point thresholds.
        s["tokenIntervalPositive"] = s["tokenCI"][0] > 0
        s["wrongDelta"] = s["outcomes"].get("wrong", 0) - wrong
        s["passed"] = (
            None
            if i == 0
            else (
                len(s["losses"]) <= criteria["maxLosses"]
                and s["wrongDelta"] <= criteria["maxNewWrongNet"]
                and 100 * s["tokens"] <= (100 - criteria["minTokenSavings"]) * stats[0]["tokens"]
                and 100 * s["timeMs"] <= (100 - criteria["minTimeSavings"]) * stats[0]["timeMs"]
            )
        )
    return stats


def comparison_arms(draft, controls, rows):
    fitted = calibrate_h4(draft, controls)
    arms = controls + [rows[0]] + fitted[len(controls) :] + rows[1:]
    assert len(arms) == len(NAMES) == len({a[0]["row"] for a in arms})
    assert [s["name"] for s, _, _ in arms[3:]] == NAMES[3:]
    return arms


def scored_subset(measured, excluded):
    indices = [i for i, q in enumerate(measured["ids"]) if q not in excluded]
    assert len(indices) + len(excluded) == measured["n"] and indices
    return {
        **measured,
        "n": len(indices),
        "ids": [measured["ids"][i] for i in indices],
        "arms": [{**a, "rows": [a["rows"][i] for i in indices]} for a in measured["arms"]],
    }


def evaluate_lanes(draft, inputs, arms, prefix):
    assert len(arms) == len(draft["names"]) == len({a[0]["row"] for a in arms})
    assert [s["name"] for s, _, _ in arms[3:]] == draft["names"][3:]
    for lane, (name, ids, budget, p, k) in zip(draft["lanes"], inputs, strict=True):
        assert (lane["name"], lane["ids"], lane["budget"]) == (name, ids, budget)
        assert digest(json.dumps(p).encode()) == lane["prompts"] and digest(bytes(k)) == lane["targets"]
        spec = {**lane, "parent": stamp(draft), "configs": [a[0] for a in arms]}
        path = LIVE.with_name(f"dimension-{prefix}-{name}.json")
        evaluate(
            path, spec, p, k, [(list(range(len(k))), lane["order"])], f"{prefix}-{name}", arms.__getitem__
        )
        measured = verify(spec, path, k)
        scored = scored_subset(measured, lane.get("calibration", []))
        measured["scoredIds"] = scored["ids"]
        measured["audit"] = judge(scored, draft["criteria"])
        save(path, measured)


def run_lanes():
    draft, inputs, controls, rows = stage()
    evaluate_lanes(draft, inputs, comparison_arms(draft, controls, rows), "h53")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--run", action="store_true", help="Calibrate H4 and run all four panels")
    args = parser.parse_args()
    if args.run:
        with guard():
            run_lanes()
    else:
        plan, *_ = stage()
        print(
            "Prepared without inference", [(a["name"], len(a["ids"]), a["budget"]) for a in plan["lanes"]]
        )
