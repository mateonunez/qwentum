"""Append-only Long continuation. Prior Short and Long reports stay byte-for-byte unchanged."""

import argparse
import os

import final_gpqa as final
import h33_lane as memory
import long_extension as ext
import short_queue
import temporal_gpqa as temporal
import temporal_schedule as scheduler
import unified as u
from resource_budget import LIMITS, budget
from short_coupling import require

ID = "gpqa-focus-v1"
PLAN = u.LIB / (ID + ".json")
REPORT = u.REPORT.with_name("dimension-" + ID + ".json")
STATIC = ["H16.3", "H29", "H37", "H7.3", "H16", "H16.2", "H25.3-E"]
ORDER = [*STATIC, *memory.NAMES, "H36"]
ARCHIVE = (u.REPORT, ext.REPORT, memory.REPORT, final.REPORT)


def history():
    return {path.name: u.digest(path.read_bytes()) for path in ARCHIVE}


def baseline(parent, extension, tasks, configs):
    p = parent["panels"][1]
    require(
        parent["status"] == p["status"] == "interrupted"
        and parent["error"] == "MemoryError"
        and p["arms"][p["active"]]["name"] == "H4-D"
        and p["ids"][p["item"]] == 39,
        "Expected the interrupted H4-D boundary",
    )
    ext.check_promotion(parent, u.load(ext.PLAN), extension)
    full, partial = [], {}
    for a in p["arms"] + extension["panels"][0]["arms"]:
        if all(a["rows"]):
            full.append(a)
        elif any(a["rows"]):
            partial[a["name"]] = [q for q, r in zip(p["ids"], a["rows"], strict=True) if r]
    require(
        len(full) == 22 and partial == {"H4-D": [32, 33]} and "promotedRows" in extension,
        "Unexpected Long coverage",
    )
    u.validate(dict(arms=full, budget=4096), tasks[1][1], [configs[a["name"]] for a in full])
    return full, partial


def design(parent, extension, tasks, configs):
    protocol, frozen = u.load(u.PLAN), u.load(u.FREEZE)
    ext.verify_inputs(protocol, parent, tasks)
    require(
        frozen["plan"] == parent["plan"]
        and u.stamp(frozen["configs"]) == parent["weights"]
        and parent["audit"] == frozen["audit"]
        and not u.LONG_HOLD.exists(),
        "Changed parent",
    )
    first = u.load(temporal.manifest(temporal.ID))
    require(
        all(u.stamp(u.load(temporal.manifest(k))) == seal for k, seal in scheduler.ALL_SEALS.items()),
        "Changed post-Long roster",
    )
    # Verify the full 59-way Short panel and both sealed policy anchors.
    _, seals = temporal.controls(first, tasks, dict(configs), ready=False)
    require(
        first["extension"] == u.stamp(u.load(ext.PLAN)) == extension["extension"]
        and first["final"] == u.stamp(u.load(final.PLAN))
        and first["h33"] == u.stamp(u.load(memory.PLAN)),
        "Changed decoder or Long plan",
    )
    full, partial = baseline(parent, extension, tasks, configs)
    prior = [a["name"] for a in full]
    all_names = [*configs, *memory.NAMES, *final.NAMES]
    require(
        len(set(all_names)) == 59 and len(set(prior + ORDER)) == 35 and set(ORDER) <= set(all_names),
        "Wrong Long roster",
    )
    for path in (memory.REPORT, final.REPORT):
        other = u.load(path)["panels"][1]
        require(
            other["status"] == "queued" and not any(any(a["rows"]) for a in other["arms"]),
            "Unexpected prior Long decisions",
        )
    return dict(
        id=ID,
        parent=parent["plan"],
        weights=parent["weights"],
        history=history(),
        profile=LIMITS,
        duty=1.0,
        criteria=protocol["criteria"],
        shortSeal=seals[0],
        prior=prior,
        partial=partial,
        deferred=[n for n in all_names if n not in prior + ORDER],
        arms=ORDER,
        generationCount=20 * len(ORDER),
        lanes=[{**protocol["lanes"][1], "order": list(range(len(ORDER)))}],
        roster=[n for n in all_names if n in prior + ORDER],
        successors=scheduler.ALL_SEALS,
        stopBefore="transfer",
        grouped=memory.NAMES,
        anchor=memory.BASE,
    ), full


