"""Last paired GPQA supplement. Independent of the original and H33 checkpoint files."""

import tempfile
from pathlib import Path
from time import perf_counter

import h33_lane as memory
import long_extension
import numpy as np
import short_queue
import unified as u
from final_methods import consensus, methods, rotate, signals, triggered
from phases import ids
from resource_budget import LIMITS, budget
from short_coupling import require

PLAN = u.LIB / "gpqa-final-v1.json"
REPORT = u.REPORT.with_name("dimension-gpqa-final-v1.json")
NAMES = ["H34.1", "H34-Control", "H36", "H37"]
SHIFTS = [[0, 1, 2, 3], [0, 0, 0, 0]]


def freeze(plan, parent, tasks, spec):
    """Build the final plan from immutable inputs only, without an inference session."""
    long_extension.verify_inputs(plan, parent, tasks)
    require(
        spec["parent"] == parent["plan"]
        and spec["weights"] == parent["weights"]
        and spec["shortRows"] == u.load(memory.PLAN)["shortRows"],
        "Changed source",
    )
    cfg = next(c for c in spec["configs"] if c["name"] == memory.BASE)
    row, audit, projection, rule = methods()
    require(
        audit["row"] not in [c["row"] for c in u.load(u.FREEZE)["configs"] + spec["configs"]],
        "Duplicate H37 row",
    )
    require(cfg["matrix"] == u.load(memory.PLAN)["matrix"], "Wrong source matrix")
    questions = [[[rotate(prompt, s) for s in range(4)] for prompt in prompts] for prompts, _ in tasks[:2]]
    require(
        all(len({tuple(z) for z in versions}) == 4 for p in questions for versions in p),
        "Rotation must move four different option texts",
    )
    design = dict(
        version=1,
        parent=parent["plan"],
        weights=parent["weights"],
        shortRows=spec["shortRows"],
        longExtension=u.stamp(spec),
        h33=u.stamp(u.load(memory.PLAN)),
        arms=NAMES,
        profile=LIMITS,
        reference=memory.BASE,
        lanes=plan["lanes"][:2],
        stopBefore="math",
        H37=audit,
        H36=rule,
        H341=dict(
            shifts=SHIFTS,
            promptDigests=list(map(u.stamp, questions)),
            checkpoint=0,
            reserve=4,
            reuse=False,
            tie="keep natural answer",
        ),
        pending=["H20.1", "H35"],
        offline=["H34"],
    )
    u.ultima.freeze(PLAN, design)
    state = u.initial(design)
    state.update(
        parent=parent["plan"],
        weights=parent["weights"],
        h33=design["h33"],
        profile=LIMITS,
        shortRows=spec["shortRows"],
        stage="short",
        reference=memory.BASE,
    )
    if REPORT.exists():
        saved = u.load(REPORT)
        u.check_state(design, saved)
        require(
            all(saved[k] == state[k] for k in ("parent", "weights", "profile", "shortRows", "h33")),
            "Different final checkpoint",
        )
        state = saved
    else:
        require(not any(any(a["rows"]) for a in parent["panels"][1]["arms"]), "Long already scored")
        u.save(REPORT, state)
    return design, state, questions, projection, rule, row


def prepare(plan, parent, tasks, job):
    spec, extension, variants = job
    variant = next(v for v in variants if v[0]["name"] == memory.BASE)
    design, state, questions, projection, rule, row = freeze(plan, parent, tasks, spec)
    static = (dict(name="H37", row=design["H37"]["row"], matrix=variant[0]["matrix"]), variant[1], row)
    if state["panels"][0]["status"] != "complete":
        require(
            not any(
                any(a["rows"]) for p in (parent["panels"][1], extension["panels"][0]) for a in p["arms"]
            ),
            "Cannot run Short after Long",
        )

    def run(index):
        panel = state["panels"][index]
        if index:
            require(
                state["panels"][0]["status"]
                == extension["status"]
                == parent["panels"][1]["status"]
                == "complete",
                "Incomplete GPQA prerequisites",
            )
        previous = u.load(memory.REPORT)
        matched = previous["panels"][index]
        require(previous["plan"] == design["h33"] and matched["status"] == "complete", "H33 required")
        source = extension if index else u.load(short_queue.REPORT)
        baseline = next(a["rows"] for a in source["panels"][0]["arms"] if a["name"] == memory.BASE)
        memory.validate(matched, baseline, tasks[index][1])
        anchor = u.stamp([baseline, matched["arms"]])
        require(panel.get("anchor", anchor) == anchor, "Changed H16.3 or H33 results")
        panel["anchor"] = anchor
        validate(panel, baseline, tasks[index][1])
        if panel["status"] != "complete":
            measure(
                state,
                panel,
                baseline,
                variant,
                tasks[index],
                questions[index],
                matched,
                projection,
                rule,
                static,
            )
        require(panel["status"] == "complete", "Final supplement incomplete")
        validate(panel, baseline, tasks[index][1])

    return run


