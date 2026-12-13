"""One fixed H24 factorial on the existing Short prompts, after v1 and before H11."""

import argparse
import hashlib
import json
import os
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

LIB = Path(__file__).resolve().parent
CACHE = LIB.parent / ".bench-cache"
PUBLIC = LIB.parent / "public"
PLAN = LIB / "short-extension-v2.json"
REPORT = PUBLIC / "dimension-short-extension-v2.json"
FIRST = PUBLIC / "dimension-short-extension-v1.json"
PARENT = PUBLIC / "dimension-unified.json"
QUEUE = CACHE / "short-extension-v2.queued.json"
NAME = "short-extension-v2"
CELLS = (("H24-A", 1, 1), ("H24-B", 1, -1), ("H24-C", -1, 1))


def read(path):
    return json.loads(path.read_text())


def stamp(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def replay_noise(parent, frozen):
    """Empirical numerical reference from two already measured, identical static models."""
    specs = {s["name"]: s for s in frozen["configs"]}
    arms = {a["name"]: a["rows"] for a in parent["panels"][0]["arms"]}
    require(specs["H9"].get("fallback") and all(
        specs["Original"].get(k) == specs["H9"].get(k) for k in ("matrix", "layer38", "row")
    ), "H9 is not an identity control")
    diffs = []
    for a, b in zip(arms["Original"], arms["H9"], strict=True):
        require(a and b and a["others"] == b["others"] and a["sequence"] == b["sequence"],
                "Static control replay mismatch")
        diffs.append(abs(a["stopLogit"] - b["stopLogit"]))
    return {"controls": ["Original", "H9"], "n": len(diffs), "maxAbsDifference": max(diffs)}


def contract():
    plan, parent = read(LIB / "unified-plan.json"), read(PARENT)
    v1, frozen = read(LIB / "short-extension-v1.json"), read(LIB / "unified-weights.json")
    lane = plan["lanes"][0]
    source = read(LIB / "confirmation-plan.json")
    require(stamp(plan) == v1["parent"] == parent["plan"] == frozen["plan"], "Parent plan changed")
    require(stamp(parent) == v1["checkpoint"], "Wrong handback checkpoint")
    require(stamp(source) == plan["source"], "Prompt source changed")
    require(stamp(frozen["configs"]) == parent["weights"] == v1["weights"], "Parent weights changed")
    require(parent["profile"] == frozen["profile"] == v1["profile"] == read(LIB / "unified-budget.json"),
            "Resource profile changed")
    require(lane["name"] == v1["lane"] == "short" and lane["budget"] == 1024 and len(lane["ids"]) == 11,
            "Unexpected panel")
    require(all(v1[k] == lane[k] for k in ("ids", "budget", "prompts", "targets")), "Short inputs changed")
    prior = {a["name"]: a for a in v1["configs"]}
    h8 = next(c for c in frozen["configs"] if c["name"] == "H8")
    reuse = prior["H23"]
    require(reuse["row"] == prior["H7.3"]["row"] and reuse["sign38"] == h8["sign38"] == -1 and
            frozen["audit"]["H8"]["39"]["sign"] == -1 and
            all(reuse[k] == h8[k] for k in ("layer38", "matrix")), "Expected H23 = (-,-) on H7.3")
    return dict(version=2, parent=v1["parent"], weights=v1["weights"], prior=stamp(v1),
                checkpoint=v1["checkpoint"], profile=v1["profile"], lane="short", ids=lane["ids"],
                prompts=lane["prompts"], targets=lane["targets"], budget=lane["budget"],
                engine=source["engine"], tokenizer=source["tokenizer"], criteria=plan["criteria"],
                after="H23", before="H11", baseline="H7.3", secondary="Original",
                reused={**reuse, "sign39": -1}, replay=replay_noise(parent, frozen),
                configs=[dict(name=n, sign38=a, sign39=b, row=reuse["row"]) for n, a, b in CELLS],
                generations=3 * len(lane["ids"]), prefix=0,
                contrast="(H24-A + H23 - H24-B - H24-C) / 4 on signed initial stopLogit",
                sensitivity={"excluded": [30], "primary": "all 11"})


def initial(spec):
    ids = spec["ids"]
    panel = dict(name=NAME, ids=ids, budget=spec["budget"], n=len(ids), status="queued",
                 active=None, item=None, generated=0,
                 arms=[dict(name=c["name"], rows=[None] * len(ids)) for c in spec["configs"]])
    return dict(status="queued", stage="score", extension=stamp(spec), prior=spec["prior"],
                parent=spec["parent"], weights=spec["weights"], profile=spec["profile"],
                arms=[], panels=[panel], updated=datetime.now(timezone.utc).isoformat())


def check_report(report, spec, name):
    require(report["extension"] == stamp(spec) and report["parent"] == spec["parent"] and
            report["weights"] == spec["weights"] and report["profile"] == spec["profile"],
            "Mismatched extension")
    panel, = report["panels"]
    require(panel["name"] == name and panel["ids"] == spec["ids"] and panel["budget"] == spec["budget"]
            and [a["name"] for a in panel["arms"]] == [c["name"] for c in spec["configs"]]
            and all(len(a["rows"]) == len(spec["ids"]) for a in panel["arms"]), "Invalid panel")
    return panel


def references(spec, prior):
    v1 = read(LIB / "short-extension-v1.json")
    require(stamp(v1) == spec["prior"], "Changed v1")
    panel = check_report(prior, v1, "short-extension-v1")
    require(prior["status"] == panel["status"] == "complete" and
            all(all(a["rows"]) for a in panel["arms"]), "Wait for v1 completion")
    return {a["name"]: a for a in panel["arms"]}


def register():
    """Only add a queue ticket and the empty v2 report. No model or lock access."""
    spec = contract()
    first = read(FIRST)
    check_report(first, read(LIB / "short-extension-v1.json"), "short-extension-v1")
    require(first["status"] == "running", "Register during v1 only")
    for path, obj in [(PLAN, spec), (REPORT, initial(spec)), (QUEUE, {"extension": stamp(spec)})]:
        if path.exists():
            existing = read(path)
            if path == REPORT:
                check_report(existing, spec, NAME)
                require(existing["status"] == "queued", "V2 already started")
            else:
                require(existing == obj, f"Changed {path.name}")
            continue
        with tempfile.NamedTemporaryFile(mode="w", dir=CACHE, delete=False) as tmp:
            json.dump(obj, tmp, indent=2, allow_nan=False)
            tmp.write("\n")
        Path(tmp.name).replace(path)
    print("Queued", stamp(spec), "after H23", spec["replay"], flush=True)


def build_variants(spec, frozen, previous):
    """Reuse the actual Q8 row and derive both polarities with the same patchers as H8."""
    from unified import digest
    from unified_fit import layer38, layer39, patch38

    by_name = {s["name"]: (s, m, row) for s, m, row in previous}
    reference, reference_matrix, close = by_name["H23"]
    require(reference == {k: v for k, v in spec["reused"].items() if k != "sign39"}
            and close == by_name["H7.3"][2] and digest(close) == reference["row"], "Wrong closing row")
    matrices = {s: layer39(s) for s in (-1, 1)}
    require(matrices[-1] == reference_matrix and digest(reference_matrix) == reference["matrix"],
            "Layer 39 mismatch")
    offset, original = layer38()
    hashes = {}
    for sign in (-1, 1):
        # Sparse fixture containing only the original layer. measure() checks each full copy too.
        with tempfile.TemporaryDirectory(dir=CACHE) as folder:
            fixture = Path(folder) / "layer.bin"
            with fixture.open("wb") as stream:
                stream.seek(offset)
                stream.write(original)
            hashes[sign] = patch38(fixture, sign)
    require(hashes[-1] == reference["layer38"] == frozen["audit"]["H8"]["38"]["hash"]
            and hashes[1] != hashes[-1] and matrices[1] != matrices[-1], "Mismatched or collapsed polarities")
    return [({**c, "matrix": digest(matrices[c["sign39"]]), "layer38": hashes[c["sign38"]]},
             matrices[c["sign39"]], close) for c in spec["configs"]]


def run_pending(protocol, parent, inputs):
    """Called under the original exclusive lock at the existing v1 handback."""
    import unified as main
    from resource_budget import budget
    from short_candidates import candidates
    from short_extension import verify_parent

    if not __debug__:
        raise RuntimeError("Assertions must be enabled")
    spec, state = read(PLAN), read(REPORT)
    require(read(QUEUE) == {"extension": stamp(spec)} and spec == contract(), "Invalid queue ticket")
    require(main.stamp(protocol) == spec["parent"] and main.stamp(parent) == spec["checkpoint"]
            and main.stamp(inputs[0]) == spec["prompts"] and main.digest(bytes(inputs[1])) == spec["targets"],
            "Changed parent inputs")
    panel = check_report(state, spec, NAME)
    frozen = read(main.FREEZE)
    verify_parent(protocol, parent, frozen)
    prior = read(FIRST)
    controls = references(spec, prior)

    def publish(*_, **updates):
        state.update(updates, updated=main.now(), resources=budget.snapshot())
        main.save(REPORT, state)

    budget.observer = publish
    try:
        state.pop("error", None)
        publish(status="running", stage="verify")
        budget.before()
        previous, _ = candidates(protocol, frozen)
        prior_configs = [s for s, _, _ in previous]
        require(prior_configs == read(LIB / "short-extension-v1.json")["configs"], "Changed v1 rows")
        main.validate(prior["panels"][0], inputs[1], prior_configs)
        variants = build_variants(spec, frozen, previous)
        configs = [v[0] for v in variants]
        manifest = {"extension": stamp(spec), "previous": stamp(prior), "configs": configs}
        main.ultima.freeze(LIB / "short-extension-v2-weights.json", manifest)
        require(state.get("manifest", stamp(manifest)) == stamp(manifest), "Changed H24 weights")
        publish(stage="score", manifest=stamp(manifest))
        for j, variant in enumerate(variants):
            main.measure(state, panel, inputs, j, variant, None, calibration=publish)
            main.validate(dict(arms=[panel["arms"][j]], budget=panel["budget"]), inputs[1], [configs[j]])
        require(stamp(read(PARENT)) == spec["checkpoint"] and stamp(read(FIRST)) == stamp(prior),
                "Reference changed while running")
        require(main.digest(main.read_row(main.GGUF, main.CLOSE)) == frozen["configs"][0]["row"],
                "Original closing row changed")
        audit = main.judge_panel(protocol, {**panel, "arms": [controls["H7.3"], *panel["arms"]]})
        panel.update(status="complete", item=None, active=None, generated=0, auditVsH73=audit)
        publish(status="complete", stage="complete")
        QUEUE.replace(QUEUE.with_name("short-extension-v2.done.json"))
    except BaseException as exc:
        panel.update(status="interrupted")
        publish(status="interrupted", error=type(exc).__name__)
        raise
    finally:
        budget.observer = None
    # Fresh process-local timing counters for the primary protocol. The ticket is now consumed.
    print("H24 complete. Returning to the original Short queue.", flush=True)
    os.execv(sys.executable, [sys.executable, "-u", "benchmark/unified.py", "--run"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", action="store_true", required=True)
    parser.parse_args()
    register()
