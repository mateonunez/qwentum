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
from reasoning_stream import Preview
from ultima_cycles import RULE
from ultima_run import EOS, Policy, decide

PLAN = LIB / "unified-plan.json"
REPORT = LIVE.with_name("dimension-unified.json")
FREEZE = LIB / "unified-weights.json"
LONG_HOLD = CACHE / "ultima-before-long.hold"
LONG_PRIORITY = CACHE / "ultima-long-original-after-h12.json"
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


def measure(state, panel, inputs, arm_index, variant, projection, *, calibration=None, observe=None, finished=None):
    from unified_fit import patch38

    spec, matrix, head = variant
    arm = panel["arms"][arm_index]
    assert (
        arm["name"] == spec["name"] and digest(head) == spec["row"] and digest(matrix) == spec["matrix"]
    )
    pending = [i for i, r in enumerate(arm["rows"]) if not r]
    if not pending:
        return
    tag = f"unified-{panel.get('logName', panel['name'])}-{arm_index}"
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
            preview = Preview(panel["name"], panel.get("previewName", arm["name"]), panel["ids"][i], panel["budget"]) if state else None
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
                # The engine has already returned and paced the selected token. Never wait for the UI.
                if preview and (len(seq) == 1 or len(seq) % 6 == 0):
                    preview.update(seq)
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
            if budget.duty != LIMITS["duty"]:
                row["targetDuty"] = budget.duty
            if dynamic:
                row.update(
                    selected=policy.row or 1,
                    signal=policy.signal,
                    proposal=policy.proposal,
                    maxError=current["error"],
                )
            arm["rows"][i] = row
            if preview:
                preview.update(seq, done=True)
            if finished:
                # The answer, sequence hash, and measured clocks are already final.
                finished(arm["name"], panel["ids"][i], seq[:row["reasoning"]], row["sequence"])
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
        if observe:
            observe(panel["item"], len(current["seq"]), values, token)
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


def judge_panel(plan, panel):
    # The shared audit expects a standalone report. Ultima stores its plan on the parent.
    return h53.judge({**panel, "plan": stamp(plan)}, plan["criteria"])


def long_order(plan, state, request=None):
    """Apply one recorded execution-order change. Preserve frozen arm indices and all rows."""
    order = plan["lanes"][1]["order"]
    change = state.get("longOrderChange")
    if change is None and request is None:
        return order
    panel = state["panels"][1]
    arms = panel["arms"]
    prior = [arms[j] for j in order[:3]]
    if (panel["name"] != "long" or [a["name"] for a in prior] != ["H12-R", "H12-S", "H12"]
            or not all(all(a["rows"]) for a in prior) or arms[order[-1]]["name"] != "Original"
            or arms[order[3]]["name"] != "H11" or sorted(order) != list(range(len(arms)))):
        raise ValueError("Unexpected GPQA Long ordering or incomplete H12 measurements")
    moved = order[:3] + order[-1:] + order[3:-1]
    boundary = {"plan": stamp(plan), "weights": state["weights"], "completed": stamp(prior),
                "after": "H12", "next": "Original", "before": "H11"}
    if state["plan"] != boundary["plan"] or (request is not None and request != boundary):
        raise ValueError("Long priority request does not match the saved run")
    if change is None:
        if (state["stage"] != "score" or state["panels"][0]["status"] != "complete"
                or any(any(arms[j]["rows"]) for j in order[3:])):
            raise ValueError("Original can move only at the H12 boundary")
        state["longOrderChange"] = {"at": now(), "boundary": boundary, "order": moved}
    elif change["boundary"] != boundary or change["order"] != moved:
        raise ValueError("GPQA Long execution order or H12 checkpoint changed")
    return moved


def score(plan, state, inputs, variants, projection, long_job, *, pilot=None):
    import long_extension
    import short_queue

    configs = [v[0] for v in variants]
    assert [s["name"] for s in configs] == plan["arms"]
    assert state["weights"] == stamp(configs)
    short, panel, *later = state["panels"]
    assert short["status"] == "complete" and panel["name"] == "long"
    assert all(p["status"] == "queued" and not any(any(a["rows"]) for a in p["arms"]) for p in later)
    publish(state, stage="score", status="running")
    if panel["status"] == "queued":
        # Close only the audited Short batches. No additional generation is allowed here.
        short_queue.drain(plan, state, inputs[0], variants[0], expected=long_job[0]["batches"])
    if panel["status"] != "complete":
        for j in long_order(plan, state):
            measure(state, panel, inputs[1], j, variants[j], projection)
            if j == 0 and state.get("longPromotion"):
                long_extension.promote(state, inputs[1], long_job)
        validate(panel, inputs[1][1], configs)
        panel["audit"] = judge_panel(plan, panel)
        panel.update(status="complete", active=None, item=None, generated=0, updated=now())
        publish(state, stage="long-extension")
    validate(panel, inputs[1][1], configs)
    long_extension.run(plan, state, inputs[1], long_job)
    if pilot:
        publish(state, stage="h33-long")
        pilot(1)
    assert digest(read_row(GGUF, CLOSE)) == configs[0]["row"]
    publish(state, status="paused", stage="selection", resources=budget.snapshot())
    print("GPQA Long complete. Waiting for task selection. Math and Python remain idle.", flush=True)


