"""Frozen post-Long GPQA supplement. Admission never starts the engine."""

import argparse
import sys
from pathlib import Path

import numpy as np

import final_gpqa
import h33_lane
import long_extension
import short_queue
import unified as u
from phases import raw
from resource_budget import LIMITS, budget
from short_coupling import require
from short_h16 import HASHES

ROOT = Path(__file__).resolve().parents[1]
ID = "gpqa-temporal-v1"
FOLLOWUP = "gpqa-temporal-v2"
INTERFERENCE = "gpqa-temporal-v3"
H38_NAMES = ["H38-C", "H38.1", "H38.2"]
H38_CONTROLS = ["Original", "H31", "H31.1", "H7.2", "H7-3D"]
H38_BUILDER = "fd3eef3a25304c37d3d3124e16e5395d09aa5b9b20ac0c2d9891765e11612668"
SECOND_SEAL = "15fd099eb0c74fdc4d2b1027ad85da5e59e3f043cd66d50f1eb41f7ac615698f"
SECOND_BUILDER = "138ac9640146084619fe749f45420cd1d691affb168f4edd07274618bd6984fb"
FIRST_SEAL = "dd673be6e67d1d04bc56e7d2da13deb77436179b1f093fe447562cd167acec49"


def manifest(batch):
    return u.LIB / (batch + ".json")


def report(batch):
    return u.REPORT.with_name("dimension-" + batch + ".json")


BUILDER = "ac97044fc24f78fda25be170ce8408fc7fa1bd3974183e1a734b642a94d95f20"
NAMES = ["H16.4", "H16.5"]
REFERENCES = ["Original", "H16.1", "H16", "H16.2", "H16.3", "H31", "H31.1"]


def inputs(parent):
    # Recreate just the two GPQA inputs. No transfer or calibration jobs.
    require((u.LIB / "confirmation-plan.json").is_file(), "Missing prompt freeze")
    source, prompts, keys = u.prepare()
    require(u.stamp(source) == parent["source"], "Changed engine or tokenizer")
    result = []
    for lane in parent["lanes"][:2]:
        ii = [q - 13 for q in lane["ids"]]
        p, k = [prompts[i] for i in ii], [keys[i] for i in ii]
        require(
            u.stamp(p) == lane["prompts"]
            and u.digest(bytes(k)) == lane["targets"]
            and all(x[-1] == u.OPEN and len(x) + lane["budget"] <= u.CONTEXT for x in p),
            "Changed prompt, grading key or context",
        )
        result.append((p, k))
    return result


