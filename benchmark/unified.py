"""Fresh, paired Ultima experiment. Run under the shared inference lock."""

import argparse
import json
import random
import tempfile
from pathlib import Path
from time import perf_counter

import h52
import h53
import spectral
import ultima
from confirmation import (
    CACHE,
    CLOSE,
    CONTEXT,
    GGUF,
    LIB,
    LIVE,
    classify,
    digest,
    guard,
    now,
    patch_head,
    patched,
    prepare,
    read_row,
    save,
)
from confirmation_followup import stamp
from confirmation_tasks import transfer
from efficiency import OPEN
from resource_budget import LIMITS, budget, execute
from ultima_cycles import RULE
from ultima_run import EOS, Policy, decide

PLAN = LIB / "unified-plan.json"
REPORT = LIVE.with_name("dimension-unified.json")
FREEZE = LIB / "unified-weights.json"
NAMES = [
    "Original",
    "H1",
    "H2",
    "H10",
    "Timer",
    "H3",
    "Min",
    "347°",
    "Selective",
    "H4-A",
    "H4-B",
    "H4-C",
    "H4-D",
    "H5-3D",
    "H5-315",
    "H5-Mirror",
    "H5.3-A",
    "H5.3-B",
    "H5.3-C",
    "H6-A",
    "H6-B",
    "H7.1",
    "H7-3D",
    "H7.2-D66",
    "H7.2",
    "H8",
    "H9",
    "H11",
    "H12",
    "H12-S",
    "H12-R",
]
DYNAMIC = ("H10", "Timer")
SEED = 74112


def load(path):
    return json.loads(path.read_text())


def design():
    source, gpqa, keys = prepare()
    static = load(ultima.PLAN)
    gate = load(LIB / "ultima-cycles-plan.json")
    assert gate["rule"] == RULE and gate["parent"] == stamp(static)
    assert load(LIB / "ultima-cycles.json")["plan"] == stamp(gate)
    # H7-3D used the entire first block, even the prefixes where H1 never stopped.
    excluded = set(static["lanes"][0]["ids"]) | set(gate["development"])
    long = [i for i in static["lanes"][1]["ids"] if i not in excluded]
    pool = sorted(set(range(13, 97)) - excluded - set(long))
    short = sorted(random.Random(SEED).sample(pool, 11))
    assert len(long) == 20 and not set(short) & set(long)
    tp, tk = transfer()
    _, dev, _, pilot, _ = spectral.freeze()
    seen = set(map(tuple, dev + pilot))
    inputs = []
    panels = []
    for index, (name, ids, token_limit) in enumerate(
        [
            ("short", short, 1024),
            ("long", long, 4096),
            ("math", list(range(1, 9)), 1024),
            ("python", list(range(1, 9)), 1024),
        ]
    ):
        if index < 2:
            p, k = [gpqa[j - 13] for j in ids], [keys[j - 13] for j in ids]
        else:
            start = 8 * (index - 2)
            p, k = tp[start : start + 8], tk[start : start + 8]
            assert stamp(p) == gate["panels"][index - 2]["prompts"]
            assert digest(bytes(k)) == gate["panels"][index - 2]["targets"]
        assert len(set(map(tuple, p))) == len(ids) == len(k) and seen.isdisjoint(map(tuple, p))
        assert all(q[-1] == OPEN and len(q) + token_limit <= CONTEXT for q in p)
        seen.update(map(tuple, p))
        # Controls lead the first panel. Rotate the other positions, then reverse in paired panels.
        order = list(range(len(NAMES)))
        if index >= 2:
            order = order[15:] + order[:15]
        if index % 2:
            order.reverse()
        panels.append(
            {
                "name": name,
                "ids": ids,
                "budget": token_limit,
                "calibration": [],
                "order": order,
                "prompts": stamp(p),
                "targets": digest(bytes(k)),
            }
        )
        inputs.append((p, k))
    plan = {
        "experiment": "Ultima · common lanes v1",
        "seed": SEED,
        "arms": NAMES,
        "dynamic": list(DYNAMIC),
        "source": stamp(source),
        "parent": stamp(static),
        "gate": gate["rule"],
        "spectral": static["spectral"]["calibration"],
        "excludedExtended": sorted(excluded | set(range(1, 13))),
        "lanes": panels,
        "criteria": static["criteria"],
        "generations": sum(len(l["ids"]) for l in panels) * len(NAMES),
        "clock": "Greedy High, English, stepwise wall time including readback. One private copy per arm and panel.",
        "limits": "Exploratory. The long set was selected on historical disagreement. Short excludes those cases.",
        "ranking": {"time": 0.5, "reasoning": 0.25, "tokens": 0.25},
        "development": {
            "dense": 513,
            "questions": 6,
            "forced": [80, 128, 192, 256, 384, 512],
            "extra": "Within-question peak and trough of prior correlation",
            "ridge": 0.01,
            "epsilon": 1.0,
            "lags": [16, 128],
            "phases": 360,
            "layers": [38, 39],
            "selection": "One bounded correction and independent gate on E1-E4. Fall back to identity.",
        },
    }
    return plan, inputs