def long_pacing(state, unpaced):
    """Keep the original plan intact and record an explicit change of timing regime."""
    previous = state.get("pacingChange")
    if not unpaced and previous is None:
        return LIMITS["duty"]
    short, panel = state["panels"][:2]
    if (short["status"] != "complete" or panel["name"] != "long" or
            state.get("profile") != LIMITS or state.get("stage") == "selection"):
        raise ValueError("Pacing changes require an open GPQA Long run with the original profile")
    if previous is None:
        if panel["status"] == "complete":
            raise ValueError("Cannot introduce a timing boundary after the primary panel")
        previous = {
            "at": now(),
            "from": LIMITS["duty"],
            "to": 1.0,
            "plan": state["plan"],
            "prior": {a["name"]: [n for n, r in zip(panel["ids"], a["rows"], strict=True) if r]
                      for a in panel["arms"] if any(a["rows"])},
        }
        state["pacingChange"] = previous
    if (previous["plan"] != state["plan"] or previous["from"] != LIMITS["duty"] or previous["to"] != 1.0):
        raise ValueError("Unexpected GPQA timing regime")
    for arm in panel["arms"]:
        prior = previous["prior"].get(arm["name"], [])
        for n, row in zip(panel["ids"], arm["rows"], strict=True):
            if n in prior:
                if not row or row.get("targetDuty", LIMITS["duty"]) != previous["from"]:
                    raise ValueError("Missing or modified paced measurement")
            elif row and (row.get("targetDuty") != 1.0 or row["pauseMs"] != 0):
                raise ValueError("Inconsistent unpaced measurement")
    return 1.0


def run(plan, state, inputs, long_job, *, pilot=None, unpaced=False):
    from unified_fit import fit_all

    assert load(spectral.PROGRESS)["status"] == "complete"
    if state.get("profile", LIMITS) != LIMITS:
        raise ValueError("The resource profile changed. Keep measurements separate.")
    budget.duty = long_pacing(state, unpaced)
    if LONG_PRIORITY.exists() or state.get("longOrderChange"):
        long_order(plan, state, load(LONG_PRIORITY) if LONG_PRIORITY.exists() else None)
        priority = state.get("longPromotion", {}).get("names", [])
        order = " → ".join(["H12", "Original", *priority, "H11"])
        print(f"GPQA Long: {order}. Preserving frozen arm indices.", flush=True)
    state["profile"] = LIMITS
    if state.get("pacingChange"):
        print("GPQA Long: no per-request sleeps. Preserving the recorded timing boundary.", flush=True)
        publish(state, resources=budget.snapshot())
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
        score(plan, state, inputs, variants, h52.projection(variants[:3]), long_job, pilot=pilot)
    except BaseException as exc:
        for panel in state["panels"]:
            if panel["status"] in ("running", "starting"):
                panel.update(status="interrupted", updated=now())
        publish(state, status="interrupted", error=type(exc).__name__, resources=budget.snapshot())
        raise
    finally:
        budget.observer = None


def check_long_hold(snapshot, resume):
    """Keep the saved Short checkpoint idle until the operator explicitly releases it."""
    if not LONG_HOLD.exists():
        if resume:
            raise ValueError("No GPQA Long hold to release")
        return
    expected = {"plan": snapshot["plan"], "weights": snapshot.get("weights"), "before": "long"}
    if load(LONG_HOLD) != expected:
        raise ValueError("The GPQA Long hold belongs to different inputs")
    if not resume:
        raise SystemExit("Paused before GPQA Long. Resume only after approval with --run --resume-long.")
    short, long, *later = snapshot["panels"]
    empty_interrupt = (
        snapshot.get("error") == "KeyboardInterrupt" and snapshot.get("stage") == "score"
        and long["status"] == "interrupted" and long["item"] == 0
    )
    if (short["status"] != "complete" or (long["status"] != "queued" and not empty_interrupt)
        or any(p["status"] != "queued" for p in later)
        or any(any(a["rows"]) for p in [long, *later] for a in p["arms"])):
        raise ValueError("Unexpected checkpoint at the GPQA Long boundary")
    LONG_HOLD.unlink()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--run", action="store_true", help="Finish H33 Short, then GPQA Long under the shared lock"
    )
    parser.add_argument("--resume-long", action="store_true", help="Release an approved GPQA Long hold")
    parser.add_argument("--no-pacing", action="store_true", help="Remove per-request sleeps for remaining Long rows")
    args = parser.parse_args()
    if args.resume_long and not args.run:
        parser.error("--resume-long requires --run")
    protocol, tasks = design()
    ultima.freeze(PLAN, protocol)
    if not REPORT.exists():
        save(REPORT, initial(protocol))
    snapshot = load(REPORT)
    check_state(protocol, snapshot)
    print(protocol["experiment"], len(NAMES), "arms,", protocol["generations"], "generations", flush=True)
    if args.run:
        with guard():
            if (LIB / "gpqa-focus-v1.json").exists() or REPORT.with_name("dimension-gpqa-focus-v1.json").exists():
                raise SystemExit("Frozen Long checkpoint. Resume the focused continuation via charge_runner.py.")
            from long_extension import prepare as prepare_long
            from short_queue import transaction

            snapshot = load(REPORT)
            if snapshot.get("stage") == "selection":
                raise SystemExit("GPQA complete. Math and Python require a separate selection.")
            if not args.resume_long:
                check_long_hold(snapshot, False)
            with transaction():
                job = prepare_long(protocol, snapshot, tasks)
            from h33_lane import prepare as prepare_h33
            from final_gpqa import prepare as prepare_final

            h33 = prepare_h33(protocol, snapshot, tasks, job)
            final = prepare_final(protocol, snapshot, tasks, job)
            h33(0)
            final(0)
            check_long_hold(snapshot, args.resume_long)

            def finish_long(index):
                h33(index)
                final(index)

            print("GPQA Long · 50 versions + 5 H33 policies + 4 final checks · stop before Math", flush=True)
            run(protocol, snapshot, tasks, job, pilot=finish_long, unpaced=args.no_pacing)
