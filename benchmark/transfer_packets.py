"""Prepare private paired inputs for later review. Never open a model, guest or execution queue."""

import argparse
import json
import os
import tempfile
import tomllib
from pathlib import Path

from transfer import PLAN, ROOT, check, sha, stamp
from transfer_environment import banks, stage
from transfer_nights import NIGHTS, ORDER, design, preview
from transfer_pilot import PILOT, prepare

DEST = ROOT / ".bench-cache/transfer-nights-v1"


def rows(plan):
    from final_methods import static_edit
    from run import GGUF
    from short_h16 import build, development

    h, gaps, c, d0, mask, _, labels, fixed = development()
    h37, _ = static_edit(h, gaps, c, d0, mask, labels, fixed)
    controls, _ = build()
    with GGUF.open("rb") as model:
        model.seek(11026432 + 3035103232 + 248069 * 2176)
        original = model.read(2176)
    result = {"Original": original, "H37": h37, "H16.3": controls["H16.3"]}
    check({k: sha(v) for k, v in result.items()} == plan["arms"], "Candidate row drift")
    check(sha((ROOT / "public/qwen4.bf16").read_bytes()[:2097152]) == plan["matrix"], "Matrix drift")
    return result


def describe(suite, name, files):
    prompt = "start.md" if suite == "nl2repo" else "instruction.md"
    check(files[prompt].strip() and all("solution" not in Path(k).parts for k in files), "Invalid inputs")
    if suite == "nl2repo":
        check(all(json.loads(files[key]) for key in ("test_commands.json", "test_files.json")), "No tests")
        check(int(files["test_case_count.txt"]) > 0, "Invalid project denominator")
        image = f"ghcr.io/multimodal-art-projection/nl2repobench/{name.lower()}:1.0"
        limits = {}
    else:
        meta = tomllib.loads(files["task.toml"].decode())
        check(meta["verifier"]["environment_mode"] == "separate", "Requires a different harness")
        env = meta["environment"]
        image = env.get("docker_image")
        limits = {k: env[k] for k in ("cpus", "memory_mb", "storage_mb")}
    return {
        "prompt": sha(files[prompt]),
        "source": stamp({k: sha(v) for k, v in files.items()}),
        "imageReference": image,
        "capacity": limits,
    }


def packetize(plan, pilot, catalog, tmp):
    bank = banks()
    for suite, spec in pilot["suites"].items():
        hashes = {
            task["id"]: {k: sha(v) for k, v in bank[suite][task["id"]].items()}
            for task in catalog["panels"][suite]["tasks"]
        }
        check(stamp(hashes) == spec["sourceDigest"], "Source identity changed")
    for name, row in rows(plan).items():
        stage(tmp, f"rows/{name}.q8", row)
    receipts = {}
    for batch in plan["schedule"]:
        key, suite = batch["id"], batch["suite"]
        packet = preview(plan, pilot, key, [])
        packet.update(
            id=key,
            suite=suite,
            schedule=stamp(plan),
            arms=plan["arms"],
            stage=batch["stage"],
            scoring=pilot["suites"][suite]["scoring"],
            requires=plan["requires"],
        )
        for task in packet["trials"]:
            name = task["id"]
            material = bank[suite][name]
            task.update(describe(suite, name, material))
            for path, data in material.items():
                stage(tmp, f"{key}/private/{name}/{path}", data)
            prompt = "start.md" if suite == "nl2repo" else "instruction.md"
            stage(tmp, f"{key}/input/{name}/{prompt}", material[prompt])
        stage(tmp, key + "/review.json", json.dumps(packet, indent=2).encode())
        receipts[key] = stamp(packet)
    stage(tmp, "receipts.json", json.dumps(receipts, indent=2).encode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", action="store_true", help="Write missing private packets once")
    args = parser.parse_args()
    os.umask(0o077)
    pilot = prepare()
    catalog = json.loads(PLAN.read_bytes())
    plan = design(pilot, catalog)
    check(pilot == json.loads(PILOT.read_bytes()) and plan == json.loads(NIGHTS.read_bytes()), "Plan drift")
    with tempfile.TemporaryDirectory(dir=DEST.parent) as temp:
        tmp = Path(temp)
        packetize(plan, pilot, catalog, tmp)
        if args.stage and not DEST.exists():
            tmp.rename(DEST)
        else:

            def inventory(folder):
                return {
                    str(p.relative_to(folder)): sha(p.read_bytes()) for p in folder.rglob("*") if p.is_file()
                }

            check(inventory(DEST) == inventory(tmp), "Missing or modified private packet")
    n = sum(len(batch["tasks"]) for batch in plan["schedule"])
    print(f"Verified {len(plan['schedule'])} packets and {n} tasks x {len(ORDER)} variants. All held.")


if __name__ == "__main__":
    main()
