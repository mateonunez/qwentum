"""Paired GPQA Long continuation. Preparation verifies saved inputs without running inference."""

import short_coupling as coupling
import short_queue as queue
import unified as main
from resource_budget import LIMITS, budget
from short_candidates import candidates
from short_coupling import read, require, stamp

PLAN = main.LIB / "long-extension-v1.json"
REPORT = main.REPORT.with_name("dimension-long-extension-v1.json")
PROMOTION = main.LIB / "long-promotion-v1.json"


def verify_inputs(plan, parent, inputs):
    main.check_state(plan, parent)
    require(__debug__ and plan == read(main.PLAN), "Require normal Python and the frozen protocol")
    require(parent["profile"] == LIMITS, "Resource settings changed")
    require(all(p["status"] == "queued" and not any(any(a["rows"]) for a in p["arms"])
                for p in parent["panels"][2:]), "Unexpected transfer-task measurements")
    for lane, (prompts, keys) in zip(plan["lanes"][:2], inputs[:2], strict=True):
        require(stamp(prompts) == lane["prompts"] and main.digest(bytes(keys)) == lane["targets"]
                and len(keys) == len(prompts) == len(lane["ids"]), "Changed GPQA inputs")
    lane = plan["lanes"][1]
    require(lane["name"] == "long" and lane["budget"] == 4096 and len(lane["ids"]) == 20,
            "Unexpected Long design")


def prepare(plan, parent, inputs):
    """Rebuild the Short interventions, including the two internal layers of H23 and H24."""
    verify_inputs(plan, parent, inputs)
    frozen = read(main.FREEZE)
    source, controls, known = queue.sources(plan, frozen)
    require(parent["weights"] == source["weights"] and parent["audit"] == frozen["audit"],
            "Primary variants changed")
    batches = queue.load_roster(source, known)
    saved = read(queue.REPORT)
    short = parent["panels"][0]
    require(short["status"] == "complete" and stamp(short["arms"]) == saved["checkpoint"]
            and len(batches) == 4 and [b["id"] for b in batches] == saved["accepted"]
            and set(saved["accepted"]) == set(saved["audits"]), "Incomplete Short checkpoint")
    tail = queue.admit(saved, batches, source)
    previous, _ = candidates(plan, frozen)
    require([v[0] for v in previous] == read(main.LIB / "short-extension-v1.json")["configs"],
            "Changed Short v1")
    h24 = coupling.build_variants(read(coupling.PLAN), frozen, previous)
    manifest = read(main.LIB / "short-extension-v2-weights.json")
    require(manifest == dict(extension=stamp(read(coupling.PLAN)), previous=stamp(read(coupling.FIRST)),
                             configs=[v[0] for v in h24]), "Changed H24 layers")
    matrix = previous[0][1]
    extra = previous + h24 + [
        (cfg, matrix, queue.payload(cfg["row"]).read_bytes())
        for batch in batches for cfg in batch["spec"]["configs"]
    ]
    for cfg, weights, close in extra:
        require(main.digest(weights) == cfg["matrix"] and main.digest(close) == cfg["row"],
                "Changed weights for " + cfg["name"])
    configs = [v[0] for v in extra]
    arms = [*short["arms"], *controls.values(), *tail["arms"]]
    names = [a["name"] for a in arms]
    require(len(configs) == 19 and len(names) == len(set(names)) == 50
            and names == [c["name"] for c in frozen["configs"] + configs]
            and all(len(a["rows"]) == 11 and all(a["rows"]) for a in arms), "Incomplete Short roster")
    main.validate({**short, "arms": arms}, inputs[0][1], frozen["configs"] + configs)
    lane = plan["lanes"][1]
    spec = dict(version=1, parent=parent["plan"], weights=parent["weights"], profile=LIMITS,
                shortRows=stamp(arms), batches=saved["accepted"], references=source["references"],
                lane="long", ids=lane["ids"], budget=lane["budget"], prompts=lane["prompts"],
                targets=lane["targets"], configs=configs, criteria=plan["criteria"],
                order=list(range(len(configs))), generations=len(lane["ids"]) * len(configs),
                stopBefore="math", reference="Original")
    main.ultima.freeze(PLAN, spec)
    protocol = dict(arms=[c["name"] for c in configs], lanes=[lane])
    report = main.initial(protocol)
    report.update(extension=stamp(spec), parent=spec["parent"], weights=spec["weights"],
                  shortRows=spec["shortRows"], profile=LIMITS, stage="score")
    if REPORT.exists():
        saved_report = read(REPORT)
        require(all(report[k] == saved_report[k] for k in
                    ("plan", "extension", "parent", "weights", "shortRows", "profile")),
                "Different Long extension")
        main.check_state(protocol, saved_report)
        report = saved_report
    else:
        require(parent["panels"][1]["status"] == "queued", "Missing extension checkpoint")
        main.save(REPORT, report)
    change = parent.get("longOrderChange")
    if change:
        request = read(PROMOTION)
        if change["boundary"]["completed"] == request["boundary"] or "longPromotion" in parent:
            register(parent, spec, report, request)
    return spec, report, extra


