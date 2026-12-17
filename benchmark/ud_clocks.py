"""Prepare or explicitly release a paired MMLU-Redux confirmation. No GPQA dispatch."""
import argparse
from contextlib import contextmanager
import fcntl
import json
import os
import platform
from pathlib import Path
import statistics
import subprocess
import sys
import tempfile
import time

import metal_gpqa
import ud_campaign as c
import ud_round
from transfer import ROOT, check, sha, stamp
from transfer_night import read
from transfer_agent import OPEN, CLOSE

sys.path.insert(0, str(ROOT))
from research.screen import clock_pool as pool, fresh_pool
from research.screen.clock_pool import SPEC, PHASES

HERE, metal, runner = c.HERE, c.metal, c.runner
FAMILY = read(HERE / "redux-clock-v2.json")
MEMBERS = FAMILY["members"]
PRIOR = fresh_pool.CACHE / SPEC["id"]
BASE = fresh_pool.CACHE / FAMILY["id"]
BRIDGE = BASE / "bridge"
FLAGS = dict(gpuLayers=37, batch=512, microBatch=128, topK=20, topP=0.95, temperature=1, repeatHold=256)
SOURCES = ("ud_clocks.py", "ud_clock_run.py", "ud_clock.cpp", "ud_round.py", "ud_divergence.py",
           "bench_metal.py", "bench_baseline.py", "metal_gpqa.py", "redux-clock-v1.json",
           "redux-clock-v2.json", "../research/screen/clockFamily.js", "bench-ud-round-v1.json",
           "../research/screen/clock_pool.py", "../research/screen/fresh_pool.py",
           "../research/screen/confirmation.js", "../research/screen/evaluate.js",
           "../research/screen/exposure.mjs", "../src/home/campaign.js", "../scripts/confirm.mjs")


def private(path, create=False):
    check(path.resolve() == path and not path.is_symlink(), "Unsafe clock path")
    if create:
        path.mkdir(mode=0o700, exist_ok=True)
    check(path.stat().st_uid == os.getuid() and not path.stat().st_mode & 0o077, "Owner-only path required")
    return path


def build(headers):
    """Compile against the approved local headers. Smoke uses synthetic logits only."""
    metal.identity(c.PROFILE)
    check(metal.digest(metal.BRIDGE) == "c96ebf73bdc5eeb61e67f692a7238172517030ee5f63725ba416de5b951c7d7c",
          "Decoder helper drift")
    lib = metal.HOME / ("llama-" + c.PROFILE["release"])
    with tempfile.TemporaryDirectory(dir=BASE) as folder:
        tmp = Path(folder)
        for name, pin in c.PROFILE["headers"].items():
            data = (headers / name).read_bytes()
            check(sha(data) == pin, "Header mismatch")
            (tmp / name).write_bytes(data)
        # Reuse only the common helpers. Preserve the source bound to previous receipts.
        (tmp / "metal_helpers.h").write_text(metal.BRIDGE.read_text().split("static void serve(")[0])
        exe = tmp / "bridge"
        subprocess.run(["/usr/bin/clang++", "-arch", "arm64", "-std=c++17", "-O2", "-Wall", "-Wextra",
                        "-Werror", "-I", tmp, HERE / "ud_clock.cpp", "-L", lib, "-Wl,-rpath," + str(lib),
                        "-lllama", "-lggml", "-lggml-cpu", "-lggml-base", "-o", exe], check=True, timeout=60)
        check(subprocess.check_output([exe, "--smoke"], timeout=20).strip() == b"4096 clock checks",
              "Draw continuity failed")
        exe.chmod(0o500)
        if not BRIDGE.exists():
            os.link(exe, BRIDGE)
        check(metal.digest(private(BRIDGE)) == metal.digest(exe), "Existing clock binary differs")


def calibration(rows, cap, candidate):
    """Estimate forced lengths from costs alone. No correctness or fresh row is an input."""
    a, b = ([r for r in rows if r["variant"] == v] for v in ("Original", candidate))
    check(a and len(a) == len(b) == len({r["id"] for r in a}) and
          {r["id"] for r in a} == {r["id"] for r in b}, "Unpaired timing data")
    tail = round(statistics.median(r["generated"] - r["reasoning"] for r in b if r["generated"] > r["reasoning"]))
    target = sum(r["generated"] for r in b)
    def cost(t):
        return sum(min(cap, t + tail) if r["reasoning"] > t else r["generated"] for r in a)
    fixed = min(range(32, cap - SPEC["reserve"], SPEC["grid"]), key=lambda t: (abs(cost(t)-target), t))
    return dict(questions=len(a), originalMs=round(1000 * sum(r["wall"] for r in a)),
                candidateMs=round(1000 * sum(r["wall"] for r in b)), target=target,
                fixed=fixed, tail=tail, projected=cost(fixed))


