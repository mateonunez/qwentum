"""Small generation check of the fixed selective projection on its development panel."""

import json

from confirmation import (
    LIB,
    LIVE,
    bank,
    configuration,
    digest,
    evaluate,
    guard,
    now,
    save,
)
from confirmation_followup import verify
from efficiency import REPORT
from selective import project

LOCK = LIB / "selective-plan.json"
REPLAY = LIVE.with_name("selective-replay.json")


def variant(which):
    spec, matrix, head = configuration()
    if which:
        fit, head = project()
        assert fit == json.loads((LIB / "selective.json").read_text())
        spec = {
            "matrix": spec["matrix"],
            "row": fit["row"],
            "close": fit["close"],
            "opening": fit["opening"],
        }
    return spec, matrix, head


def freeze():
    p, k = bank("dev")
    prior = json.loads(REPORT.read_text())["arms"][0]
    plan = {
        "ids": list(range(1, 7)),
        "budget": 1024,
        "prompts": digest(json.dumps(p).encode()),
        "targets": digest(bytes(k)),
        "configs": [variant(i)[0] for i in range(2)],
        "purpose": "Development only. Test whether a predicted score change alters the stopping point in full generation.",
    }
    assert len(p) == len(k) == 6
    assert prior["prompt"] == plan["prompts"] and prior["keys"] == plan["targets"]
    if not LOCK.exists():
        save(LOCK, {"frozen": now(), **plan})
    locked = json.loads(LOCK.read_text())
    assert all(locked[key] == value for key, value in plan.items())
    return locked, p, k


if __name__ == "__main__":
    with guard():
        plan, p, k = freeze()
        evaluate(REPLAY, plan, p, k, [(list(range(6)), "01")], "confirm-selective", variant)
        replay = verify(plan, REPLAY, k)
        prior = json.loads(REPORT.read_text())["arms"][0]
        for old, row in zip(prior["rows"], replay["arms"][0]["rows"]):
            assert all(old[f] == row[f] for f in ["status", "reasoning", "emitted"])
