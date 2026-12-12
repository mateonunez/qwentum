"""Reconstruct Ultima from local snapshots. Only --run starts model inference."""

import argparse
import json
from collections import Counter

import h52
import h53
import numpy as np
from confirmation import CACHE, LIB, LIVE, digest, guard, save
from confirmation_followup import stamp, verify
from efficiency import decode, encode
from ultima_methods import minimum_edit

PLAN = LIB / "ultima-plan.json"
EVIDENCE = LIB / "ultima-evidence.json"
FIT = [23, 26]
ALPHA = 0.34955


def read(path):
    return json.loads(path.read_text())


def transitions(keys):
    plan = read(LIB / "confirmation-plan.json")
    data = verify(plan, LIVE, keys)
    assert data["n"] == 84 and data["budget"] == 1024
    return {
        "source": data["plan"],
        "n": data["n"],
        "pairs": [
            dict(
                Counter(
                    a["status"] + "-" + b["status"] for a, b in zip(data["arms"][0]["rows"], v["rows"])
                )
            )
            for v in data["arms"][1:]
        ],
    }


def observations(arms):
    """The H1 and mirror series end at their own first stops. Never extrapolate."""
    events = []
    censored = []
    hashes = {}
    for panel, ids in (("main", list(range(13, 27))), ("long", [29])):
        plan = read(LIB / f"h52-{panel}-plan.json")
        data = read(LIVE.with_name(f"dimension-h52-{panel}.json"))
        source = read(h52.trace_path(panel, 0))
        assert source["plan"] == data["plan"] == stamp(plan)
        assert plan["configs"] == [a[0] for a in arms] and plan["ids"] == data["ids"]
        assert [a["config"] for a in data["arms"]] == plan["configs"]
        hashes[panel] = stamp(source)
        for q in ids:
            i = data["ids"].index(q)
            forecast = data["forecasts"][i]
            assert forecast["valid"]
            series = source["series"][str(q)]
            for j in (0, 1, 5):
                row = data["arms"][j]["rows"][i]
                pred = forecast["predictions"][j]
                assert row["prefix"] == pred["prefix"]
                assert (row["reasoning"] if row["closed"] else None) == pred["stop"]
                assert len(series[j]) == (pred["stop"] + 1 if row["closed"] else forecast["n"])
            h1 = data["arms"][1]["rows"][i]
            if not h1["closed"]:
                censored.append(q)
                continue
            t = h1["reasoning"]
            assert min(len(series[j]) for j in (0, 1, 5)) > t
            original, contrast, mirror = [np.array(series[j][: t + 1]) for j in (0, 1, 5)]
            assert contrast[-1] > 0 and max(contrast[:-1]) < 0
            assert h1["status"] in ("correct", "wrong")
            # Retain all common-prefix coefficients for the interactive first-crossing check.
            events.append(
                {
                    "id": q,
                    "budget": plan["budget"],
                    "t": t,
                    "h1": h1["status"],
                    "fit": q in FIT,
                    "terms": np.column_stack((original, contrast - original, mirror - original))
                    .round(5)
                    .tolist(),
                }
            )
    return {"events": events, "noH1Stop": censored, "traces": hashes}


def solve(events):
    # At beta=1 the maximin point equalizes the two opposing signed margins.
    terms = {e["id"]: np.array(e["terms"][-1]) for e in events}
    positive, negative = (terms[i] for i in FIT)
    assert positive[1] > 0 and negative[1] > 0
    sums = positive + negative
    optimum = float(-(sums[0] + sums[2]) / sums[1])
    assert round(optimum, 5) == ALPHA
    lower, upper = [-a[0] / a[1] for a in (positive, negative)]
    assert lower > upper

    # Eliminating alpha gives bounds on beta, including the additional E17 constraint.
    def intersection(i):
        a, b = terms[i], negative
        return float((b[0] / b[1] - a[0] / a[1]) / (a[2] / a[1] - b[2] / b[1]))

    assert positive[2] / positive[1] > negative[2] / negative[1] > terms[17][2] / terms[17][1]
    assert terms[17][1] > 0 and intersection(23) > intersection(17)
    return {
        "optimum": optimum,
        "alpha": ALPHA,
        "beta": 1,
        "betaMin": intersection(23),
        "betaMaxWithE17": intersection(17),
    }


