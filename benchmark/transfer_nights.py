"""Generate a read-only timetable for matched transfer trials. Never launch workers."""

import argparse
import json
from math import ceil

from transfer import PLAN, check, stamp
from transfer_pilot import PILOT, review

NIGHTS = PILOT.with_name("transfer-nights-v1.json")
ORDER = ("Original", "H37", "H16.3")


def batches(tasks, size=6):
    """Interleave input-length strata and spread the short final batch across ranks."""
    ordered = sorted(tasks, key=lambda x: (x["input"], x["id"]))
    count = ceil(len(tasks) / size)
    return [[x["id"] for x in ordered[i::count]] for i in range(count)]


def design(pilot, catalog):
    check(stamp(catalog) == pilot["catalog"], "Transfer bank changed")
    baseline = pilot["variants"][0]
    h37 = json.loads(PLAN.with_name("gpqa-final-v1.json").read_bytes())["H37"]
    h16 = json.loads(PLAN.with_name("h33-plan-v1.json").read_bytes())
    check(h16["reference"] == ORDER[2] and h16["matrix"] == baseline["matrix"], "Reference drift")
    schedule = []
    for suite in ("deepswe", "nl2repo", "terminal"):
        seen = set(pilot["suites"][suite]["ids"])
        bank = catalog["panels"][suite]["tasks"]
        reuse = suite == "terminal"
        selected = [task for task in bank if task["id"] not in seen or reuse]
        check(len(selected) + (0 if reuse else len(seen)) == len(bank), "Missing task")
        for i, ids in enumerate(batches(selected)):
            schedule.append(
                {
                    "id": f"{suite}-{i + 1:02}",
                    "suite": suite,
                    "stage": "exploratory" if reuse else "screen" if i == 0 else "replication",
                    "tasks": ids,
                }
            )
    return {
        "id": "transfer-nights-v1",
        "pilot": stamp(pilot),
        "status": "review-only",
        "autoStart": False,
        "arms": dict(zip(ORDER, (baseline["row"], h37["row"], h16["row"]), strict=True)),
        "matrix": baseline["matrix"],
        "rotation": list(ORDER),
        "requires": ["complete-suite-pilot", "budget-review", "verified-environment", "operator-release"],
        "schedule": schedule,
    }


def preview(plan, pilot, batch, rows):
    """Resolve a possible cap only for this suite. Never enroll or return a runnable job."""
    check(stamp(pilot) == plan["pilot"], "Pilot drift")
    item = next(block for block in plan["schedule"] if block["id"] == batch)
    suite = item["suite"]
    decision = review(pilot, suite, [r for r in rows if r["suite"] == suite])
    rotation = plan["rotation"]
    check(tuple(rotation) == ORDER, "Rotation drift")
    pairs = []
    for i, task in enumerate(item["tasks"]):
        k = i % len(rotation)
        pairs.append({"id": task, "order": rotation[k:] + rotation[:k]})
    return {**decision, "trials": pairs, "released": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--freeze", action="store_true")
    parser.add_argument("--batch")
    parser.add_argument("--report", help="Local pilot summary for budget review only")
    args = parser.parse_args()
    pilot = json.loads(PILOT.read_bytes())
    plan = design(pilot, json.loads(PLAN.read_bytes()))
    if args.freeze and not NIGHTS.exists():
        with NIGHTS.open("x") as f:
            json.dump(plan, f, indent=2)
            f.write("\n")
    check(plan == json.loads(NIGHTS.read_bytes()), "Schedule changed")
    if args.batch:
        from pathlib import Path

        results = json.loads(Path(args.report).read_bytes()) if args.report else {}
        if results:
            check(results["pilot"] == plan["pilot"], "Report drift")
        print(json.dumps(preview(plan, pilot, args.batch, results.get("rows", [])), indent=2))
    else:
        for block in plan["schedule"]:
            print(block["id"], block["stage"], len(block["tasks"]) * len(ORDER), "held")
