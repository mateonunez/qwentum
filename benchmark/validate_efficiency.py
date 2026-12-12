"""Lock a candidate before paired generation on unused GPQA Extended questions."""

import argparse
import json

from efficiency import (
    BUDGET,
    EXT,
    LIB,
    REPORT,
    bank,
    configuration,
    digest,
    measure,
    now,
    save,
)


def variants(settings):
    yield {}
    yield settings
    if settings.get("a") or settings.get("b"):
        yield dict(settings, scale_only=True)


def lock(split, settings):
    evidence = json.loads(REPORT.read_text())
    path = LIB / f"efficiency-plan-{split}.json"
    p, y = bank(split)
    configs = [configuration(**s)[0] for s in variants(settings)]
    assert configs[0] != configs[1] and [y.count(i) for i in range(4)] == [len(p) // 4] * 4
    start, stop = map(int, split.split("-"))
    for arm in evidence["arms"]:
        if arm["split"] == "dev":
            continue
        a, b = map(int, arm["split"].split("-"))
        if split == arm["split"]:
            assert path.exists()
        else:
            assert b <= start or a >= stop, "Reserve fresh questions"
    specs = dict(
        split=split,
        budget=BUDGET,
        arms=configs,
        source=EXT,
        prompt=digest(json.dumps(p).encode()),
        keys=digest(bytes(y)),
        n=len(p),
        primary="More correct completed answers with zero losses at equal cap, or the same correct set with fewer output tokens and less measured request time.",
        secondary="After unfinished generations, append the reasoning stop token and allow 16 more tokens in a separate replay. Include its cost.",
    )
    if not path.exists():
        save(path, dict(frozen=now(), **specs))
    plan = json.loads(path.read_text())
    assert all(plan[k] == v for k, v in specs.items())
    return plan


def run(split, settings):
    plan = lock(split, settings)
    for i, s in enumerate(variants(settings)):
        tag = f"extended-{split}-{i}"
        evidence = json.loads(REPORT.read_text())
        old = next((a for a in evidence["arms"] if a["tag"] == tag), None)
        if old and old.get("finished"):
            assert old["config"] == plan["arms"][i]
            continue
        measure(split, s, tag, fallback=True, plan=plan)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("split")
    parser.add_argument("--phi", type=int)
    parser.add_argument("--a", type=float, default=0)
    parser.add_argument("--b", type=float, default=0)
    args = vars(parser.parse_args())
    run(args.pop("split"), args)