def initial(plan):
    return {
        "plan": stamp(plan),
        "status": "queued",
        "stage": "H4",
        "updated": now(),
        "arms": [],
        "panels": [
            {
                "name": l["name"],
                "status": "queued",
                "ids": l["ids"],
                "budget": l["budget"],
                "n": len(l["ids"]),
                "active": None,
                "item": None,
                "generated": 0,
                "arms": [{"name": a, "rows": [None] * len(l["ids"])} for a in plan["arms"]],
            }
            for l in plan["lanes"]
        ],
    }


def publish(state, **updates):
    state.update(updated=now(), **updates)
    save(REPORT, state)


def check_state(plan, state):
    assert state["plan"] == stamp(plan)
    for lane, panel in zip(plan["lanes"], state["panels"], strict=True):
        assert (
            lane["ids"] == panel["ids"]
            and panel["name"] == lane["name"]
            and panel["budget"] == lane["budget"]
        )
        assert [a["name"] for a in panel["arms"]] == plan["arms"]
        assert all(len(a["rows"]) == len(lane["ids"]) for a in panel["arms"])


def validate(panel, keys, configs):
    for i, key in enumerate(keys):
        rows = [a["rows"][i] for a in panel["arms"]]
        by_matrix = {}
        for arm, row, spec in zip(panel["arms"], rows, configs, strict=True):
            assert row and 0 < row["firstMs"] <= row["ms"] and 0 < row["emitted"] <= panel["budget"]
            assert 0 <= row["reasoning"] <= row["emitted"]
            if row["choice"] is None:
                assert row["status"] in ("unfinished", "invalid")
            else:
                assert row["choice"] in range(4)
                assert row["status"] == ("correct" if row["choice"] == key else "wrong")
            matrix = (spec["matrix"], spec.get("layer38"))
            assert by_matrix.setdefault(matrix, row["others"]) == row["others"]
            if arm["name"] in DYNAMIC:
                assert row["selected"] in (1, 2)
                assert row["sequence"] == rows[row["selected"]]["sequence"], (
                    "Adaptive sequence differs from chosen control"
                )
            if spec.get("fallback"):
                assert row["sequence"] == rows[0]["sequence"]


