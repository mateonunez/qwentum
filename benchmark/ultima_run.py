"""Run the five matched stepwise policies first, then the static Ultima comparison."""

import argparse
import json
import tempfile
from pathlib import Path
from time import perf_counter

import ultima
from confirmation import (
    CACHE,
    CLOSE,
    CONTEXT,
    LIB,
    LIVE,
    SETTINGS,
    classify,
    configuration,
    digest,
    execute,
    guard,
    now,
    patched,
    save,
)
from confirmation_followup import stamp, summary
from confirmation_tasks import transfer
from efficiency import OPEN
from h52 import load, projection
from spectral import N
from ultima import PLAN, freeze
from ultima_cycles import LOCK, RULE, peak, route

MANIFEST = LIB / "ultima-run.json"
EOS = (248046, 248044)


def prepare():
    static, cycles = load(PLAN), load(LOCK)
    assert cycles["parent"] == stamp(static) and cycles["rule"] == RULE
    assert stamp(cycles) == load(LIB / "ultima-cycles.json")["plan"]
    prompts, keys = transfer()
    arms = [configuration(**s) for s in SETTINGS]
    assert [a[0] for a in arms] == load(LIB / "h53-plan.json")["controls"]
    schedule = {
        "static": stamp(static),
        "cycles": stamp(cycles),
        "controls": [a[0] for a in arms],
        "order": [[0, 3, 4, 1, 2], [2, 1, 4, 3, 0]],
        "scored": 612,
        "stepwise": 80,
        "clock": "Stepwise wall time includes replay, readback and decision. Compare only within harness.",
        "panels": ["cycle-math", "cycle-python", "short", "long", "math", "python"],
    }
    freeze(MANIFEST, schedule)
    tasks = []
    for i, panel in enumerate(cycles["panels"]):
        p = prompts[i * 8 : i * 8 + 8]
        k = keys[i * 8 : i * 8 + 8]
        assert digest(json.dumps(p).encode()) == panel["prompts"] and digest(bytes(k)) == panel["targets"]
        name = panel["name"]
        path = LIVE.with_name(f"dimension-ultima-cycle-{name}.json")
        if not path.exists():
            save(
                path,
                {
                    "plan": stamp(schedule),
                    "status": "queued",
                    "n": len(k),
                    "ids": panel["ids"],
                    "budget": panel["budget"],
                    "arms": [{"name": n, "rows": [None] * len(k)} for n in cycles["arms"]],
                },
            )
        data = load(path)
        assert (
            data["plan"] == stamp(schedule)
            and data["ids"] == panel["ids"]
            and data["budget"] == panel["budget"]
        )
        assert [a["name"] for a in data["arms"]] == cycles["arms"]
        tasks.append((name, path, data, p, k, schedule["order"][i]))
    return tasks, arms


class Policy:
    def __init__(self, name):
        self.name = name
        self.row = {"Original": 0, "H1": 1, "H2": 2}.get(name)
        self.margins = []
        self.proposal = None
        self.signal = None

    def choose(self, gaps):
        if self.row is None:
            if gaps[2] > 0:
                self.proposal = len(self.margins)
                if self.name == "H10":
                    self.signal = peak(self.margins)
                    self.row = 2 if self.signal and self.signal["r"] >= RULE["threshold"] else 1
                else:
                    self.row = route(self.margins, self.name)
            elif gaps[1] > 0:
                self.row = 1
            else:
                self.margins.append(float(gaps[0]))
        return 1 if self.row is None else self.row


def decide(values, weights, policy):
    # All arms run the same unedited original engine and reconstruct both static rows.
    rival = max(float(values[:CLOSE].max()), float(values[CLOSE + 1 :].max()))
    projected = values[:N] @ weights
    error = abs(float(projected[0]) - float(values[CLOSE]))
    assert error < 0.15
    gaps = (float(values[CLOSE]) - rival) + (projected - projected[0])
    arm = policy.choose(gaps)
    if gaps[arm] > 0:
        token = CLOSE
    else:
        token = int(values.argmax())
        if token == CLOSE:
            token = (
                int(values[:CLOSE].argmax())
                if values[:CLOSE].max() == rival
                else CLOSE + 1 + int(values[CLOSE + 1 :].argmax())
            )
    return token, error