def build(batch):
    path = ROOT / "research/h16_temporal.py"
    require(__debug__ and u.digest(path.read_bytes()) == BUILDER, "Temporal builder changed")
    sys.path.insert(0, str(ROOT))
    names, sha_builder = NAMES, BUILDER
    if batch in (FOLLOWUP, INTERFERENCE):
        names, sha_builder = ["H31.2", "H31.3", "H31.4"], SECOND_BUILDER
        path = ROOT / "research/h31_temporal.py"
        require(u.digest(path.read_bytes()) == sha_builder, "H31 temporal builder changed")
        if batch == INTERFERENCE:
            names, sha_builder = H38_NAMES, H38_BUILDER
            path = ROOT / "research/h38_interference.py"
            require(u.digest(path.read_bytes()) == sha_builder, "H38 builder changed")
            from research import h38_interference as research
        else:
            from research import h31_temporal as research
    else:
        require(batch == ID, "Unknown supplement")
        from research import h16_temporal as research

    require(Path(research.__file__).resolve() == path, "Unexpected research module")
    parent, weights, ext = map(u.load, (u.PLAN, u.FREEZE, long_extension.PLAN))
    require(
        u.stamp(parent) == weights["plan"] == ext["parent"]
        and u.stamp(weights["configs"]) == ext["weights"]
        and weights["profile"] == ext["profile"] == LIMITS,
        "Parent protocol changed",
    )
    known = {c["name"]: c for c in weights["configs"] + ext["configs"]}
    matrix = u.digest(raw)
    require(
        len(known) == 50
        and known["H16.1"]["row"] == HASHES["H16.1"]
        and all(known[n]["matrix"] == matrix and not known[n].get("layer38") for n in REFERENCES),
        "Incompatible frozen controls",
    )
    if batch in (FOLLOWUP, INTERFERENCE):
        require(
            u.stamp(u.load(manifest(ID))) == FIRST_SEAL
            and known["H31"]["row"] == research.HASHES["H31"]
            and known["H31.1"]["row"] == research.ROW_HASH,
            "Changed H31 or preceding plan",
        )
    if batch == INTERFERENCE:
        require(
            u.stamp(u.load(manifest(FOLLOWUP))) == SECOND_SEAL
            and all(known[n]["matrix"] == matrix and not known[n].get("layer38") for n in H38_CONTROLS),
            "Changed v2 or incompatible H38 donors",
        )
    rows, audit = research.build()
    require(list(rows) == names and len(set(rows.values())) == len(names), "Unexpected builder output")
    configs = []
    for name in names:
        targets = research.TARGETS if name != "H31.4" else [128, 192, 128, 512, 512, None]
        count = sum(t + 1 if t is not None else 513 for t in targets)
        a = audit[name]
        sha = u.digest(rows[name])
        require(
            sha == research.EXPECTED[name] == a["hash"]
            and sha not in {c["row"] for c in known.values()}
            and a["targets"] == targets
            and a["constraints"] == count
            and a["norm"] <= 0.419861223
            and a["scales"] == [round(0.95 + i * 0.005, 6) for i in range(21)]
            and len(a["minMargins"]) == 21
            and min(a["minMargins"]) > 0,
            "Failed temporal certificate",
        )
        configs.append(dict(name=name, matrix=matrix, row=sha))
    lanes = [{**lane, "order": list(range(len(names)))} for lane in parent["lanes"][:2]]
    require(
        [(l["name"], len(l["ids"]), l["budget"]) for l in lanes] == [("short", 11, 1024), ("long", 20, 4096)],
        "Unexpected GPQA design",
    )
    spec = dict(
        id=batch,
        builder=sha_builder,
        parent=ext["parent"],
        weights=ext["weights"],
        profile=LIMITS,
        extension=u.stamp(ext),
        shortRows=ext["shortRows"],
        h33=u.stamp(u.load(h33_lane.PLAN)),
        final=u.stamp(u.load(final_gpqa.PLAN)),
        arms=names,
        configs=configs,
        audit=audit,
        controls=REFERENCES,
        info=research.INFO,
        lanes=lanes,
        criteria=parent["criteria"],
        generations=len(names) * sum(len(l["ids"]) for l in lanes),
        tokenCap=len(names) * sum(len(l["ids"]) * l["budget"] for l in lanes),
        duty=1.0,
        after="selection",
        stopBefore="transfer",
    )
    if batch == FOLLOWUP:
        spec.update(after=FIRST_SEAL, controls=REFERENCES + NAMES, dependency=BUILDER)
        require(
            not {c["row"] for c in configs} & {c["row"] for c in u.load(manifest(ID))["configs"]},
            "Repeated v1 row",
        )
    if batch == INTERFERENCE:
        spec.update(
            after=SECOND_SEAL,
            controls=H38_CONTROLS,
            dependencies=[BUILDER, SECOND_BUILDER],
            contrast="Opposite signed initial CLOSE logit shifts vs H38-C on matched prompts",
        )
        prior = {c["row"] for key in (ID, FOLLOWUP) for c in u.load(manifest(key))["configs"]}
        require(not prior.intersection(c["row"] for c in configs), "Repeated temporal row")
    return spec, [(cfg, raw, rows[cfg["name"]]) for cfg in configs], known


def complete_panel(panel, lane, names):
    require(
        panel["status"] == "complete"
        and panel["ids"] == lane["ids"]
        and panel["budget"] == lane["budget"]
        and panel["n"] == len(lane["ids"])
        and [a["name"] for a in panel["arms"]] == names
        and all(len(a["rows"]) == panel["n"] and all(a["rows"]) for a in panel["arms"]),
        "Incomplete or incompatible panel",
    )
    return panel["arms"]


