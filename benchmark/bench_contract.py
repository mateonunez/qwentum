"""Validate public v2, v3 and v4 benchmark plans and deterministically enumerate trials.

This module reads public JSON only. A matching digest binds the plan's contents.
It gives no permission to run a trial or change an existing revision.
"""

import hashlib
import json
import re
from copy import deepcopy
from pathlib import Path


def _unique_pairs(pairs):
    value = dict(pairs)
    if len(value) != len(pairs):
        raise ValueError("Duplicate JSON field")
    return value


def _read(path):
    return json.loads(Path(path).read_bytes(), object_pairs_hook=_unique_pairs)


def _require(ok, message):
    if not ok:
        raise ValueError(message)


def _digest(obj):
    raw = json.dumps(obj, sort_keys=True, ensure_ascii=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(raw.encode("ascii")).hexdigest()


_HERE = Path(__file__).parent
_SPEC = _read(_HERE / "bench-v2.json")
_NIGHTS = _read(_HERE / "transfer-nights-v1.json")
_PILOT = _read(_HERE / "transfer-pilot-v1.json")
_CATALOG = _read(_HERE / "transfer-v1.json")
# Each link binds the next. The schedule contains the exact registered Q8 row hashes.
_require(_digest(_NIGHTS) == _SPEC["registry"], "Variant registry changed")
_require(_digest(_PILOT) == _NIGHTS["pilot"], "Pilot task set changed")
_require(_digest(_CATALOG) == _PILOT["catalog"], "Task catalog changed")


def default_plan():
    return {**deepcopy(_SPEC["defaults"]), "registry": _SPEC["registry"]}


def registry(plan):
    """Resolve only a project-owned registry and recheck its pins at each trust boundary."""
    version = plan["version"]
    _require(type(version) is int and version in (2, 3, 4), "Unsupported contract version")
    nights = _read(_HERE / "transfer-nights-v1.json")
    _require(_digest(nights) == _SPEC["registry"], "Variant registry changed")
    if version == 4:
        frozen = _read(_HERE / "bench-ud-v1.json")
        pilot = _read(_HERE / "bench-ud-pilot.json")
        _require(
            _digest(frozen) == plan["registry"] == pilot["registry"]
            and frozen["id"] == "ud-iq3-xxs-v1"
            and frozen["pilot"] == nights["pilot"]
            and frozen["tokenizer"] == _CATALOG["tokenizer"]
            and frozen["rotation"] == list(frozen["arms"]) == ["Original"],
            "Unsloth registry changed",
        )
        return frozen
    if version == 2:
        _require(plan["registry"] == _SPEC["registry"], "Unknown registry")
        return nights

    spec = _read(_HERE / "bench-v3.json")
    _require(
        type(spec) is dict and type(spec.get("version")) is int
        and spec["version"] == 3 and plan["registry"] == spec.get("registry"),
        "Unknown registry",
    )
    frozen = _read(_HERE / "bench-registry-v1.json")
    _require(type(frozen) is dict and _digest(frozen) == plan["registry"], "Variant registry changed")
    _require(
        frozen.get("id") == "bench-registry-v1"
        and frozen.get("parent") == _SPEC["registry"]
        and frozen.get("pilot") == nights["pilot"]
        and frozen.get("matrix") == nights["matrix"],
        "Registry lineage changed",
    )
    arms, order = frozen.get("arms"), frozen.get("rotation")
    _require(
        type(arms) is dict
        and type(order) is list
        and all(type(name) is str and name in arms for name in order)
        and all(re.fullmatch(r"Original|H[0-9][A-Za-z0-9_.+-]{0,40}", name) for name in arms)
        and len(arms) == len(order) == len(set(order))
        and order[: len(nights["rotation"])] == nights["rotation"]
        and all(arms.get(name) == digest for name, digest in nights["arms"].items())
        and all(type(h) is str and re.fullmatch(r"[a-f0-9]{64}", h) for h in arms.values())
        and len(set(arms.values())) == len(arms),
        "Invalid registry arms",
    )
    return frozen


def held_task(suite, task):
    for row in _SPEC["held"]:
        if row["suite"] == suite and row["id"] == task:
            return row["reason"]
    return None


def _selection(values, options, message):
    _require(
        type(values) is list
        and 0 < len(values) <= len(options)
        and all(type(v) is type(options[0]) and v in options for v in values)
        and len(set(values)) == len(values),
        message,
    )


def _shape(plan):
    fields = {
        "version",
        "id",
        "revision",
        "mode",
        "variants",
        "capture",
        "context",
        "turnCap",
        "lanes",
        "registry",
    }
    _require(type(plan) is dict and fields == set(plan) - {"digest"}, "Invalid plan fields")
    frozen = registry(plan)
    _require(type(plan["id"]) is str and re.fullmatch(r"[a-z][a-z0-9-]{0,47}", plan["id"]), "Invalid plan ID")
    _require(type(plan["revision"]) is int and 1 <= plan["revision"] <= 999999, "Invalid revision")
    _require(type(plan["capture"]) is bool, "Invalid capture setting")
    if plan["version"] == 4 and type(plan["lanes"]) is list and any(
        type(lane) is dict and lane.get("suite") in ("gpqa-short", "gpqa-long") for lane in plan["lanes"]
    ):
        presets = {
            1: "564dfd8f63d38d9d79752a1952d57f706fcbe64e0f8958607b700fb452b8f7d2",
            2: "83ade11b41e1e10e69c8ac2b6e58d64b0fd5a379d802a3e8ac088af2a4b95688",
        }
        _require(
            _digest({k: v for k, v in plan.items() if k != "digest"}) == presets.get(plan["revision"]),
            "Invalid Metal GPQA protocol",
        )
        return
    if plan["version"] == 4 and type(plan["lanes"]) is list and any(
        type(lane) is dict and lane.get("suite") == "baseline" for lane in plan["lanes"]
    ):
        spec = _read(_HERE / "bench-baseline-v1.json")
        _require(
            _digest(spec) == "b6f642edf06aedc308bd9d3128f6d2e6cd039cbd8907113a8de9afd8bbb89617"
            and plan["mode"] == "pilot" and plan["variants"] == ["Original"]
            and type(plan["turnCap"]) is int and plan["turnCap"] == spec["cap"]
            and type(plan["context"]) is int and plan["context"] == frozen["inputLimit"]
            and _digest(plan["lanes"]) == _digest([dict(suite="baseline", ids=spec["ids"], caps=[spec["cap"]])]),
            "Invalid baseline protocol",
        )
        return
    for field, options in (("context", "contexts"), ("turnCap", "turnCaps")):
        _require(type(plan[field]) is int and plan[field] in _SPEC[options], "Invalid context or turn cap")
    if plan["version"] == 4:
        _require(
            plan["context"] <= frozen["inputLimit"] and plan["turnCap"] <= frozen["turnLimit"],
            "Metal context or turn cap exceeded",
        )
    variants = plan["variants"]
    _selection(variants, frozen["rotation"], "Unknown or duplicate version")
    _require(variants[0] == "Original", "Original must be first")
    _require(plan["mode"] == ("pilot" if len(variants) == 1 else "comparison"), "Mode and versions disagree")
    lanes = plan["lanes"]
    _require(type(lanes) is list and 0 < len(lanes) <= len(_PILOT["suites"]), "Invalid lanes")
    seen = set()
    for lane in lanes:
        _require(type(lane) is dict and set(lane) == {"suite", "ids", "caps"}, "Invalid lane fields")
        suite = lane["suite"]
        _require(
            type(suite) is str and suite in _PILOT["suites"] and suite not in seen,
            "Unknown or duplicate benchmark",
        )
        seen.add(suite)
        _selection(lane["ids"], _PILOT["suites"][suite]["ids"], "Unknown or duplicate task")
        _require(not any(held_task(suite, task) for task in lane["ids"]), "Task on hold for capacity")
        _selection(lane["caps"], _SPEC["caps"], "Invalid or duplicate budget")


def seal(draft):
    _shape(draft)
    if "digest" in draft:
        return deepcopy(validate(draft))
    return {**deepcopy(draft), "digest": _digest(draft)}


def validate(plan):
    _shape(plan)
    expected = _digest({k: v for k, v in plan.items() if k != "digest"})
    _require(plan.get("digest") == expected, "Plan digest mismatch")
    return plan


def load(path):
    return validate(_read(path))


def jobs(plan):
    """Expand a plan in cap rounds, rotating the first variant across tasks and lanes."""
    validate(plan)
    trials = []
    variants = plan["variants"]
    for step in range(max(len(lane["caps"]) for lane in plan["lanes"])):
        for i, lane in enumerate(plan["lanes"]):
            if step >= len(lane["caps"]):
                continue
            for j, task in enumerate(lane["ids"]):
                start = (i + j + step) % len(variants)
                for variant in variants[start:] + variants[:start]:
                    trials.append(
                        {
                            "index": len(trials),
                            "suite": lane["suite"],
                            "id": task,
                            "cap": lane["caps"][step],
                            "variant": variant,
                        }
                    )
    return trials