def check_history():
    day = read(HERE / "ud-day-zero-v1.json")
    report = read(c.ROOT / SPEC["reviewFolder"] / "review.json")
    check(report.pop("digest") == stamp(report) == SPEC["developmentReview"], "Review drift")
    for lane, cap in SPEC["caps"].items():
        receipt = report["receipts"][lane]
        check(receipt["plan"] == day[lane], "Unexpected series")
        live = read(c.ROOT / day[lane] / "live.json")
        check(stamp(live) == receipt["snapshot"] and live["state"] == "complete", "History changed")
        for name, item in MEMBERS.items():
            measured = calibration(live["rows"], cap, name)
            timing = dict(ms=measured["candidateMs"])
            if item["goal"] == "speed":
                timing["fixed"] = measured["fixed"]
            check(measured["originalMs"] == SPEC["timing"][lane]["originalMs"] and
                  timing == item["timing"][lane], "Clock calibration drift")


def weights():
    rows = ud_round.weights()
    check(set(rows) == {"Original", *MEMBERS} and
          all(sha(rows[k]) == spec["row"] for k, spec in MEMBERS.items()), "Candidate drift")
    return rows


def roster(picked):
    check(isinstance(picked, list) and picked and picked == [name for name in MEMBERS if name in picked],
          "Invalid confirmation selection")
    arms = list(dict.fromkeys(["Original", "Deadline", *(MEMBERS[k]["control"] for k in picked), *picked]))
    clocks = {k: {"Deadline": cap - SPEC["reserve"]} for k, cap in SPEC["caps"].items()}
    for arm in picked:
        item = MEMBERS[arm]
        if item["goal"] == "speed":
            for lane in clocks:
                clocks[lane][item["control"]] = item["timing"][lane]["fixed"]
    check(all(name == "Original" or name in MEMBERS or name in clocks["short"] for name in arms),
          "Unknown confirmation control")
    return arms, clocks


def schedule(manifest):
    jobs = []
    arms = manifest["design"]["arms"]
    for phase in PHASES:
        for lane in SPEC["caps"]:
            panel = manifest["panels"][lane]
            for r in manifest[phase]:
                k = (len(jobs) // len(arms)) % len(arms)
                for arm in arms[k:] + arms[:k]:
                    jobs.append(dict(index=len(jobs), suite="redux-" + lane, phase=phase, id=r["id"],
                                     variant=arm, cap=panel["cap"], seed=r["seed"],
                                     clock=panel["clocks"].get(arm, -1)))
    return jobs


def prompts(groups, grade=False):
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(metal.HOME / "tokenizer.json"))
    wanted = {r["group"]: r for phase in PHASES for r in groups[phase]}
    bank = {}
    for subject in sorted(SPEC["sources"]):
        for row in pool.subject(subject, BASE / "sources", grade=grade):
            item = wanted.get(fresh_pool.group(row["question"]))
            if not item:
                continue
            check(item["subject"] == subject and item["id"] not in bank and fresh_pool.eligible(row),
                  "Unexpected selected item")
            options = "\n".join(f"{letter}) {o}" for letter, o in zip("ABCD", row["choices"], strict=True))
            body = row["question"] + "\n" + options + "\nReply with the letter only."
            ids = tok.encode(metal_gpqa.TEMPLATE.format(body)).ids
            check(10 < len(ids) <= SPEC["context"] - max(SPEC["caps"].values()) and
                  ids[-1] == OPEN and ids.count(OPEN) == 1 and CLOSE not in ids, "Unsafe prompt")
            value = {"ids": ids}
            if grade:
                check(type(row["answer"]) is int and row["answer"] in range(4), "Invalid target")
                value["expected"] = row["answer"]
            bank[item["id"]] = value
    check(len(bank) == len(wanted), "Missing question")
    return tok, bank


def identity():
    from ud_clock_release import protocol_sources

    check(sys.platform == "darwin" and platform.machine() == "arm64" and
          FAMILY["python"] == f"{sys.implementation.name}-{platform.python_version()}-macos-aarch64-none",
          "Use the pinned native Python for confirmation")
    files = set(SOURCES + c.SOURCES + runner.SOURCES) - {"run.py"}
    return stamp(dict(files=protocol_sources({f: metal.digest(HERE / f) for f in files}),
                      binary=metal.digest(private(BRIDGE)), spec=SPEC))