def candidate(arms, fit):
    base, matrix, original = arms[0]
    c, h1, mirror = [decode(arms[j][2]).ravel() for j in (0, 1, 5)]
    probe = read(LIVE.with_name("dimension-probe.json"))
    assert probe["status"] == "complete" and probe["disagreements"] == 0
    assert probe["base"]["row"] == base["row"]
    with np.load(CACHE / "diamond66-h5.npz") as file:
        assert str(file["parent"]) == stamp(read(LIB / "dimension-plan.json"))
        h = file["h"]
    assert h.shape == (687, 2048)
    base_margin = np.array(probe["originalMargins"])
    assert np.flatnonzero(base_margin > 0).tolist() == [686]

    def quantize(a):
        return encode((mirror + a * (h1 - c)).reshape(64, 32))

    row = quantize(ALPHA)
    assert row == quantize(fit["optimum"]) and row != quantize(0.35) and row != original
    checks = []
    for alpha in [ALPHA, 0.35]:
        encoded = quantize(alpha)
        margins = base_margin + h @ (decode(encoded).ravel() - c)
        first = int(np.flatnonzero(margins > 0)[0])
        checks.append(
            {
                "alpha": alpha,
                "row": digest(encoded),
                "stop": first,
                "priorPeak": float(margins[:first].max()),
                "margin": float(margins[first]),
            }
        )
    # Separate diagnostic only. This target was selected on Diamond 66.
    checks_72 = []
    signs = np.full(135, -1)
    signs[-1] = 1
    for epsilon in (0.5, 1.0):
        delta, active = minimum_edit(h[:135], base_margin[:135], signs, epsilon)
        before = signs * (base_margin[:135] + h[:135] @ delta)
        assert before.min() >= epsilon - 1e-9
        encoded = encode((c + delta).reshape(64, 32))
        effect = decode(encoded).ravel() - c
        margin = base_margin[:135] + h[:135] @ effect
        hits = np.flatnonzero(margin > 0)
        checks_72.append(
            {
                "epsilon": epsilon,
                "active": active.tolist(),
                "count": len(signs),
                "row": digest(encoded),
                "floatNorm": float(np.linalg.norm(delta)),
                "decodedNorm": float(np.linalg.norm(effect)),
                "priorPeak": float(margin[:-1].max()),
                "margin": float(margin[-1]),
                "stop": int(hits[0]) if hits.size else None,
                "satisfied": int(np.count_nonzero(signs * margin >= epsilon)),
            }
        )
    freeze(LIB / "ultima-h72.json", {"source": probe["plan"], "base": base["row"], "checks": checks_72})
    edit = {"name": "H7.1", "matrix": base["matrix"], "row": digest(row)}
    return (edit, matrix, row), checks


def freeze(path, payload):
    if path.exists():
        assert read(path) == payload, f"Changed input for {path.name}"
    else:
        save(path, payload)


def stage():
    parent, inputs, controls, protected = h53.stage()
    arms = h52.variants()
    assert [a[0] for a in arms[:3]] == parent["controls"]
    evidence = observations(arms)
    fit = solve(evidence["events"])
    extra, checks = candidate(arms, fit)
    _, _, keys = h53.prepare()
    evidence.update(fit=fit, diamond=checks, historical=transitions(keys))
    names = [*parent["names"], "H7.1"]
    lanes = []
    for i, lane in enumerate(parent["lanes"]):
        order = lane["order"].copy()
        order.insert([1, 9, 4, 7][i], len(names) - 1)
        assert sorted(order) == list(range(len(names)))
        lanes.append({**lane, "order": order, "calibration": FIT if lane["name"] == "short" else []})
    plan = {
        "name": "Ultima",
        "parent": stamp(parent),
        "evidence": stamp(evidence),
        "names": names,
        "lanes": lanes,
        "criteria": parent["criteria"],
        "spectral": parent["spectral"],
        "candidate": extra[0],
        "alpha": ALPHA,
        "beta": 1,
        "selection": "E23 and E26 are diagnostic replays only. All other panels are exploratory. Confirm on fresh questions.",
        "research": [
            {
                "id": "H6",
                "requires": "Strict forced-close outcomes on development states. Hold out entire questions.",
            },
            {"id": "H7.1", "requires": "Check decoded Q8 first stops and score full answers."},
            {
                "id": "H7.2",
                "requires": "Use the H6 split and solve minimum-norm constraints. Recheck after Q8.",
            },
            {"id": "H8", "requires": "Separate rank-one sensitivity trials on isolated layer copies."},
            {
                "id": "H9",
                "requires": "Independent verifier, fresh holdout, frozen costs and cumulative edit cap.",
            },
        ],
    }
    freeze(EVIDENCE, evidence)
    freeze(PLAN, plan)
    for lane in lanes:
        path = LIVE.with_name(f"dimension-ultima-{lane['name']}.json")
        if not path.exists():
            save(
                path,
                {
                    "status": "queued",
                    "arms": [],
                    "n": len(lane["ids"]),
                    "ids": lane["ids"],
                    "budget": lane["budget"],
                    "parent": stamp(plan),
                },
            )
        elif read(path)["status"] == "queued":
            assert read(path)["parent"] == stamp(plan)
    return plan, inputs, controls, protected, extra, parent


def run():
    plan, inputs, controls, protected, extra, parent = stage()
    variants = h53.comparison_arms(parent, controls, protected) + [extra]
    h53.evaluate_lanes(plan, inputs, variants, "ultima")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--run", action="store_true", help="Calibrate H4 and score the four Ultima panels"
    )
    if parser.parse_args().run:
        with guard():
            run()
    else:
        staged = stage()[0]
        print(staged["name"], "prepared without inference", staged["candidate"])