def grade(row, key):
    if row["choice"] is not None:
        row["status"] = "correct" if row["choice"] == key else "wrong"
    return row


def validate(panel, baseline, keys):
    for i, initial in enumerate(baseline):
        rows = [a["rows"][i] for a in panel["arms"]]
        require(bool(rows[0]) == bool(rows[1]), "Incomplete rotation block")
        for j, r in enumerate(rows):
            if not r and panel["status"] != "complete":
                continue
            require(
                r
                and r["others"] == initial["others"]
                and 0 < r["firstMs"] <= r["ms"]
                and 0 <= r["reasoning"] <= r["emitted"] <= panel["budget"],
                "Invalid row",
            )
            if r["choice"] is not None:
                require(
                    r["choice"] in range(4)
                    and r["status"] == ("correct" if r["choice"] == keys[i] else "wrong"),
                    "Bad decision grade",
                )
            else:
                require(r["status"] in ("unfinished", "invalid"), "Bad invalid status")
            if j < 3:
                require(
                    r["sequence"] == initial["sequence"]
                    and r["emitted"] == initial["emitted"] + r["extraTokens"],
                    "Changed anchor",
                )
                if initial["choice"] is None:
                    require(
                        r["choice"] is None and r["status"] == initial["status"] and not r["extraTokens"],
                        "Rescued invalid answer",
                    )
            if j < 2:
                require(
                    r["extraTokens"]
                    == (
                        4
                        if initial["choice"] is not None and initial["emitted"] + 4 <= panel["budget"]
                        else 0
                    ),
                    "Unmatched cyclic probes",
                )


def rotate_panel(panel, baseline, variant, questions, keys, publish):
    """Four independent t=0 forced closes per policy, no inherited reasoning across permutations."""
    pending = [i for i, r in enumerate(panel["arms"][0]["rows"]) if not r]
    if not pending:
        return
    answer = {}

    def capture(_, values, sample):
        answer.update(z=values[ids].tolist(), emitted=sample["emitted"], inputTokens=sample["inputTokens"])

    def requests():
        for i in pending:
            row = baseline[i]
            valid = row["choice"] is not None and row["emitted"] + 4 <= panel["budget"]
            out = []
            for j, shifts in enumerate(SHIFTS):
                costs, scores = [], []
                if valid:
                    for k, shift in enumerate(shifts):
                        publish(active=j, item=i, phase="rotation", generated=row["emitted"] + k, probe=k)
                        start = memory.clock()
                        yield questions[i][shift] + [u.CLOSE]
                        scores.append(answer.pop("z"))
                        costs.append(
                            dict(
                                answer,
                                **{
                                    name: 1000 * (x - y)
                                    for name, x, y in zip(
                                        ("ms", "wallMs", "pauseMs", "monitorMs"),
                                        memory.clock(),
                                        start,
                                        strict=True,
                                    )
                                },
                            )
                        )
                choice, mean = consensus(scores, shifts, row["choice"])
                out.append(memory.decision(row, choice, costs, eligible=valid, meanLogits=mean))
            for arm, result in zip(panel["arms"][:2], out, strict=True):
                arm["rows"][i] = grade(result, keys[i])
            print("Rotation", panel["name"], panel["ids"][i], [r["status"] for r in out], flush=True)
            publish()

    publish(phase="rotation", active=0, item=pending[0], generated=0)
    _, matrix, head = variant
    if not any(
        baseline[i]["choice"] is not None and baseline[i]["emitted"] + 4 <= panel["budget"]
        for i in pending
    ):
        require(next(requests(), None) is None, "Unexpected cyclic request")
        return
    with tempfile.TemporaryDirectory(dir=u.CACHE) as folder:
        path = Path(folder) / "cyclic.gguf"
        u.patched(path, matrix)
        u.patch_head(path, head)
        assert u.read_row(path, u.CLOSE) == head
        u.execute(
            path,
            requests(),
            "cyclic-" + panel["name"],
            None,
            context=u.CONTEXT,
            limit=1,
            on_sample=capture,
        )