def measure(task, which, weights, matrix):
    name, path, data, p, k, _ = task
    arm = data["arms"][which]
    pending = [i for i, row in enumerate(arm["rows"]) if row is None]
    if not pending:
        return
    tag = f"ultima-cycle-{name}-{which}"
    state = {}

    def publish(**updates):
        data.update(updated=now(), **updates)
        save(path, data)

    def requests():
        for i in pending:
            assert p[i][-1] == OPEN
            publish(status="running", active=which, item=i, generated=0)
            state.clear()
            state.update(policy=Policy(arm["name"]), seq=[], maxError=0.0, started=perf_counter())
            while True:
                yield p[i] + state["seq"]
                emitted = len(state["seq"])
                eos = state["seq"][-1] in EOS
                if eos or emitted == data["budget"]:
                    break
                if emitted % 128 == 0:
                    publish(generated=emitted)
            elapsed = 1000 * (perf_counter() - state["started"])
            tokens = state["seq"][:-1] if eos else state["seq"]
            row = classify(
                tokens,
                eos,
                state["initial"],
                {"emitted": emitted, "totalMs": elapsed, "firstMs": state["firstMs"]},
                k[i],
            )
            policy = state["policy"]
            row.update(
                proposal=policy.proposal,
                signal=policy.signal,
                selected=policy.row if policy.row is not None else 1,
                maxError=state["maxError"],
                sequence=digest(json.dumps(state["seq"]).encode()),
            )
            for other in data["arms"]:
                prev = other["rows"][i]
                if prev:
                    assert prev["others"] == row["others"] and prev["stopLogit"] == row["stopLogit"]
                    if prev["selected"] == row["selected"]:
                        assert prev["sequence"] == row["sequence"]
            arm["rows"][i] = row
            publish(generated=emitted)
            print(tag, i + 1, row["status"], row["reasoning"], row["selected"], flush=True)

    def capture(_, values, _sample):
        token, error = decide(values, weights, state["policy"])
        state["maxError"] = max(state["maxError"], error)
        if not state["seq"]:
            state["initial"] = values.copy()
            state["firstMs"] = 1000 * (perf_counter() - state["started"])
        state["seq"].append(token)

    publish(status="starting", active=which, item=pending[0], generated=0)
    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        target = Path(folder) / "arm.gguf"
        patched(target, matrix)
        execute(
            target,
            requests(),
            tag,
            None,
            context=CONTEXT,
            limit=1,
            on_sample=capture,
            replay_from=OPEN,
            replay_start=lambda: not state["seq"],
        )


def run_cycles():
    tasks, arms = prepare()
    weights = projection(arms)
    for task in tasks:
        _name, path, data, _, _, order = task
        if data["status"] == "complete":
            continue
        try:
            for which in order:
                measure(task, which, weights, arms[0][1])
            assert all(all(a["rows"]) for a in data["arms"])
            for i in range(data["n"]):
                for a in data["arms"][3:]:
                    r = a["rows"][i]
                    assert r["sequence"] == data["arms"][r["selected"]]["rows"][i]["sequence"]
            criteria = load(PLAN)["criteria"]
            data["comparisons"] = {}
            for j in (0, 1, 4):
                pair = {**data, "arms": [data["arms"][j], data["arms"][3]]}
                stats = summary(pair, criteria)["arms"][1]
                stats.pop("passed")
                data["comparisons"][data["arms"][j]["name"]] = stats
            data.update(status="complete", active=None, item=None, generated=0, updated=now())
            save(path, data)
        except BaseException:
            data.update(status="interrupted", active=None, updated=now())
            save(path, data)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true", help="Start all Ultima tests")
    if parser.parse_args().run:
        with guard():
            # Check model, tokenizer, runtime and all frozen data before scoring.
            ultima.stage()
            run_cycles()
            ultima.run()
    else:
        prepare()
        print("Ultima prepared. 80 stepwise and 612 static generations. No inference.")