def controls(spec, tasks, known, *, ready):
    focused = ready and (u.LIB / "gpqa-focus-v1.json").exists()
    plan, parent, ext = map(u.load, (u.PLAN, u.REPORT, long_extension.PLAN))
    u.check_state(plan, parent)
    require(
        parent["plan"] == spec["parent"]
        and parent["weights"] == spec["weights"]
        and parent["profile"] == LIMITS
        and not u.LONG_HOLD.exists()
        and all(
            p["status"] == "queued" and not any(any(a["rows"]) for a in p["arms"])
            for p in parent["panels"][2:]
        ),
        "Unexpected parent or transfer state",
    )
    short, lengthy = parent["panels"][:2]
    promotion = u.load(long_extension.PROMOTION)
    require(
        parent.get("longPromotion") == promotion and promotion["extension"] == spec["extension"],
        "Unexpected priority protocol",
    )
    queue = u.load(short_queue.REPORT)
    _, prior, _ = short_queue.sources(plan, u.load(u.FREEZE))
    require(
        queue["status"] == "complete"
        and queue["accepted"] == ext["batches"]
        and queue["checkpoint"] == u.stamp(short["arms"]),
        "Short queue changed",
    )
    first = short["arms"] + list(prior.values()) + queue["panels"][0]["arms"]
    require(u.stamp(first) == spec["shortRows"], "Short rows changed")
    panels = [first]
    if ready and not focused:
        require(
            parent["status"] == "paused" and parent["stage"] == "selection",
            "Waiting for all Long jobs and selection boundary",
        )
        extra = u.load(long_extension.REPORT)
        require(
            extra["status"] == "complete"
            and extra["extension"] == spec["extension"]
            and extra["checkpoint"] == u.stamp(lengthy["arms"])
            and "promotedRows" in extra,
            "Long extension is incomplete",
        )
        long_extension.check_promotion(parent, ext, extra)
        panels.append(lengthy["arms"] + extra["panels"][0]["arms"])
    h33, final = u.load(h33_lane.REPORT), u.load(final_gpqa.REPORT)
    for name, state in (("h33", h33), ("final", final)):
        require(
            state["plan"] == spec[name]
            and all(state[k] == spec[k] for k in ("parent", "weights", "profile", "shortRows"))
            and (not ready or focused or state["status"] == "complete"),
            "Decoder supplement changed or incomplete",
        )
    result, seals = [], []
    for i, arms in enumerate(panels):
        lane = spec["lanes"][i]
        main = {**parent["panels"][i], "arms": arms}
        complete_panel(main, lane, list(known))
        keys = tasks[i][1]
        u.validate(main, keys, list(known.values()))
        refs = {a["name"]: a for a in arms if a["name"] in REFERENCES}
        base = refs["H16.3"]["rows"]
        checks, last = h33["panels"][i], final["panels"][i]
        for tag, block, path in (("h33-v1", checks, h33_lane.PLAN), ("gpqa-final-v1", last, final_gpqa.PLAN)):
            complete_panel(block, lane, u.load(path)["arms"])
            if i == 0:
                require(u.stamp(block["arms"]) == promotion["shortPolicies"][tag], "Changed Short policies")
        require(
            checks["anchor"] == u.stamp(base) and last["anchor"] == u.stamp([base, checks["arms"]]),
            "Unmatched decoder controls",
        )
        h33_lane.validate(checks, base, keys)
        final_gpqa.validate(last, base, keys)
        all_arms = arms + checks["arms"] + last["arms"]
        require(len(set(a["name"] for a in all_arms)) == len(all_arms) == 59, "Unexpected roster")
        seals.append(u.stamp(all_arms))
        result.append(refs)
    if focused:
        import gpqa_focus
        arms = gpqa_focus.completed(tasks)
        panels.append(arms)
        seals.append(u.stamp(arms))
        refs = {a["name"]: a for a in arms if a["name"] in REFERENCES}
        require(set(refs) == set(REFERENCES), "Missing post-Long reference")
        result.append(refs)
    predecessors = {ID: (), FOLLOWUP: (ID,), INTERFERENCE: (ID, FOLLOWUP)}
    for batch in predecessors[spec["id"]] if ready else ():
        first, saved = u.load(manifest(batch)), u.load(report(batch))
        require(
            saved["status"] == "complete" and saved["stage"] == "review" and saved["seals"] == seals,
            f"{batch} not sealed on this GPQA checkpoint",
        )
        checkpoint(first, saved, result, tasks, known, seals)
        known.update({c["name"]: c for c in first["configs"]})
        for i, panel in enumerate(saved["panels"]):
            result[i].update({a["name"]: a for a in panel["arms"]})
        seals.append(u.stamp(saved["panels"]))
    if spec["id"] == INTERFERENCE:
        result = [{a["name"]: a for a in arms if a["name"] in H38_CONTROLS} for arms in panels]
    return result, seals