def cycles(panel, baseline, variant, inputs, matched, projection, rule, publish):
    """Evaluate the frozen trigger on the actual prefix, reuse only hash-matched verification."""
    arm = panel["arms"][2]
    if all(arm["rows"]):
        return
    cache = dict(
        panel,
        logName="h36-" + panel["name"],
        previewName="H36",
        arms=[dict(name=memory.BASE, rows=list(arm["rows"]))],
    )
    window = []

    def observe(i, step, values, token):
        if step == 0:
            window.clear()
        if baseline[i]["reasoning"] - 64 <= step < baseline[i]["reasoning"]:
            window.append((values[: u.spectral.N].copy(), token))

    def progress(*_):
        i = cache["item"]
        row = cache["arms"][0]["rows"][i]
        if row and not arm["rows"][i]:
            initial = baseline[i]
            require(
                all(row[k] == initial[k] for k in ("sequence", "others", "choice", "reasoning", "status")),
                "H36 prefix mismatch",
            )
            start = perf_counter()
            values = None
            if len(window) == 64 and memory.eligible(row, panel["budget"]):
                z, seq = zip(*window)
                z = np.asarray(z)
                values = signals(z @ projection, z[:, ids], seq)
            fire = values is not None and triggered(values, rule)
            elapsed = (perf_counter() - start) * 1000
            if fire:
                # The unconditional verifier was already run on this exact sequence.
                prior = matched["arms"][0]["rows"][i]
                result = dict(prior)
            else:
                result = memory.decision(row, row["choice"], [])
            result.update(
                trigger=fire,
                signalWindow=values,
                detectorMs=elapsed,
                ms=result["ms"] + elapsed,
                wallMs=result["wallMs"] + elapsed,
            )
            arm["rows"][i] = result
        publish(item=i, generated=cache["generated"], active=2, phase="cycle")

    u.measure(True, cache, inputs, 0, variant, None, calibration=progress, observe=observe)


def measure(state, panel, baseline, variant, inputs, questions, matched, projection, rule, static):
    old = budget.observer
    state.pop("error", None)

    def publish(*_, **updates):
        panel.update(updated=u.now(), **updates)
        state.update(stage=panel["name"], updated=u.now(), resources=budget.snapshot())
        u.save(REPORT, state)

    try:
        budget.observer = publish
        state["status"] = "running"
        publish(status="running")
        rotate_panel(panel, baseline, variant, questions, inputs[1], publish)
        cycles(panel, baseline, variant, inputs, matched, projection, rule, publish)
        panel.update(logName="final-" + panel["name"], phase="static")
        u.measure(state, panel, inputs, 3, static, None, calibration=publish)
        validate({**panel, "status": "complete"}, baseline, inputs[1])
        state["status"] = "complete" if panel["name"] == "long" else "waiting"
        publish(status="complete", active=None, item=None, generated=0, phase="complete")
    except BaseException as exc:
        state.update(status="interrupted", error=type(exc).__name__)
        publish(status="interrupted")
        raise
    finally:
        budget.observer = old


if __name__ == "__main__":
    with short_queue.transaction():
        protocol, tasks = u.design()
        freeze(protocol, u.load(u.REPORT), tasks, u.load(long_extension.PLAN))
        print("Final GPQA verified", u.stamp(u.load(PLAN)))