def measure(state, panel, inputs, arm_index, variant, projection, *, calibration=None):
    from unified_fit import patch38

    spec, matrix, head = variant
    arm = panel["arms"][arm_index]
    assert (
        arm["name"] == spec["name"] and digest(head) == spec["row"] and digest(matrix) == spec["matrix"]
    )
    pending = [i for i, r in enumerate(arm["rows"]) if not r]
    if not pending:
        return
    tag = f"unified-{panel['name']}-{arm_index}"
    prompts, keys = inputs
    dynamic = arm["name"] in DYNAMIC
    current = {}

    def live(**updates):
        panel.update(updated=now(), **updates)
        if calibration:
            calibration("gate", sum(bool(r) for a in panel["arms"] for r in a["rows"]), 8)
        else:
            publish(state)

    def requests():
        for i in pending:
            live(status="running", item=i, generated=0)
            seq = []
            policy = Policy("timer" if arm["name"] == "Timer" else arm["name"])
            current.clear()
            current.update(
                seq=seq,
                policy=policy,
                error=0.0,
                start=budget.active_clock(),
                wall=perf_counter(),
                paused=budget.paused,
                telemetry=budget.telemetry,
            )
            while True:
                yield prompts[i] + seq
                eos = seq[-1] in EOS
                if eos or len(seq) == panel["budget"]:
                    break
                if len(seq) % 128 == 0:
                    live(generated=len(seq))
            sample = {
                "emitted": len(seq),
                "totalMs": 1000 * (budget.active_clock() - current["start"]),
                "firstMs": current["first"],
            }
            wall_ms = 1000 * (perf_counter() - current["wall"])
            row = classify(seq[:-1] if eos else seq, eos, current["initial"], sample, keys[i])
            row.update(
                sequence=stamp(seq),
                wallMs=wall_ms,
                pauseMs=1000 * (budget.paused - current["paused"]),
                monitorMs=1000 * (budget.telemetry - current["telemetry"]),
            )
            if dynamic:
                row.update(
                    selected=policy.row or 1,
                    signal=policy.signal,
                    proposal=policy.proposal,
                    maxError=current["error"],
                )
            arm["rows"][i] = row
            live(generated=len(seq))
            print(tag, panel["ids"][i], row["status"], len(seq), flush=True)

    def capture(_, values, _sample):
        # Static rows and internal matrices are actually installed on the isolated copy.
        if dynamic:
            token, error = decide(values, projection, current["policy"])
            current["error"] = max(current["error"], error)
        else:
            token = int(values.argmax())
        if not current["seq"]:
            current["initial"] = values.copy()
            current["first"] = 1000 * (budget.active_clock() - current["start"])
        current["seq"].append(token)

    live(status="starting", active=arm_index, item=pending[0], generated=0)
    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        path = Path(folder) / "arm.gguf"
        patched(path, matrix)
        if spec.get("layer38"):
            assert patch38(path, spec["sign38"]) == spec["layer38"]
        if head != read_row(GGUF, CLOSE):
            patch_head(path, head)
        assert read_row(path, CLOSE) == head
        execute(
            path,
            requests(),
            tag,
            None,
            context=CONTEXT,
            limit=1,
            on_sample=capture,
            replay_from=OPEN,
            replay_start=lambda: not current["seq"],
        )


def score(plan, state, inputs, variants, projection):
    configs = [v[0] for v in variants]
    assert [s["name"] for s in configs] == plan["arms"]
    assert state.get("weights", stamp(configs)) == stamp(configs)
    publish(state, stage="score", weights=stamp(configs), status="running")
    for lane, panel, data in zip(plan["lanes"], state["panels"], inputs, strict=True):
        if panel["status"] != "complete":
            for j in lane["order"]:
                measure(state, panel, data, j, variants[j], projection)
        validate(panel, data[1], configs)
        panel["audit"] = h53.judge(panel, plan["criteria"])
        panel.update(status="complete", active=None, item=None, generated=0, updated=now())
        publish(state)
    assert digest(read_row(GGUF, CLOSE)) == configs[0]["row"]
    publish(state, status="complete", stage="complete", resources=budget.snapshot())


def run(plan, state, inputs):
    from unified_fit import fit_all

    if state["status"] == "complete":
        return
    assert load(spectral.PROGRESS)["status"] == "complete"
    if state.get("profile", LIMITS) != LIMITS:
        raise ValueError("The resource profile changed. Keep measurements separate.")
    state["profile"] = LIMITS
    budget.observer = lambda sample: publish(state, resources=sample)
    try:
        state.pop("error", None)

        def progress(stage, done, total, **extra):
            publish(state, stage=stage, status="calibrating", done=done, total=total, **extra)

        variants, audit = fit_all(plan, progress)
        fingerprint = {
            "plan": stamp(plan),
            "configs": [v[0] for v in variants],
            "audit": audit,
            "profile": LIMITS,
        }
        ultima.freeze(FREEZE, fingerprint)
        publish(state, audit=audit)
        score(plan, state, inputs, variants, h52.projection(variants[:3]))
    except BaseException as exc:
        for panel in state["panels"]:
            if panel["status"] in ("running", "starting"):
                panel.update(status="interrupted", updated=now())
        publish(state, status="interrupted", error=type(exc).__name__, resources=budget.snapshot())
        raise
    finally:
        budget.observer = None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--run", action="store_true", help="Calibrate and score all arms under the shared lock"
    )
    args = parser.parse_args()
    protocol, tasks = design()
    ultima.freeze(PLAN, protocol)
    if not REPORT.exists():
        save(REPORT, initial(protocol))
    snapshot = load(REPORT)
    check_state(protocol, snapshot)
    print(protocol["experiment"], len(NAMES), "arms,", protocol["generations"], "generations", flush=True)
    if args.run:
        with guard():
            run(protocol, snapshot, tasks)
