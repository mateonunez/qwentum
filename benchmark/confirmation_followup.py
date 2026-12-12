"""Audit matched outputs, then run both frozen secondary checks in sequence."""

import json
from collections import Counter

import numpy as np
from confirmation import CONTEXT, LIB, LIVE, digest, evaluate, guard, now, prepare, save
from confirmation_tasks import transfer

AUDIT = LIVE.with_name("confirmation-audit.json")


def stamp(plan):
    return digest(json.dumps(plan, sort_keys=True).encode())


def verify(plan, path, keys):
    data = json.loads(path.read_text())
    assert data["plan"] == stamp(plan) and data["status"] == "complete"
    assert data["ids"] == plan.get("ids", list(range(13, 97)))
    assert data["n"] == len(keys) == len(data["ids"]) and data["budget"] == plan["budget"]
    assert [a["config"] for a in data["arms"]] == plan["configs"]
    assert all(len(a["rows"]) == len(keys) for a in data["arms"])
    for key, rows in zip(keys, zip(*(a["rows"] for a in data["arms"]))):
        assert len({r["others"] for r in rows}) == 1 and len({r["stopLogit"] for r in rows}) == len(rows)
        for r in rows:
            assert 0 < r["emitted"] <= data["budget"] and 0 <= r["reasoning"] <= r["emitted"]
            assert 0 < r["firstMs"] <= r["ms"]
            if r["choice"] is None:
                assert r["status"] in ("unfinished", "invalid")
            else:
                assert r["choice"] in range(4)
                assert r["status"] == ("correct" if r["choice"] == key else "wrong")
    return data


def summary(data, limits):
    arms = data["arms"]
    ids = data["ids"]
    draws = np.random.default_rng(limits["seed"]).integers(
        0, len(ids), (limits["bootstrapDraws"], len(ids))
    )
    p = (1 - limits["confidence"]) / 2

    def metrics(arm, ref):
        a, b = ref["rows"], arm["rows"]
        outcomes = Counter(r["status"] for r in b)

        def changed(before, after):
            return [q for q, x, y in zip(ids, a, b) if x["status"] in before and y["status"] in after]

        ok = ["correct"]
        missing = ["invalid", "unfinished"]
        losses = changed(ok, missing + ["wrong"])
        fixes = changed(["wrong"], ok)
        deliveries = changed(missing, ok)

        def costs(field):
            x, y = [np.array([r[field] for r in rows]) for rows in (a, b)]
            saving = 100 * (1 - y.sum() / x.sum())
            boot = 100 * (1 - y[draws].sum(axis=1) / x[draws].sum(axis=1))
            return float(y.sum()), float(saving), np.quantile(boot, [p, 1 - p]).tolist()

        tokens, ts, ci = costs("emitted")
        ms, ls, latency_ci = costs("ms")
        passed = (
            len(losses) <= limits["maxLosses"]
            and len(fixes) + len(deliveries) - len(losses) >= limits["minNetCorrect"]
            and ts >= limits["minTokenSavings"]
            and ls >= limits["minTimeSavings"]
            and ci[0] > 0
        )
        return {
            "outcomes": dict(outcomes),
            "losses": losses,
            "fixes": fixes,
            "deliveries": deliveries,
            "newErrors": changed(missing + ok, ["wrong"]),
            "tokens": int(tokens),
            "timeMs": ms,
            "tokenSavings": ts,
            "timeSavings": ls,
            "tokenCI": ci,
            "timeCI": latency_ci,
            "passed": passed,
        }

    diff = [
        q
        for q, rows in zip(ids, zip(*(a["rows"] for a in arms)))
        if len({(r["status"], r["choice"]) for r in rows}) > 1
    ]
    direct = None
    if len(arms) == 3:
        direct = metrics(arms[1], arms[2])
        del direct["passed"]
    return {
        "plan": data["plan"],
        "status": "complete",
        "n": len(ids),
        "criteria": limits,
        "arms": [metrics(arm, arms[0]) for arm in arms],
        "h1RelativeToH2": direct,
        "discordant": diff,
    }


def freeze(parent, name, ids, prompts, keys, limit, order):
    assert len(prompts) == len(ids) == len(keys)
    assert all(len(x) + limit <= CONTEXT for x in prompts)
    path = LIB / f"confirmation-{name}-plan.json"
    plan = {
        "parent": stamp(parent),
        "ids": ids,
        "budget": limit,
        "order": order,
        "prompts": digest(json.dumps(prompts).encode()),
        "targets": digest(bytes(keys)),
        "configs": parent["configs"],
    }
    if not path.exists():
        save(path, dict(frozen=now(), **plan))
    frozen = json.loads(path.read_text())
    assert all(frozen[k] == v for k, v in plan.items())
    return frozen


def follow():
    plan, p, k = prepare()
    tp, tk = transfer()
    assert not set(map(tuple, p)).intersection(map(tuple, tp))
    transfer_plan = freeze(plan, "transfer", list(range(1, 17)), tp, tk, 1024, "120")
    data = verify(plan, LIVE, k)
    result = summary(data, plan["criteria"])
    save(AUDIT, result)
    ids = result["discordant"]
    indices = [data["ids"].index(q) for q in ids]
    lp, lk = [p[i] for i in indices], [k[i] for i in indices]
    long_plan = freeze(plan, "long", ids, lp, lk, 4096, "201")
    for name, spec, prompts, keys in [("long", long_plan, lp, lk), ("transfer", transfer_plan, tp, tk)]:
        path = LIVE.with_name(f"confirmation-{name}.json")
        if path.exists() and json.loads(path.read_text()).get("status") == "paused":
            print(f"{name} paused before model startup.")
            break
        evaluate(path, spec, prompts, keys, [(list(range(len(keys))), spec["order"])], "confirm-" + name)
        report = verify(spec, path, keys)
        if name == "long":
            for arm, original in zip(report["arms"], data["arms"]):
                for i, row in zip(indices, arm["rows"]):
                    base = original["rows"][i]
                    assert row["others"] == base["others"] and row["stopLogit"] == base["stopLogit"]
                    if base["status"] in ("correct", "wrong"):
                        assert all(row[field] == base[field] for field in ("choice", "status", "emitted"))
        if keys:
            stats = summary(report, plan["criteria"])
            del stats["criteria"]
            for row in stats["arms"]:
                del row["passed"]
            save(LIB / f"confirmation-{name}-audit.json", stats)


if __name__ == "__main__":
    with guard():
        follow()
