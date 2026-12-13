"""Append-only Short supplements. Only unified.score may execute them under the inference lock."""

import fcntl
import hashlib
import re
from contextlib import contextmanager

from short_coupling import (
    CACHE,
    FIRST,
    LIB,
    PARENT,
    PUBLIC,
    check_report,
    read,
    require,
    stamp,
)

ROSTER = LIB / "short-roster.json"
REPORT = PUBLIC / "dimension-short-queue.json"
SEALED = CACHE / "short-queue-closed.json"
NAME = "short-queue"


@contextmanager
def transaction():
    # Registration never needs the inference lock. Serialize only admissions and the Long cutover.
    with (CACHE / "short-admission.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def sources(plan, frozen):
    v1, v2 = (read(LIB / f"short-extension-v{n}.json") for n in (1, 2))
    first, second = read(FIRST), read(PUBLIC / "dimension-short-extension-v2.json")
    require(stamp(plan) == v1["parent"] == v2["parent"] == frozen["plan"], "Wrong plan")
    require(stamp(frozen["configs"]) == v1["weights"] == v2["weights"], "Wrong weights")
    require(
        frozen["profile"] == v1["profile"] == v2["profile"] == read(LIB / "unified-budget.json"),
        "Wrong profile",
    )
    require(v2["prior"] == stamp(v1) and v2["prior"] == second["prior"], "Broken extension chain")
    lane = plan["lanes"][0]
    controls = {}
    for spec, state in ((v1, first), (v2, second)):
        require(all(spec[k] == lane[k] for k in ("ids", "budget", "prompts", "targets")), "Short changed")
        panel = check_report(state, spec, "short-extension-v" + str(spec["version"]))
        require(
            state["status"] == panel["status"] == "complete" and all(all(a["rows"]) for a in panel["arms"]),
            "Earlier Short results incomplete",
        )
        controls.update((arm["name"], arm) for arm in panel["arms"])
    require(second["manifest"] == stamp(read(LIB / "short-extension-v2-weights.json")), "H24 changed")
    source = {
        "parent": stamp(plan),
        "weights": v1["weights"],
        "profile": frozen["profile"],
        "lane": "short",
        "ids": lane["ids"],
        "budget": lane["budget"],
        "prompts": lane["prompts"],
        "targets": lane["targets"],
        "references": [stamp(first), stamp(second)],
        "criteria": plan["criteria"],
    }
    return source, controls, [*frozen["configs"], *v1["configs"], *v2["configs"]]


def validate_roster(batches, source, known):
    names = {c["name"] for c in known}
    existing = {c["row"] for c in known if c.get("matrix") == known[0]["matrix"]}
    prev = stamp(source)
    for version, batch in enumerate(batches, 3):
        spec = batch["spec"]
        require(
            batch["id"] == stamp(spec)
            and spec["previous"] == prev
            and spec["version"] == version
            and spec["source"] == source
            and spec["configs"]
            and spec["baseline"] in names,
            "Invalid Short batch",
        )
        for cfg in spec["configs"]:
            require(
                cfg["name"] not in names
                and cfg["row"] not in existing
                and cfg["matrix"] == known[0]["matrix"],
                "Variant already tested or matrix changed",
            )
            names.add(cfg["name"])
            existing.add(cfg["row"])
        prev = batch["id"]
    return batches


def load_roster(source, known):
    return validate_roster(read(ROSTER) if ROSTER.exists() else [], source, known)


def blank(source):
    panel = {
        "name": NAME,
        "ids": source["ids"],
        "budget": source["budget"],
        "n": len(source["ids"]),
        "arms": [],
        "active": None,
        "item": None,
        "generated": 0,
        "status": "queued",
    }
    return dict(**source, accepted=[], status="queued", stage="score", arms=[], panels=[panel], audits={})


def admit(state, batches, source):
    require(all(state[k] == v for k, v in source.items()), "Mismatched queue inputs")
    (panel,) = state["panels"]
    require(
        panel["name"] == NAME and panel["ids"] == source["ids"] and panel["budget"] == source["budget"],
        "Mismatched Short panel",
    )
    n = len(state["accepted"])
    require(state["accepted"] == [b["id"] for b in batches[:n]], "Registered batch changed")
    names = [c["name"] for b in batches[:n] for c in b["spec"]["configs"]]
    require(
        names == [a["name"] for a in panel["arms"]]
        and all(len(a["rows"]) == len(panel["ids"]) for a in panel["arms"]),
        "Invalid Short rows",
    )
    for batch in batches[n:]:
        state["accepted"].append(batch["id"])
        for c in batch["spec"]["configs"]:
            panel["arms"].append({"name": c["name"], "rows": [None] * len(panel["ids"])})
    return panel


def payload(key):
    return CACHE / ("short-close-" + key + ".q8")


def status():
    """Verify local receipts and show queued versus measured rows without touching the model."""
    plan = read(LIB / "unified-plan.json")
    source, _, known = sources(plan, read(LIB / "unified-weights.json"))
    batches = load_roster(source, known)
    state, parent = read(REPORT), read(PARENT)
    require(
        parent["plan"] == source["parent"]
        and parent["weights"] == source["weights"]
        and parent["profile"] == source["profile"],
        "Parent changed",
    )
    panel = admit(state, batches, source)
    closed = SEALED.exists()
    if closed:
        require(
            read(SEALED) == {"accepted": state["accepted"], "checkpoint": state["checkpoint"]},
            "Completion receipt mismatch",
        )
    print("GPQA Short", "closed" if closed else "open", "·", state["status"])
    for batch in batches:
        spec = batch["spec"]
        counts = []
        for cfg in spec["configs"]:
            arm = next(a for a in panel["arms"] if a["name"] == cfg["name"])
            if batch["id"] not in state["audits"]:
                row = payload(cfg["row"]).read_bytes()
                require(hashlib.sha256(row).hexdigest() == cfg["row"], "Wrong queued Q8 payload")
            counts.append(f"{arm['name']} {sum(map(bool, arm['rows']))}/{len(panel['ids'])}")
        print(f"v{spec['version']}  {batch['id'][:12]}  vs {spec['baseline']}  " + "  ".join(counts))
    print(
        len(known) + len(panel["arms"]),
        "Short versions ·",
        plan["generations"] + (len(known) - len(plan["arms"]) + len(panel["arms"])) * len(panel["ids"]),
        "planned generations",
    )


def paired_audit(plan, panel, control, results):
    """Keep the original thresholds and also count each newly invalid answer."""
    import unified as main

    arms = [control, *results]
    audit = main.judge_panel(plan, {**panel, "arms": arms})
    for stats, arm in zip(audit, arms, strict=True):
        stats["name"] = arm["name"]
        stats["newInvalid"] = [
            qid
            for qid, a, b in zip(panel["ids"], control["rows"], arm["rows"], strict=True)
            if a["status"] != "invalid" and b["status"] == "invalid"
        ]
        stats["reasoningDelta"] = sum(
            b["reasoning"] - a["reasoning"] for a, b in zip(control["rows"], arm["rows"], strict=True)
        )
        stats["qualityPreserved"] = not (stats["losses"] or stats["newErrors"] or stats["newInvalid"])
        stats["passed"] = stats["passed"] and stats["qualityPreserved"]
    return audit


def register(baseline, rows, info, audit, *, excluded=(), inspect=()):
    """Accept precomputed static Q8 rows without calling the engine or modifying any measured row."""
    import numpy as np
    from efficiency import ROW, decode, digest, save

    plan, frozen = read(LIB / "unified-plan.json"), read(LIB / "unified-weights.json")
    source, controls, known = sources(plan, frozen)
    require(baseline in controls or baseline in plan["arms"], "Unknown control")
    require(rows and set(rows) == set(info) and {*excluded, *inspect} <= set(source["ids"]), "Metadata")
    configs = []
    for name, row in rows.items():
        require(
            re.fullmatch(r"H\d+(?:\.\d+)?(?:[-+]|-[A-Z])?", name)
            and all(len(info[name][key]) == 2 and all(info[name][key]) for key in ("title", "help")),
            "Expected a unique hypothesis ID and Italian/English labels",
        )
        require(isinstance(row, bytes) and len(row) == ROW and np.isfinite(decode(row)).all(), "Invalid Q8")
        configs.append({"name": name, "matrix": known[0]["matrix"], "row": digest(row), "info": info[name]})
    with transaction():
        parent = read(PARENT)
        require(
            not SEALED.exists()
            and all(
                parent[k] == source[s]
                for k, s in (("plan", "parent"), ("weights", "weights"), ("profile", "profile"))
            )
            and all(
                p["status"] == "queued" and not any(any(a["rows"]) for a in p["arms"])
                for p in parent["panels"][1:]
            ),
            "Long already admitted or parent changed",
        )
        batches = load_roster(source, known)
        existing = next((b for b in batches if b["spec"]["configs"] == configs), None)
        version = existing["spec"]["version"] if existing else len(batches) + 3
        previous = stamp(source) if version == 3 else batches[version - 4]["id"]
        spec = {
            "version": version,
            "previous": previous,
            "source": source,
            "baseline": baseline,
            "configs": configs,
            "audit": audit,
            "excluded": list(excluded),
            "inspect": list(inspect),
            "before": "long",
            "generations": len(rows) * len(source["ids"]),
        }
        batch = {"id": stamp(spec), "spec": spec}
        if existing:
            require(existing == batch, "Cannot change registered metadata")
        else:
            validate_roster([*batches, batch], source, known)
        for c in configs:
            path = payload(c["row"])
            if not path.exists():
                tmp = path.with_suffix(".part")
                tmp.write_bytes(rows[c["name"]])
                tmp.replace(path)
            require(digest(path.read_bytes()) == c["row"], "Q8 cache mismatch")
        if not REPORT.exists():
            require(not batches, "Missing existing results")
            state = blank(source)
            admit(state, [batch], source)
            save(REPORT, state)
        if not existing:
            save(ROSTER, [*batches, batch])
        print(f"Short v{version} before Long", batch["id"], list(rows), spec["generations"], flush=True)


def drain(plan, parent, inputs, original, *, expected=None):
    """Run after primary Short, atomically close admission before the first Long request."""
    import unified as main
    from resource_budget import budget

    if not ROSTER.exists():
        require(expected is None, "Missing frozen Short roster")
        require(not REPORT.exists(), "Missing Short registry")
        return
    short, *later = parent["panels"]
    require(
        short["status"] == "complete"
        and all(all(a["rows"]) for a in short["arms"])
        and all(p["status"] == "queued" and not any(any(a["rows"]) for a in p["arms"]) for p in later),
        "Only at the Short/Long boundary",
    )
    source, controls, known = sources(plan, read(main.FREEZE))
    require(
        parent["weights"] == source["weights"]
        and parent["profile"] == source["profile"]
        and parent["plan"] == source["parent"]
        and stamp(inputs[0]) == source["prompts"]
        and main.digest(bytes(inputs[1])) == source["targets"],
        "Short inputs changed",
    )
    state = read(REPORT)
    controls.update((a["name"], a) for a in short["arms"])
    reference = controls["Original"]
    old = budget.observer
    checkpoint = stamp(short["arms"])
    require(state.get("checkpoint", checkpoint) == checkpoint, "Primary answers changed")
    state["checkpoint"] = checkpoint

    def publish(*_, **updates):
        state.update(updates, updated=main.now(), resources=budget.snapshot())
        main.save(REPORT, state)

    budget.observer = publish
    panel = state["panels"][0]
    try:
        state.pop("error", None)
        while True:
            with transaction():
                batches = load_roster(source, known)
                if expected is not None:
                    require(expected == state["accepted"] == [b["id"] for b in batches]
                            and set(expected) == set(state["audits"]), "Short changed before Long")
                panel = admit(state, batches, source)
                pending = next((b for b in batches if b["id"] not in state["audits"]), None)
                if pending is None:
                    require(batches and all(all(a["rows"]) for a in panel["arms"]), "Missing answers")
                    require(
                        main.digest(main.read_row(main.GGUF, main.CLOSE)) == original[0]["row"],
                        "Original row changed",
                    )
                    panel.update(status="complete", active=None, item=None, generated=0)
                    publish(status="complete", stage="complete")
                    main.ultima.freeze(SEALED, {"accepted": state["accepted"], "checkpoint": checkpoint})
                    hand_back_preview(main)
                    return
                require(not SEALED.exists(), "Long already admitted")
            spec = pending["spec"]
            names = [a["name"] for a in panel["arms"]]
            results = []
            for cfg in spec["configs"]:
                i = names.index(cfg["name"])
                head = payload(cfg["row"]).read_bytes()
                require(
                    main.digest(head) == cfg["row"] and main.digest(original[1]) == cfg["matrix"],
                    "Queued weights changed",
                )
                panel.update(status="starting", active=i, item=None, generated=0)
                publish(status="running", stage="score")
                main.measure(state, panel, inputs, i, (cfg, original[1], head), None, calibration=publish)
                arm = panel["arms"][i]
                main.validate(
                    {"arms": [reference, arm], "budget": source["budget"]}, inputs[1], [original[0], cfg]
                )
                require(
                    all(
                        a["others"] == b["others"]
                        for a, b in zip(reference["rows"], arm["rows"], strict=True)
                    ),
                    "Non-stop logits changed",
                )
                results.append(arm)
            state["audits"][pending["id"]] = {
                base: paired_audit(plan, panel, controls[base], results)
                for base in dict.fromkeys((spec["baseline"], "Original"))
            }
            publish()
    except BaseException as exc:
        panel.update(status="interrupted")
        publish(status="interrupted", error=type(exc).__name__)
        raise
    finally:
        budget.observer = old


def hand_back_preview(main):
    """Keep the same observed measurement function for Long on the pre-preview CLI.

    The CLI can load unified.py twice, once at process start as __main__ and once
    on admission as unified. Only the older launcher needs the handback. No engine
    is open here and the next panel has no measurements yet.
    """
    import __main__ as launcher

    if (
        getattr(launcher, "__file__", None) == main.__file__
        and not hasattr(launcher, "Preview")
        and hasattr(main, "Preview")
        and getattr(launcher, "execute", None) is main.execute
        and getattr(launcher, "budget", None) is main.budget
    ):
        launcher.measure = main.measure


if __name__ == "__main__":
    status()
