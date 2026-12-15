"""Reproduce the public UD development counts. This reader cannot start a model."""

import json

import ud_campaign
import ud_research as study
from transfer import check, stamp
from research.screen.native_review import schedule_sensitivity, unique_checks


def paired_details(folder, receipt, pilot):
    """Audit the original target selection and distinguish corrections from completions."""
    tok = study.Tokenizer.from_file(str(study.metal.HOME / "tokenizer.json"))
    prompts, keys, prior, planes = study.capture_data(tok)

    def parse(i, packet):
        return study.receipts.calibration(packet, i, *prior[i], lambda ids: study.score(tok, ids, keys[i]))

    groups = study.batch(folder, "calibration", [(p, 74112) for p in prompts], 0, None, parse)
    points = [p for group in groups for p in group]
    check(stamp(points) == receipt, "Unbound calibration")
    read = study.runner.read
    ud_campaign.validate()
    campaign = ud_campaign.PLAN
    check(campaign["previous"] == study.PLAN["source"], "Campaign drift")
    info = read(study.CACHE / "overview.json")["summary"]
    check(info["source"] == study.PLAN["capture"], "Wrong source")
    root = study.CACHE / "development" / info["source"]
    path = root / info["protocol"]
    check(path.resolve() == path and path.parent == root, "Unsafe summary")
    data = read(path / "summary.json")
    check(data.pop("seal") == stamp(data) == campaign["development"], "Unbound schedules")
    check(data["observations"] == study.PLAN["observations"], "Different development data")
    rows = data["rows"]
    check(all(rows[n]["targets"] == rows["H16"]["targets"] for n in ("H16.2", "H16.3", "H29")), "Targets changed")
    sensitivity = schedule_sensitivity(points, {name: rows[name]["targets"] for name in ("H16", "H37", "H31")})

    jobs = [(i, s) for s in study.PLAN["pilot"]["seeds"] for i in range(len(prompts))]

    def parse_pilot(index, packet):
        i, seed = jobs[index]
        return study.receipts.pilot(
            packet, i, seed, stamp(prompts[i]), keys[i], planes,
            lambda ids: study.score(tok, ids, keys[i]),
            lambda ids: study.semantic(tok, ids), study.loop_check,
        )

    trials = study.batch(folder, "pilot", [(prompts[i], s) for i, s in jobs], 1, None, parse_pilot)
    check(study.receipts.pilot_report(trials) == pilot, "Unbound pilot")
    statuses = study.contract.STATUSES
    transitions = {a: {b: 0 for b in statuses} for a in statuses}
    for row in trials:
        if row["first"] is not None:
            transitions[row["original"]["status"]][row["branches"][row["first"]]["status"]] += 1
    return sensitivity, transitions


def pick(data, *names):
    return {key: data[key] for key in names}


def numbers(obj):
    if type(obj) is dict:
        return all(numbers(v) for v in obj.values())
    if type(obj) is list:
        return all(numbers(v) for v in obj)
    return obj is None or type(obj) in (int, float, bool)


def summary():
    _, plan = study.identify()
    digest = stamp(plan)
    folder = study.STUDY / digest
    check(folder.resolve() == folder and study.runner.read(folder / "plan.json") == plan, "Study drift")
    receipt = study.runner.read(folder / "complete.json")
    # Re-parse and grade every private frame, checking the recorded reports and packet digests.
    seals = study.study(folder, None, plan)
    check(receipt == {"study": digest, "outputs": seals}, "Incomplete development evidence")

    def read(stage):
        data = study.runner.read(folder / (stage + ".json"))
        check(data.pop("seal") == seals[stage] == stamp(data), "Report drift")
        return data["report"]

    calibration, pilot, exact = (read(name) for name in ("calibration", "pilot", "exact"))
    check(calibration["restore"] == "matched", "Sampler restoration failed")
    sensitivity, transitions = paired_details(folder, calibration["receipt"], pilot)
    tokens, info = study.receipts.exact((folder / "serial-0.bin").read_bytes())
    check(info["sequence"] == exact["controls"]["serial"]["sequence"], "Serial trace drift")
    output = {
        "sensitivity": sensitivity,
        "earlyTransitions": transitions,
        "r2": pick(
            calibration, "direct", "predicted", "confirmed", "changedDirect", "changedStatusPredicted",
            "stableStatus", "cloneAfterDraw", "independent", "outcomes",
        ),
        "P118": pick(
            pilot, "groups", "original", "emitted", "reasoning", "reached", "missing", "oracle",
            "sameWithoutMotion", "first", "policies", "perStep", "clusterDrop", "collectionSeconds",
            "nativeSavings", "eligible",
        ),
        "P117": {
            **pick(exact, "groups", "parity", "matchesPilot", "eligible"),
            "controls": {
                name: {
                    **pick(exact["controls"][name], "count", "histogram", "seconds", "firstDifference"),
                    "fork": unique_checks(tokens, exact["controls"][name]["firstDifference"])
                    if name in ("text", "signs") else None,
                }
                for name in ("serial", "text", "signs", "repeat")
            },
        },
    }
    check(numbers(output), "Expected numeric aggregates only")
    return {
        "revision": plan["revision"],
        "split": "development",
        "policy": plan["policy"],
        "study": digest,
        "outputs": seals,
        **output,
    }


if __name__ == "__main__":
    print(json.dumps(summary(), sort_keys=True, indent=2, allow_nan=False))