def manifest(reservation, bank, picked, revision, previous):
    arms, thresholds = roster(picked)
    check(FAMILY["dataset"] == SPEC["id"] and SPEC["gpuLayers"] == 37 and SPEC["context"] == 6144 and
          SPEC["caps"] == {"short": 1024, "long": 4096} and SPEC["reserve"] == 32 and
          not SPEC["autoStart"] and not SPEC["autoTransfer"], "Protocol drift")
    groups = {k: [r.copy() for r in reservation["groups"][k]] for k in PHASES}
    count = SPEC["eachPhasePerSubject"] * len(SPEC["sources"])
    seeds = set()
    for phase in PHASES:
        check(len(groups[phase]) == count, "Incomplete phase")
        for r in groups[phase]:
            seed = 1 + int(sha((SPEC["id"]+"/seed/"+r["group"]).encode())[:12], 16) % (2**32-2)
            check(seed not in seeds, "Duplicate seed")
            r["seed"] = seed
            seeds.add(seed)
    exposed = [dict(id="prior"+g[:20], group=g) for g in reservation["excluded"]]
    inputs = stamp({k: v["ids"] for k, v in bank.items()})
    implementation = identity()
    environment = runner.identity(c.first.PARENT)
    panels = {}
    for lane, cap in SPEC["caps"].items():
        clocks = thresholds[lane]
        panels[lane] = dict(cap=cap, clocks=clocks, protocol=stamp([implementation, environment, inputs, cap, clocks]))
    claims = []
    for name in picked:
        item = MEMBERS[name]
        goal, control = item["goal"], item["control"]
        effect = ("saves time at comparable token cost" if goal == "speed" else
                  "corrects explicit errors without losing correct answers")
        discovery = ud_round.SHORT if name in ud_round.SHORT["closeRows"] else c.PLAN
        claims.append(dict(source=name, revision=f"{name}-clock-v2-r{revision}", parents=[name],
                    discovery=discovery["development"], screen=SPEC["developmentReview"], environment=environment,
                    prediction=f"{name} {effect} against Original and {control} at the registered dose.",
                    falsifier="Lost success, new error, control tie or a gain depending on one group.",
                    openEnded=False, targets=["terminal", "deepswe", "nl2repo"],
                    plan=dict(version=1, id=name, family="other", ablation=control, goal=goal,
                              reference="Original", control=control, implementation=stamp([implementation, item["row"]]),
                              fit=[r["id"] for r in exposed], supported=True, split="fresh", cost="native", setupMs=0)))
    return dict(version=3, id=FAMILY["id"], registry=stamp(FAMILY), exposure=stamp([pool.HISTORY, exposed]),
                claims=claims, exposed=exposed, panels=panels, **groups,
                design=dict(spec=FAMILY, execution=FLAGS, inputs=inputs, eligible=reservation["eligible"],
                            revision=revision, previous=previous, arms=arms, picked=picked, implementation=implementation,
                            autoStart=False, autoTransfer=False, promptOrder="source", seed="sha256-group-v1",
                            fitScope="conservative exclusion of all prior and reserved groups",
                            ms="cold trial including load and grading", activeMs="generation plus grading"))


def freeze(path):
    return subprocess.check_output(["node", ROOT / "scripts/confirm.mjs", "freeze", path],
                                   text=True, timeout=30, cwd=ROOT).strip()


@contextmanager
def planning_lock():
    """Only one selection may be prepared or released. Never use the inference lock for planning."""
    with open(private(BASE) / ".planning.lock", "a", opener=lambda p, flags:
              os.open(p, flags | os.O_NOFOLLOW, 0o600)) as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def latest():
    revisions = sorted(int(p.name[1:]) for p in private(BASE).glob("r[0-9]*"))
    check(revisions == list(range(1, len(revisions)+1)), "Broken revision history")
    return len(revisions)


def saved_seal(revision):
    return read(private(private(BASE / f"r{revision}") / "seal.json"))["seal"]


def reservation_from(plan):
    return dict(groups={k: plan[k] for k in PHASES}, excluded=[r["group"] for r in plan["exposed"]],
                eligible=plan["design"]["eligible"])


def inspect():
    revision = latest()
    check(revision, "No prepared confirmation")
    folder = private(BASE / f"r{revision}")
    path = private(folder / "plan.json")
    plan = read(path)
    seal = freeze(path)
    check(saved_seal(revision) == seal and plan["design"]["spec"] == FAMILY, "Plan or seal mismatch")
    _, bank = prompts(plan)
    previous = saved_seal(revision-1) if revision > 1 else None
    check(plan == manifest(reservation_from(plan), bank, plan["design"]["picked"], revision, previous),
          "Inputs, release or implementation changed")
    return plan, seal


def unused(root):
    check(not (root / "run").exists() and not (root / "run").is_symlink(), "Panel already in use")