def register(parent, spec, report, request):
    """Bind the schedule amendment to the frozen Short leaderboard and this H12 checkpoint."""
    change = parent["longOrderChange"]
    require(request["extension"] == stamp(spec) == report["extension"]
            and request["shortRows"] == spec["shortRows"]
            and request["boundary"] == change["boundary"]["completed"]
            and change["order"][:5] == [30, 29, 28, 0, 27]
            and (request["after"], request["before"]) == ("Original", "H11")
            and parent.get("longPromotion", request) == request, "Changed promotion request")
    for source in ("h33-v1", "gpqa-final-v1"):
        short = read(REPORT.with_name(f"dimension-{source}.json"))["panels"][0]
        require(short["status"] == "complete" and stamp(short["arms"]) == request["shortPolicies"][source],
                "Changed Short policies")
    names = request["names"]
    require(len(names) == len(set(names)) == 3 and
            all(any(c["name"] == name for c in spec["configs"]) for name in names), "Unknown promotion")
    if "longPromotion" not in parent:
        require(not any(any(a["rows"]) for a in parent["panels"][1]["arms"][1:28])
                and not any(any(a["rows"]) for a in report["panels"][0]["arms"]),
                "Promotion window closed")
        parent["longPromotion"] = request


def promotion_indices(spec, parent):
    return [next(i for i, c in enumerate(spec["configs"]) if c["name"] == name)
            for name in parent["longPromotion"]["names"]]


def check_promotion(parent, spec, state):
    """No copies of results. Validate the early measurements in their original extension slots."""
    primary = parent["panels"][1]
    order = parent["longOrderChange"]["order"]
    prior = [primary["arms"][j] for j in order[:4]]
    require(all(all(arm["rows"]) for arm in prior), "Original or H12 is incomplete")
    boundary = dict(request=stamp(parent["longPromotion"]), reference=stamp(prior))
    require(state.get("promotion", boundary) == boundary, "Changed Long priority checkpoint")
    panel = state["panels"][0]
    indices = promotion_indices(spec, parent)
    selected = [panel["arms"][i] for i in indices]
    if "promotedRows" in state:
        require(state.get("promotion") == boundary and all(all(a["rows"]) for a in selected)
                and stamp(selected) == state["promotedRows"], "Changed promoted answers")
    else:
        require(not any(any(primary["arms"][j]["rows"]) for j in order[4:])
                and not any(any(a["rows"]) for i, a in enumerate(panel["arms"]) if i not in indices),
                "Unexpected answers outside the promotion")
        if "promotion" not in state:
            require(not any(any(a["rows"]) for a in selected), "Unbound promoted answers")
            state["promotion"] = boundary
    return indices, selected


