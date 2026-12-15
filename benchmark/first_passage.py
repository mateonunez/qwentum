"""P116.v1. Local, single-worker, development-only forced CLOSE experiment."""

import argparse
import fcntl
import json
import math
import os
from pathlib import Path
import tempfile
from time import perf_counter

from transfer import ROOT, check, sha
from bench_runner import LOCK, save
from home_gpqa import LANES, safety

PLAN = Path(__file__).with_name("first-passage-v1.json")
WORK = ROOT / ".bench-cache/first-passage-v1"
EOS = {248044, 248046}


def read(path):
    return json.loads(path.read_bytes())


def fingerprint(seq):
    return sha(json.dumps(seq).encode())


def signal(before, now, epsilon):
    delta = [y - x for x, y in zip(before, now, strict=True)]
    center = sum(delta) / len(delta)
    motion = math.sqrt(sum((x - center) ** 2 for x in delta))
    top, second = sorted(now, reverse=True)[:2]
    gap = top - second
    return dict(motion=motion, gap=gap, chi=motion / (gap + epsilon))


def schedule(plan):
    tasks = [(w, w["start"] + j, name) for w in plan["windows"] for j, name in enumerate(w["anchors"])]
    check(len({(w["question"], t) for w, t, _ in tasks}) == len(tasks) == 19, "window shape")
    check(sum(name is not None for _, _, name in tasks) == 13, "reference count")
    return sorted(tasks, key=lambda a: a[2] is None)


def material(plan):
    import run
    from efficiency import bank, CLOSE, OPEN, read_row
    from phases import raw

    binary = read(ROOT / "public/benchmark-en.json")
    registry = read(PLAN.with_name("bench-registry-v1.json"))
    check(sha(run.ENGINE.read_bytes()) == binary["engineSha256"], "engine")
    check(sha(run.TOKENIZER.read_bytes()) == binary["tokenizerSha256"], "tokenizer")
    check(sha(raw) == registry["matrix"], "matrix")
    check(sha(read_row(run.GGUF, CLOSE)) == registry["arms"]["Original"], "head")
    reports = []
    for path, digest in plan["sources"].items():
        file = ROOT / path
        check(sha(file.read_bytes()) == digest, "source drift")
        if path.startswith("public/"):
            reports.extend(read(file)["panels"])
    prompts, keys = bank("12-96")
    inputs = {}
    for lane in LANES:
        ids = lane["ids"]
        p = [prompts[i - 13] for i in ids]
        k = [keys[i - 13] for i in ids]
        check(fingerprint(p) == lane["prompts"] and sha(bytes(k)) == lane["targets"], "prompt set")
        for i, prompt, key in zip(ids, p, k, strict=True):
            check(prompt[-1] == OPEN and len(prompt) + lane["budget"] <= 6144, "context")
            inputs[i] = (prompt, key, lane)
    history = ROOT / ".bench-cache/response-history"
    check(not history.is_symlink() and history.stat().st_uid == os.getuid(), "history")
    refs, stems = {}, {}
    for w, t, name in schedule(plan):
        if name is None:
            continue
        q = w["question"]
        _, _, lane = inputs[q]
        check(w["lane"] == lane["name"], "lane")
        candidates = [
            a["rows"][lane["ids"].index(q)]
            for panel in reports
            if panel["ids"] == lane["ids"] and panel["budget"] == lane["budget"]
            for a in panel["arms"] if a["name"] == name
        ]
        check(len(candidates) == 1, "unique reference")
        r = candidates[0]
        check(r["reasoning"] == t and r["status"] in ("correct", "wrong"), "reference")
        file = history / f"{w['lane']}-{q}-{r['sequence']}.json"
        check(not file.is_symlink() and file.stat().st_uid == os.getuid(), "history owner")
        data = read(file)
        ids = data["ids"]
        check(data["meta"][0] == w["lane"] and data["meta"][2:4] == [q, lane["budget"]], "trace")
        check(fingerprint(ids) == r["sequence"] and len(ids) == r["emitted"], "sequence")
        check(all(type(x) is int and 0 <= x < 248320 for x in ids), "token type")
        check(ids.count(CLOSE) == 1 and ids[t] == CLOSE and ids[-1] in EOS, "termination")
        check(ids[:len(stems.get(q, []))] == stems.get(q, []), "shared prefix")
        stems[q] = ids[:t]
        refs[q, t] = r
    return inputs, stems, refs, raw, binary["engineSha256"]