def check(spec, state, prior, configs, keys):
    u.check_state(spec, state)
    panel = state["panels"][0]
    require(
        state["id"] == ID
        and state["profile"] == LIMITS
        and panel["n"] == len(keys)
        and panel["ids"] == spec["lanes"][0]["ids"],
        "Wrong focus checkpoint",
    )
    lookup = {a["name"]: a for a in panel["arms"]}
    original = prior[0]
    require(original["name"] == "Original", "Missing reference")
    # H33 writes one group per question, the other stages write one arm at a time.
    incomplete = False
    for group in [[n] for n in STATIC] + [memory.NAMES, ["H36"]]:
        for i, key in enumerate(keys):
            rows = [lookup[n]["rows"][i] for n in group]
            if all(r is None for r in rows):
                incomplete = True
                continue
            require(
                not incomplete
                and all(rows)
                and all(r.get("targetDuty") == 1 and r["pauseMs"] == 0 and r["sequence"] for r in rows),
                "Partial group, wrong pacing or non-contiguous checkpoint",
            )
            if group[0] in STATIC:
                pair = [dict(name="Original", rows=[original["rows"][i]]), dict(name=group[0], rows=rows)]
                u.validate(
                    dict(budget=panel["budget"], arms=pair), [key], [configs["Original"], configs[group[0]]]
                )
    anchor = lookup[memory.BASE]["rows"]
    if all(anchor):
        decoder = {**panel, "arms": [lookup[n] for n in memory.NAMES]}
        memory.validate(decoder, anchor, keys)
        cycle = lookup["H36"]
        if any(cycle["rows"]):
            validate_cycle(panel, cycle, lookup["H33.1"], anchor, keys)
    if state["status"] == "complete":
        require(
            not incomplete
            and state["stage"] == "selection"
            and panel["status"] == "complete"
            and panel["seal"] == u.stamp(panel["arms"]),
            "Invalid final seal",
        )


def validate_cycle(panel, cycle, unconditional, anchor, keys):
    for i, r in enumerate(cycle["rows"]):
        if r is None:
            continue
        base = anchor[i]
        chosen = unconditional["rows"][i] if r["trigger"] else base
        require(
            r["sequence"] == base["sequence"]
            and r["others"] == base["others"]
            and all(r[k] == chosen[k] for k in ("choice", "status", "emitted", "reasoning"))
            and r["emitted"] == base["emitted"] + r["extraTokens"] <= panel["budget"]
            and r["detectorMs"] >= 0
            and 0 < r["firstMs"] <= r["ms"]
            and (r["choice"] is None or r["status"] == ("correct" if r["choice"] == keys[i] else "wrong")),
            "Invalid H36 decision",
        )


def configs():
    known = {c["name"]: c for c in u.load(u.FREEZE)["configs"] + u.load(ext.PLAN)["configs"]}
    return known


def completed(tasks):
    """Supply only verified, complete arms to the three post-Long supplements."""
    expected, prior = design(u.load(u.REPORT), u.load(ext.REPORT), tasks, configs())
    spec, state = u.load(PLAN), u.load(REPORT)
    require(
        expected == spec and state["status"] == "complete" and scheduler.focus_complete(), "Focus incomplete"
    )
    check(spec, state, prior, with_h37(configs()), tasks[1][1])
    return roster(spec, prior, state["panels"][0])


def with_h37(known):
    return {
        **known,
        "H37": dict(name="H37", matrix=known["Original"]["matrix"], row=u.load(final.PLAN)["H37"]["row"]),
    }


def roster(spec, prior, panel):
    by_name = {a["name"]: a for a in prior + panel["arms"]}
    return [by_name[n] for n in spec["roster"]]


