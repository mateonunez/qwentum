"""Freeze and inspect the Original-only budget pilot offline. No execution or queue access."""

import argparse
import json
from fractions import Fraction

from transfer import CACHE, PLAN, TOKENIZER, check, sha, stamp

PILOT = PLAN.with_name("transfer-pilot-v1.json")
CAPS = (4096, 8192, 16384)
SAMPLES = {"terminal": 2, "deepswe": 6, "nl2repo": 6}
SCORING = {"terminal": "proof-verdict", "deepswe": "binary-reward", "nl2repo": "project-pass-fraction"}


def sample(tasks, count):
    """Use midpoint ranks of equal-width quantiles. No outcomes or test counts enter the sample."""
    ordered = sorted(tasks, key=lambda x: (x["input"], x["id"]))
    check(count <= len(ordered) and len({t["id"] for t in ordered}) == len(ordered), "Invalid task bank")
    return [ordered[(2 * i + 1) * len(ordered) // (2 * count)] for i in range(count)]


def design(catalog, original):
    check(not catalog["variants"] and catalog["version"] == 1, "Unexpected transfer catalog")
    check(original["name"] == "Original" and not original.get("layer38"), "Expected the unedited control")
    suites = {}
    for key, count in SAMPLES.items():
        bank = catalog["panels"][key]
        chosen = sample(bank["tasks"], count)
        suites[key] = {
            "ids": [task["id"] for task in chosen],
            "scoring": SCORING[key],
            "sourceDigest": bank["digest"],
        }
    return {
        "version": 1,
        "status": "plan-only",
        "autoStart": False,
        "catalog": stamp(catalog),
        "tokenizer": catalog["tokenizer"],
        "variants": [original],
        "settings": {
            "model": "Qwen4-35B-A3B Compact",
            "effort": "high",
            "decoding": "greedy",
            "language": "en",
            "workers": 1,
            "caps": list(CAPS),
            "counter": "generated-across-turns",
            "reset": "fresh-workspace-and-session-per-trial",
            "specification": "full-file-with-paged-reads",
            "selection": "input-length-quantile-midpoints",
        },
        "suites": suites,
        "comparison": {"variants": [], "requires": ["gpqa-short", "gpqa-long", "ranking-review"]},
    }


def trials(plan):
    """Budget-major order. Every stage uses the same IDs and a fresh environment."""
    for cap in plan["settings"]["caps"]:
        for suite, spec in plan["suites"].items():
            for task in spec["ids"]:
                yield (suite, task, cap)


def review(plan, suite, rows):
    """Review one complete, verified panel. The return value cannot schedule a comparison."""
    spec = plan["suites"][suite]
    ids, caps = spec["ids"], plan["settings"]["caps"]
    results = {}
    for row in rows:
        key = (row["cap"], row["id"])
        check(row["suite"] == suite and row["variant"] == "Original", "Unexpected panel or variant")
        check(key[0] in caps and key[1] in ids and key not in results, "Unexpected or duplicate trial")
        end = row["end"]
        check(end in {"submitted", "limit", "timeout", "invalid", "infrastructure"}, "Unknown outcome")
        if end == "infrastructure":
            results[key] = None
            continue
        # A verifier may score the last saved files even when time or tokens ran out.
        score = Fraction(str(row["reward"]))
        check(0 <= score <= 1, "Invalid reward")
        if spec["scoring"] != "project-pass-fraction":
            check(score in (0, 1), "Expected binary reward")
        results[key] = (end, score)
    if len(results) != len(ids) * len(caps) or None in results.values():
        return {"budget": None, "reason": "incomplete"}

    stages = []
    for cap in caps:
        pairs = [results[cap, task] for task in ids]
        stages.append({
            "cap": cap,
            "score": sum(score for _, score in pairs) / len(ids),
            "solved": {task for task in ids if results[cap, task][1] == 1},
            "cutoffs": sum(end in ("limit", "timeout") for end, _ in pairs),
        })
    solved = set.union(*(s["solved"] for s in stages))
    best = max(s["score"] for s in stages)
    if not solved:
        return {"budget": None, "reason": "no-complete-solve"}
    for stage in stages:
        if stage["solved"] == solved and stage["score"] == best and stage["cutoffs"] * 2 < len(ids):
            return {"budget": stage["cap"], "reason": "candidate"}
    return {"budget": None, "reason": "review-cutoffs-or-tradeoffs"}


def verify_inputs(plan, catalog, cache):
    prompts = json.loads((cache / "prompts.json").read_bytes())
    check(stamp(prompts["items"]) == prompts["digest"] == catalog["promptDigest"], "Prompt bank drift")
    for group, spec in plan["suites"].items():
        for task in spec["ids"]:
            path = cache / "preview" / f"{group}-{task}.json"
            preview = json.loads(path.read_bytes())
            text = prompts["items"][f"{group}/{task}"]
            check(preview == {"plan": prompts["digest"], "prompt": text}, f"Preview drift in {task}")


def prepare(tokenizer=TOKENIZER):
    catalog = json.loads(PLAN.read_bytes())
    weights = json.loads(PLAN.with_name("unified-weights.json").read_bytes())
    ref = json.loads(PLAN.with_name("confirmation-plan.json").read_bytes())
    check(sha(tokenizer.read_bytes()) == catalog["tokenizer"] == ref["tokenizer"], "Tokenizer drift")
    baseline = {"name": "Original", **ref["configs"][0]}
    check(weights["configs"][0] == baseline, "Original differs from GPQA")
    plan = design(catalog, baseline)
    verify_inputs(plan, catalog, CACHE)
    return plan


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--freeze", action="store_true", help="Create the review manifest once")
    parser.add_argument("--list", action="store_true", help="List planned trials without running anything")
    args = parser.parse_args()
    plan = prepare()
    if args.freeze and not PILOT.exists():
        with PILOT.open("x") as f:
            json.dump(plan, f, indent=2)
            f.write("\n")
    check(PILOT.exists() and json.loads(PILOT.read_bytes()) == plan, "Missing or changed pilot manifest")
    jobs = list(trials(plan))
    if args.list:
        for suite, task, cap in jobs:
            print("Original", suite, task, cap, sep="\t")
    print(f"Verified {len(jobs)} planned trials, up to {sum(job[2] for job in jobs):,} generated tokens.")
    print("Review only. No inference, sandbox or schedule.")


if __name__ == "__main__":
    main()