def initial_contrast(panel):
    """Signed score changes from three replays of the same initial prefix."""
    require([a["name"] for a in panel["arms"]] == H38_NAMES, "Unexpected H38 order")
    shifts = []
    for q, *rows in zip(panel["ids"], *(a["rows"] for a in panel["arms"]), strict=True):
        require(len({r["others"] for r in rows}) == 1, "Mismatched initial prefix")
        base, plus, minus = [r["stopLogit"] for r in rows]
        require(np.isfinite([base, plus, minus]).all(), "Missing initial CLOSE logit")
        x, y = plus - base, minus - base
        shifts.append(dict(id=q, plus=x, minus=y, opposed=x * y < 0))
    return dict(shifts=shifts, opposed=sum(r["opposed"] for r in shifts))


def paired_audit(panel, refs, criteria):
    """Question bootstrap within one budget. Only Original determines the common gate."""
    draws = np.random.default_rng(criteria["seed"]).integers(
        0, panel["n"], (criteria["bootstrapDraws"], panel["n"])
    )
    alpha = (1 - criteria["confidence"]) / 2
    summaries = {}
    choices = dict(refs)
    for arm in panel["arms"]:
        summaries[arm["name"]] = comparisons = {}
        comparisons_to = choices
        if arm["name"] == "H38.1":
            comparisons_to = {**choices, "H38.2": next(a for a in panel["arms"] if a["name"] == "H38.2")}
        for name, ref in comparisons_to.items():
            pair = {**panel, "arms": [ref, arm]}
            audit = u.judge_panel({"criteria": criteria}, pair)[1]
            before, after = ref["rows"], arm["rows"]
            diff = np.array(
                [
                    int(y["status"] == "correct") - int(x["status"] == "correct")
                    for x, y in zip(before, after, strict=True)
                ]
            )
            audit["accuracyCI"] = np.quantile(100 * diff[draws].mean(axis=1), [alpha, 1 - alpha]).tolist()
            for field in ("invalid", "unfinished"):
                audit["new" + field.title()] = [
                    n
                    for n, x, y in zip(panel["ids"], before, after, strict=True)
                    if x["status"] != field and y["status"] == field
                ]
            total = diff.sum()
            audit["omitOneNet"] = [int(total - diff.max()), int(total - diff.min())]
            if arm["name"] == "H31.4":
                audit["earlierWrong"] = [
                    q
                    for q, x, y in zip(panel["ids"], before, after, strict=True)
                    if y["status"] == "wrong" and y["reasoning"] < x["reasoning"]
                ]
            if name != "Original":
                del audit["passed"]
            comparisons[name] = audit
        choices[arm["name"]] = arm
    return summaries