def prepare(*, stage):
    plan, parent = u.load(u.PLAN), u.load(u.REPORT)
    tasks = temporal.inputs(plan)
    known = configs()
    spec, prior = design(parent, u.load(ext.REPORT), tasks, known)
    with short_queue.transaction():
        job = ext.prepare(plan, parent, tasks)
    memory.prepare(plan, parent, tasks, job)
    _, _, _, projection, rule, head = final.freeze(plan, parent, tasks, job[0])
    known = with_h37(known)
    variants = {v[0]["name"]: v for v in job[2] if v[0]["name"] in STATIC}
    variants["H37"] = (known["H37"], variants[memory.BASE][1], head)
    for name in STATIC:
        cfg, matrix, row = variants[name]
        require(
            cfg == known[name]
            and cfg["matrix"] == u.digest(matrix) == known["Original"]["matrix"]
            and cfg["row"] == u.digest(row)
            and not cfg.get("layer38"),
            "Changed candidate " + name,
        )
    if stage and not PLAN.exists() and not REPORT.exists():
        u.ultima.freeze(PLAN, spec)
    require(spec == u.load(PLAN), "Changed focus protocol or archive")
    if stage and not REPORT.exists():
        state = u.initial(spec)
        state.update(id=ID, profile=LIMITS, stage="score")
        u.save(REPORT, state)
    state = u.load(REPORT)
    check(spec, state, prior, known, tasks[1][1])
    return spec, state, prior, known, tasks[1], variants, projection, rule


def execute(spec, state, prior, known, inputs, variants, projection, rule):
    panel = state["panels"][0]
    if state["status"] == "complete":
        return
    budget.duty = 1.0
    state.pop("error", None)
    panel["logName"] = ID
    arms = {a["name"]: a for a in panel["arms"]}

    def publish(*_, **updates):
        state.update(updated=u.now(), resources=budget.snapshot(), **updates)
        u.save(REPORT, state)

    def progress(decoder):
        panel.update(
            item=decoder["item"],
            generated=decoder["generated"],
            phase=decoder["phase"],
            active=ORDER.index(memory.NAMES[0]) if decoder.get("active") is not None else None,
        )
        publish()

    def cycle_progress(**updates):
        updates["active"] = ORDER.index("H36")
        panel.update(**updates)
        publish()

    try:
        budget.observer = publish
        panel.update(status="running", phase="static", active=None, item=None, generated=0)
        publish(status="running")
        for j, name in enumerate(STATIC):
            if not all(arms[name]["rows"]):
                u.measure(state, panel, inputs, j, variants[name], None, calibration=publish)
                check(spec, state, prior, known, inputs[1])
        anchor = arms[memory.BASE]["rows"]
        decoder = {**panel, "arms": [arms[n] for n in memory.NAMES]}
        if not all(decoder["arms"][0]["rows"]):
            memory.run_panel({}, decoder, anchor, variants[memory.BASE], inputs, on_update=progress)
        memory.validate(dict(decoder, status="complete"), anchor, inputs[1])
        # Reuse the exact H36 trigger and verified decision without running the deferred rotations.
        last = dict(panel, arms=[None, None, arms["H36"]])
        final.cycles(last, anchor, variants[memory.BASE], inputs, decoder, projection, rule, cycle_progress)
        check(spec, state, prior, known, inputs[1])
        require(
            all(all(a["rows"]) for a in panel["arms"])
            and history() == spec["history"]
            and u.digest(u.read_row(u.GGUF, u.CLOSE)) == known["Original"]["row"],
            "Incomplete or changed Long run",
        )
        combined = dict(panel, arms=roster(spec, prior, panel))
        panel["audit"] = u.judge_panel(spec, combined)
        for a, s in zip(combined["arms"], panel["audit"], strict=True):
            s["name"] = a["name"]
        panel.update(
            status="complete",
            item=None,
            generated=0,
            active=None,
            phase="complete",
            seal=u.stamp(panel["arms"]),
        )
        state.update(status="complete", stage="selection")
        check(spec, state, prior, known, inputs[1])
        publish()
    except BaseException as exc:
        panel.update(status="interrupted")
        publish(status="interrupted", error=type(exc).__name__)
        raise
    finally:
        budget.observer = None


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    args = parser.add_mutually_exclusive_group(required=True)
    args.add_argument("--stage", action="store_true")
    args.add_argument("--worker", action="store_true")
    opt = parser.parse_args()
    with u.guard():
        if opt.stage:
            spec, state, *_ = prepare(stage=True)
            print(u.stamp(spec), state["status"], spec["arms"], "No inference")
        else:
            require(
                (u.CACHE / "gpqa-focus-owner").read_text() == str(os.getppid()), "Requires power supervisor"
            )
            execute(*prepare(stage=False))
