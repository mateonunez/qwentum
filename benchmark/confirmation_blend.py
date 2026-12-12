"""Exploratory midpoint chosen after 42 completed triples, before E69–E96."""

import json

import numpy as np
from confirmation import (
    CLOSE,
    GGUF,
    LIB,
    LIVE,
    configuration,
    digest,
    evaluate,
    guard,
    now,
    prepare,
    read_row,
    save,
)
from confirmation_followup import stamp, summary, verify
from efficiency import decode, encode

LOCK = LIB / "confirmation-blend-plan.json"
REPORT = LIVE.with_name("confirmation-blend.json")
FIRST = 69


def variant(which):
    if which == 0:
        return configuration()
    assert which == 1
    _, matrix, mix = configuration(a=0.5)
    _, _, scale = configuration(a=0.5, scale_only=True)
    target = 0.5 * (decode(mix) + decode(scale))
    head = encode(target)
    assert np.linalg.norm(decode(head) - target) / np.linalg.norm(target) < 0.02
    return (
        {"name": "H3", "mixShare": 0.5, "scaleShare": 0.5, "matrix": digest(matrix), "row": digest(head)},
        matrix,
        head,
    )


def freeze_blend():
    parent, p, k = prepare()
    ids = list(range(FIRST, 97))
    p, k = p[-len(ids) :], k[-len(ids) :]
    configs = [variant(i)[0] for i in range(2)]
    plan = {
        "parent": stamp(parent),
        "ids": ids,
        "budget": 1024,
        "orders": ["01", "10"],
        "blockSize": 14,
        "prompts": digest(json.dumps(p).encode()),
        "targets": digest(bytes(k)),
        "configs": configs,
        "hypothesis": "The equally weighted midpoint of decoded H1 and H2 can save at least 15% of tokens without H2's format failures.",
        "decision": "Use the primary criteria on a fresh two-arm replay, additionally require zero invalid answers. Exploratory only.",
        "criteria": parent["criteria"],
    }
    if not LOCK.exists():
        live = json.loads(LIVE.read_text())
        assert all(not any(a["rows"][-len(ids) :]) for a in live["arms"])
        assert all(max(r["indices"]) < len(live["ids"]) - len(ids) for r in live["runs"])
        save(
            LOCK,
            {
                "frozen": now(),
                "completedAtSelection": [sum(bool(r) for r in a["rows"]) for a in live["arms"]],
                **plan,
            },
        )
    locked = json.loads(LOCK.read_text())
    assert all(locked[key] == value for key, value in plan.items())
    return locked, p, k


if __name__ == "__main__":
    with guard():
        plan, p, k = freeze_blend()
        data = json.loads(LIVE.read_text())
        assert data["status"] == "complete"
        assert plan["frozen"] < min(r["started"] for r in data["runs"] if max(r["indices"]) >= 56)
        blocks = [(list(range(14)), "01"), (list(range(14, 28)), "10")]
        evaluate(REPORT, plan, p, k, blocks, "confirm-blend", variant)
        report = verify(plan, REPORT, k)
        result = summary(report, plan["criteria"])
        result["arms"][1]["passed"] &= result["arms"][1]["outcomes"].get("invalid", 0) == 0
        pairs = zip(report["arms"][0]["rows"], data["arms"][0]["rows"][-len(k) :])
        fields = ("choice", "status", "emitted", "stopLogit", "others")
        result["controlDifferences"] = [
            q for q, (x, y) in zip(plan["ids"], pairs) if any(x[f] != y[f] for f in fields)
        ]
        assert digest(read_row(GGUF, CLOSE)) == plan["configs"][0]["row"]
        save(REPORT.with_name("confirmation-blend-audit.json"), result)