def guard(active):
    reason, _ = safety(active)
    check(not reason, reason or "guard")


def measure(plan, work, prepared):
    import run
    from efficiency import CLOSE, OPEN, strict
    from phases import ids as letters
    from resource_budget import budget, execute, LIMITS

    inputs, stems, refs, raw, engine = prepared
    check(LIMITS["duty"] == budget.duty == 0.5 and LIMITS["workers"] == 1, "profile")
    run.CACHE = work  # Isolate native logs. Leave the global cache and the live reports alone.
    started = perf_counter()
    report = dict(revision=plan["revision"], plan=sha(PLAN.read_bytes()), engine=engine,
                  implementation=sha(Path(__file__).read_bytes()), duty=budget.duty, points=[])
    state = {}
    rows = report["points"]

    def capture(_, scores, sample):
        seq, t = state["seq"], state["t"]
        i = len(seq)
        if i == 0:
            digest = sha(scores[:CLOSE].tobytes() + scores[CLOSE + 1:].tobytes())
            check(digest == refs[state["q"], len(stems[state["q"]])]["others"], "initial logits")
        if i == t - 1:
            state["previous"] = scores[letters].tolist()
        if i == t:
            state["features"] = signal(state["previous"], scores[letters].tolist(), plan["epsilon"])
            token = CLOSE
        else:
            scores[CLOSE] = -math.inf
            token = int(scores.argmax())
            if i < t:
                check(token == stems[state["q"]][i], "prefix mismatch")
        seq.append(token)

    def requests():
        for w, t, name in schedule(plan):
            guard(True)
            q = w["question"]
            prompt, key, lane = inputs[q]
            seq = []
            state.clear()
            state.update(seq=seq, q=q, t=t)
            begin = budget.active_clock()
            while len(seq) < lane["budget"] and (not seq or seq[-1] not in EOS):
                yield prompt + seq
            ms = 1000 * (budget.active_clock() - begin)
            end = seq[-1] in EOS
            check(len(seq) > t and seq[t] == CLOSE and seq.count(CLOSE) == 1, "forced stop")
            status = strict(seq[:-1] if end else seq, end, key)
            if name:
                ref = refs[q, t]
                check(fingerprint(seq) == ref["sequence"] and status == ref["status"], "anchor mismatch")
            rows.append(dict(question=q, t=t, status=status, emitted=len(seq), ended=end,
                             anchor=name, activeMs=round(ms, 3), **state["features"]))
            save(work / "partial.json", report)
            print("P116", len(rows), "/ 19", "anchor matched" if name else "interior graded", flush=True)

    budget.observer = lambda _: guard(True)
    try:
        with tempfile.TemporaryDirectory(dir=work) as folder:
            path = Path(folder) / "original.gguf"
            run.patched(path, raw)
            _, _, times = execute(path, requests(), "p116", None, context=6144, limit=1,
                                  on_sample=capture, replay_from=OPEN, replay_start=lambda: not state["seq"])
        check(len(rows) == 19, "incomplete")
        report.update(elapsedSeconds=round(perf_counter() - started, 3), readyMs=round(times["readyMs"], 3),
                      busySeconds=round(budget.busy, 3), pauseSeconds=round(budget.paused, 3),
                      monitorSeconds=round(budget.telemetry, 3), calls=len(times["samples"]))
        save(work / "report.json", report)
    finally:
        budget.observer = None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true", help="Run the authorized native microbenchmark")
    args = parser.parse_args()
    check(__debug__ and LOCK.is_file() and not LOCK.is_symlink(), "lock")
    plan = read(PLAN)
    with LOCK.open() as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        guard(False)
        prepared = material(plan)
        print("P116 ready · 13 anchors, 6 interiors", flush=True)
        if args.run:
            check(not WORK.is_symlink(), "private directory")
            WORK.mkdir(mode=0o700, exist_ok=True)
            folder = Path(tempfile.mkdtemp(dir=WORK))
            print("Session", folder.name, flush=True)
            measure(plan, folder, prepared)


if __name__ == "__main__":
    main()