def promote(parent, inputs, job):
    """Run only the three already admitted static rows, under the primary worker's lock."""
    from repetition import longest_repeat, verified_observations

    spec, state, variants = job
    indices, selected = check_promotion(parent, spec, state)
    if "promotedRows" in state:
        return
    primary = parent["panels"][1]
    panel = state["panels"][0]
    panel["logName"] = "long-extension-v1"
    if "repeatChecks" not in panel:
        path = main.CACHE / "long-original-loop-checks.json"
        panel["repeatChecks"] = {"Original": verified_observations(path, primary)}
    original = read(main.FREEZE)["configs"][0]
    require(budget.duty == 1.0 and all(spec["configs"][j]["matrix"] == original["matrix"]
            and not spec["configs"][j].get("layer38") for j in indices), "Unexpected promotion settings")
    prior = budget.observer

    def publish(*_, **changes):
        state.update(changes, updated=main.now(), resources=budget.snapshot())
        main.save(REPORT, state)

    def finished(name, question, tokens, sequence):
        checks = panel["repeatChecks"].setdefault(name, {})
        checks[str(question)] = dict(sequence=sequence, repeat=longest_repeat(tokens))

    primary.update(status="running", active=None, item=None, generated=0)
    main.publish(parent, stage="long-priority")
    try:
        state.pop("error", None)
        budget.observer = publish
        publish(status="running", stage="priority")
        for j in indices:
            if not all(panel["arms"][j]["rows"]):
                main.measure(state, panel, inputs, j, variants[j], None, calibration=publish, finished=finished)
            paired = {**primary, "arms": [primary["arms"][0], panel["arms"][j]]}
            main.validate(paired, inputs[1], [original, spec["configs"][j]])
        check_promotion(parent, spec, state)
        panel.update(status="waiting", active=None, item=None, generated=0)
        publish(status="waiting", stage="score", promotedRows=stamp(selected))
    except BaseException as exc:
        panel.update(status="interrupted")
        publish(status="interrupted", error=type(exc).__name__)
        raise
    finally:
        budget.observer = prior
    main.publish(parent, stage="score", resources=budget.snapshot())


def run(plan, parent, inputs, job):
    spec, state, variants = job
    primary = parent["panels"][1]
    (panel,) = state["panels"]
    panel["logName"] = "long-extension-v1"
    require(primary["status"] == "complete" and all(all(a["rows"]) for a in primary["arms"]),
            "Primary Long is incomplete")
    if parent.get("longPromotion"):
        require("promotedRows" in state, "Missing promoted measurements")
        check_promotion(parent, spec, state)
    checkpoint = stamp(primary["arms"])
    require(state.get("checkpoint", checkpoint) == checkpoint, "Changed primary Long answers")
    state["checkpoint"] = checkpoint
    frozen = read(main.FREEZE)["configs"]
    old = budget.observer

    def publish(*_, **changes):
        state.update(changes, updated=main.now(), resources=budget.snapshot())
        main.save(REPORT, state)

    try:
        budget.observer = publish
        state.pop("error", None)
        if state["status"] != "complete":
            publish(status="running")
            for j in spec["order"]:
                if all(panel["arms"][j]["rows"]):
                    continue
                main.measure(state, panel, inputs, j, variants[j], None, calibration=publish)
                combined = {**primary, "arms": [*primary["arms"], panel["arms"][j]]}
                main.validate(combined, inputs[1], [*frozen, spec["configs"][j]])
        combined = {**primary, "arms": [*primary["arms"], *panel["arms"]]}
        main.validate(combined, inputs[1], frozen + spec["configs"])
        require(stamp(primary["arms"]) == checkpoint, "Primary rows changed")
        if state["status"] != "complete":
            panel["audit"] = main.judge_panel(plan, combined)
            for summary, arm in zip(panel["audit"], combined["arms"], strict=True):
                summary["name"] = arm["name"]
            panel.update(status="complete", item=None, active=None, generated=0)
            publish(status="complete", stage="complete")
    except BaseException as exc:
        panel.update(status="interrupted")
        publish(status="interrupted", error=type(exc).__name__)
        raise
    finally:
        budget.observer = old


if __name__ == "__main__":
    with main.guard(), queue.transaction():
        plan, inputs = main.design()
        spec, report, _ = prepare(plan, read(main.REPORT), inputs)
        print("Verified 550 Short rows", spec["shortRows"], "Long supplement", stamp(spec),
              report["status"], spec["generations"], flush=True)