def checkpoint(spec, state, refs, tasks, known, seals):
    u.check_state(spec, state)
    require(
        state["id"] == spec["id"] and state["profile"] == LIMITS and state["shortSeal"] == seals[0],
        "Unmatched saved measurements",
    )
    pending = False
    for i, panel in enumerate(state["panels"]):
        for j, arm in enumerate(panel["arms"]):
            for k, row in enumerate(arm["rows"]):
                if row is None:
                    pending = True
                    continue
                require(
                    not pending
                    and i < len(refs)
                    and state.get("seals") == seals
                    and row["targetDuty"] == 1
                    and row["pauseMs"] == 0
                    and row["sequence"],
                    "Out-of-order measurement or reference drift",
                )
                match = [{"name": n, "rows": [refs[i][n]["rows"][k]]} for n in refs[i]]
                u.validate(
                    {**panel, "arms": match + [{"name": arm["name"], "rows": [row]}]},
                    [tasks[i][1][k]],
                    [known[n] for n in refs[i]] + [spec["configs"][j]],
                )
        if panel["status"] == "complete":
            require(not pending and panel["seal"] == u.stamp(panel["arms"]), "Changed completed supplement")
    if state["status"] == "complete":
        require(not pending and all(p["status"] == "complete" for p in state["panels"]), "Missing result")


def execute(spec, state, tasks, variants, known, refs, seals):
    require(
        len(seals) == {ID: 2, FOLLOWUP: 3, INTERFERENCE: 4}[spec["id"]]
        and state.get("seals", seals) == seals,
        "Both GPQA checkpoints are required",
    )
    checkpoint(spec, state, refs, tasks, known, seals)
    if state["status"] == "complete":
        return
    state["seals"] = seals
    state.pop("error", None)
    budget.duty = spec["duty"]

    def publish(*_, **changes):
        state.update(changes, updated=u.now(), resources=budget.snapshot())
        u.save(report(spec["id"]), state)

    budget.observer = publish
    panel = None
    try:
        for i, panel in enumerate(state["panels"]):
            if panel["status"] == "complete":
                continue
            panel["logName"] = spec["id"] + "-" + panel["name"]
            publish(status="running", stage=panel["name"])
            for j, variant in enumerate(variants):
                if not all(panel["arms"][j]["rows"]):
                    u.measure(state, panel, tasks[i], j, variant, None, calibration=publish)
                require(all(panel["arms"][j]["rows"]), "Incomplete temporal variant")
                checkpoint(spec, state, refs, tasks, known, seals)
            audit = paired_audit(panel, refs[i], spec["criteria"])
            if spec["id"] == INTERFERENCE:
                panel["initialContrast"] = initial_contrast(panel)
            panel.update(
                audit=audit,
                seal=u.stamp(panel["arms"]),
                status="complete",
                active=None,
                item=None,
                generated=0,
            )
            publish()
        require(u.digest(u.read_row(u.GGUF, u.CLOSE)) == known["Original"]["row"], "Original changed")
        publish(status="complete", stage="review")
    except BaseException as exc:
        if panel and panel["status"] != "complete":
            panel.update(status="interrupted")
        publish(status="interrupted", error=type(exc).__name__)
        raise
    finally:
        budget.observer = None


def prepare(batch, *, stage=False):
    plan_path, report_path = manifest(batch), report(batch)
    spec, variants, known = build(batch)
    tasks = inputs(u.load(u.PLAN))
    refs, seals = controls(spec, tasks, known, ready=not stage)
    if stage and not plan_path.exists() and not report_path.exists():
        u.ultima.freeze(plan_path, spec)
    require(u.load(plan_path) == spec, "Changed supplement protocol")
    if stage and not report_path.exists():
        state = u.initial(spec)
        state.update(id=batch, shortSeal=seals[0], stage="post-long", profile=LIMITS)
        u.save(report(spec["id"]), state)
    state = u.load(report_path)
    checkpoint(spec, state, refs, tasks, known, seals)
    return spec, state, tasks, variants, known, refs, seals


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("batch", choices=(ID, FOLLOWUP, INTERFERENCE))
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--stage", action="store_true")
    mode.add_argument("--worker", action="store_true")
    args = parser.parse_args()
    if args.stage:
        spec, state, *_ = prepare(args.batch, stage=True)
        print(args.batch, u.stamp(spec), state["status"], spec["generations"], "No inference.")
    else:
        import temporal_schedule

        with u.guard():
            temporal_schedule.verify_worker(args.batch)
            execute(*prepare(args.batch))