def save_selection(picked, expected, fetch=False):
    """Call under planning_lock. Old freezes stay readable but cannot be released."""
    roster(picked)
    unused(BASE)
    unused(PRIOR)
    n = latest()
    if n:
        current = BASE / f"r{n}"
        for path in (current / "reviewed", current / "pilot" / "run"):
            check(not path.exists() and not path.is_symlink(), "Roster locked by pilot or panel review")
        old, seal = inspect()
        check(expected == seal and old["design"]["picked"] != picked, "Stale or unchanged selection")
    else:
        check(expected is None, "Missing prior revision")
    check_history()
    weights()
    sources = private(BASE / "sources", True)
    # A roster edit reuses a sealed panel. Never ask a web request for the
    # archive password. Release still rebuilds exclusions from the originals.
    if n:
        reserved = old
    elif (PRIOR / "plan.json").exists():
        path = private(private(PRIOR) / "plan.json")
        reserved = read(path)
        check(reserved["id"] == SPEC["id"] and reserved["design"]["spec"] == SPEC and
              freeze(path) == read(private(PRIOR / "seal.json"))["seal"], "Prior study mismatch")
    else:
        reserved = None
    reservation = reservation_from(reserved) if reserved else pool.reserve(sources, fetch=fetch)
    _, bank = prompts(reservation["groups"])
    plan = manifest(reservation, bank, picked, n+1, expected)
    if reserved:
        for name, digest in pool.HISTORY.items():
            path = fresh_pool.CACHE / name
            check(path.resolve() == path and metal.digest(path) == digest, "Prior exposure changed")
        check(all(reserved[p] == plan[p] for p in (*PHASES, "exposure")) and
              reserved["design"]["inputs"] == plan["design"]["inputs"], "The reserved questions changed")
    with tempfile.TemporaryDirectory(dir=BASE) as tmp:
        folder = Path(tmp) / "revision"
        private(folder, True)
        runner.save(folder / "plan.json", plan)
        seal = freeze(folder / "plan.json")
        runner.save(folder / "seal.json", dict(seal=seal))
        target = BASE / f"r{n+1}"
        check(not target.exists() and not target.is_symlink(), "Existing revision")
        folder.rename(target)
    return plan, seal


def prepare(headers):
    private(BASE, True)
    with planning_lock():
        unused(PRIOR)
        unused(BASE)
        if latest():
            from ud_clock_release import current
            return current()
        build(headers)
        sources = private(BASE / "sources", True)
        for subject in SPEC["sources"]:
            name = subject + ".arrow"
            prior = PRIOR / "sources" / name
            if prior.exists() and not (sources / name).exists():
                os.link(private(prior), sources / name)
        return save_selection(FAMILY["defaults"], None, fetch=True)


def main():
    import ud_clock_release as release

    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--prepare", type=Path, metavar="HEADERS")
    mode.add_argument("--inspect", action="store_true")
    mode.add_argument("--save", nargs="+", metavar="ID")
    mode.add_argument("--approve", metavar="SEAL")
    mode.add_argument("--preflight", action="store_true")
    mode.add_argument("--review-request", type=Path, metavar="NEW_FILE")
    parser.add_argument("--expected")
    parser.add_argument("--deadline", type=int)
    parser.add_argument("--resume-session")
    parser.add_argument("--attestation", type=Path)
    parser.add_argument("--reviewer-key", metavar="FINGERPRINT")
    args = parser.parse_args()
    os.umask(0o077)
    check(bool(args.save) == (args.expected is not None), "Expected seal required only for changes")
    check((args.attestation is None) == (args.reviewer_key is None), "Specify attestation and reviewer key together")
    if args.approve is None:
        check(args.deadline is None and args.resume_session is None, "Unexpected release arguments")
        check(args.preflight or args.attestation is None, "Use --preflight to check a signed review")
        if args.preflight or args.review_request:
            with planning_lock():
                print(json.dumps(release.preflight(args)))
            return
        if args.save:
            with planning_lock():
                plan, seal = save_selection(args.save, args.expected)
        else:
            if args.prepare:
                plan, seal = prepare(args.prepare)
            else:
                with planning_lock():
                    plan, seal = release.current()
        print(json.dumps(dict(id=plan["id"], seal=seal, revision=plan["design"]["revision"],
                              groups=sum(len(plan[p]) for p in PHASES), arms=plan["design"]["arms"],
                              eligible=sum(plan["design"]["eligible"].values()), trials=len(schedule(plan)),
                              review="independent attestation required", launched=False)))
        return
    check(args.attestation and args.deadline and time.time() < args.deadline, "Review and cutoff required")
    from ud_clock_run import ClockStudy, execute
    check(runner.LOCK.is_file() and not runner.LOCK.is_symlink(), "Missing shared lock")
    with runner.LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        with planning_lock():
            plan, seal, review = release.admit(args)
            check(not runner.safety(False)[0] and time.time() < args.deadline, "Expired or resource hold")
            run = ClockStudy(plan, seal, schedule(plan), review, args.deadline, args.resume_session)
        execute(run, lock)


if __name__ == "__main__":
    main()
