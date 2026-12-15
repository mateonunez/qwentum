"""Read-only proposal for tools. Grading a GPQA panel never grants a release."""

import argparse
import json

import bench_runner as runner
import ud_series as series
from transfer import check, stamp
from transfer_night import read
from ud_rows import CACHE, HERE, PROFILE

PLAN = read(HERE / "bench-ud-transfer-v1.json")
PIN = "48a98abf305876582ca31f647bbf81f77bbeba1c0bb3996b81ece494a222556f"


def validate(plan):
    check(plan["digest"] == PIN == stamp({k: v for k, v in plan.items() if k != "digest"}), "Transfer drift")
    check(plan["source"] == series.PIN and plan["registry"] == stamp(PROFILE), "Wrong model or GPQA source")
    pilot = read(HERE / "transfer-pilot-v1.json")
    check(stamp(pilot) == plan["pilot"], "Suite drift")
    for lane in plan["pilotLanes"]:
        suite = lane["suite"]
        names = lane["ids"] + plan["reserve"][suite]
        check(len(names) == len(set(names)) and set(names) == set(pilot["suites"][suite]["ids"])
              - set(plan["held"]), "Incorrect transfer coverage")
        check(not any(runner.contract.held_task(suite, name) for name in names), "Task on hold")
    return pilot


def compare(items, arm, suite):
    lane = next(l for l in series.PLAN["lanes"] if l["suite"] == suite)
    pairs = [(items["Original", q], items[arm, q]) for q in lane["ids"]
             if ("Original", q) in items and (arm, q) in items]
    result = dict(suite=suite, matched=len(pairs), expected=len(lane["ids"]), decision="pending")
    if not pairs:
        return result
    for status, label in (("correct", "lost"), ("wrong", "newWrong"), ("invalid", "newInvalid"),
                          ("unfinished", "newUnfinished")):
        result[label] = sum((x["gpqaStatus"] == status) != (y["gpqaStatus"] == status) and
                            (x if label == "lost" else y)["gpqaStatus"] == status for x, y in pairs)
    result["longLoops"] = sum(bool(y["loop"]) for _, y in pairs)
    result["shortPatterns"] = sum(y["repeatTokens"] > 0 for _, y in pairs)
    for k, label in [("reasoning", "reasoningSavings"), ("generated", "tokenSavings"), ("active", "activeSavings")]:
        total = sum(x[k] for x, _ in pairs)
        result[label] = 1 - sum(y[k] for _, y in pairs) / total if total else None
    if len(pairs) == len(lane["ids"]):
        gate = PLAN["gates"]
        failures = [k for k in ("lost", "newWrong", "newInvalid", "longLoops") if result[k] > gate[k]]
        failures.extend(k for k in ("reasoningSavings", "tokenSavings", "activeSavings")
                        if result[k] is None or result[k] < gate[k])
        result.update(failed=failures, decision="hold" if failures else "review")
    return result


def verified_rows():
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(series.metal.HOME / "tokenizer.json"))
    bank = series.metal_gpqa.bank(tok, series.PARENT)
    parent = series.parent_rows(bank, tok)
    folder = series.DIRECTORY
    check(read(folder / "plan.json") == series.PLAN, "Unexpected comparison")
    provenance = read(folder / "provenance.json")
    check(provenance["references"] == {k: v[2] for k, v in parent.items()}, "Parent receipt drift")
    expected = stamp(dict(plan=series.PIN, parent=runner.identity(series.PARENT),
                          references=provenance["references"], source=series.source_identity(),
                          codec=series.metal.digest(CACHE / "codec")))
    check(read(folder / "protocol.json") == {"digest": expected}, "Series receipt drift")
    items = {("Original", k): dict(v[0], loop=v[3]) for k, v in parent.items()}
    for job in series.jobs(series.PLAN):
        key = job["variant"], job["id"]
        path = folder / str(job["index"])
        if key[0] == "Original" or not (path / "result.json").exists():
            continue
        row, _, _, loop = series.validated_trace(path, series.PLAN, job, expected, bank[key[1]], tok)
        items[key] = dict(row, loop=loop)
    return items


def packet(items):
    pilot = validate(PLAN)
    results, eligible = {}, ["Original"]
    for arm in PLAN["candidates"]:
        panels = [compare(items, arm, lane["suite"]) for lane in series.PLAN["lanes"]]
        results[arm] = panels
        if all(r["decision"] == "review" for r in panels):
            eligible.append(arm)
    tasks = []
    for i, lane in enumerate(PLAN["pilotLanes"]):
        suite = lane["suite"]
        for name in lane["ids"]:
            for arm in eligible[i % len(eligible):] + eligible[:i % len(eligible)]:
                tasks.append(dict(suite=suite, id=name, model=PROFILE["model"], variant=arm,
                                  row=series.PLAN["closeRows"][arm], budget=lane["caps"][0],
                                  seconds=runner.MAX_SECONDS[suite], suiteDigest=pilot["suites"][suite]["sourceDigest"]))
    return dict(plan=PIN, source=series.PIN, decisions=results, tasks=tasks, reserve=PLAN["reserve"],
                requires=PLAN["requires"], profile=PLAN["profile"], launch=False)


def inspect():
    """Inspect staging only. v4 uses the same guest images, not the proposed memory profile."""
    p = runner.contract.load(HERE / "bench-ud-pilot.json")
    del p["digest"]
    p.update(id="ud-tools-check", lanes=PLAN["pilotLanes"])
    info = runner.inspect_plan(runner.contract.seal(p))
    return dict(staged=info["ready"], holds=info["holds"], protocol=info["protocol"],
                toolsBinary=(CACHE / "tools").is_file(), memoryTested=False, launch=False)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--inspect-local", action="store_true")
    cli.add_argument("--paired", action="store_true")
    args = cli.parse_args()
    output = packet(verified_rows() if args.paired else {})
    if args.inspect_local:
        output["materials"] = inspect()
    print(json.dumps({**output, "seal": stamp(output)}, indent=2))
