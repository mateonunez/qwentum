"""Read-only GPQA evidence import. No model, scheduling or promotion dependencies."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re
import tempfile

import metal_gpqa
from transfer import ROOT, check, sha, stamp
from transfer_agent import CLOSE, EOS

HERE = ROOT / "benchmark"
CACHE = ROOT / ".bench-cache"
RUNS = CACHE / "ud-study-v1/runs"
STORE = CACHE / "semantic-v1"
RULE = "gpqa-choice-v1"
LETTERS = "ABCD"
COMPACT = ("unified", "short-extension-v1", "short-extension-v2", "short-queue",
           "h33-v1", "gpqa-final-v1", "long-extension-v1", "gpqa-focus-v1",
           "gpqa-temporal-v1", "gpqa-temporal-v2", "gpqa-temporal-v3")


def read(path):
    check(not path.is_symlink() and path.is_file(), "Missing or redirected evidence")
    def unique(fields):
        mapped = dict(fields)
        check(len(fields) == len(mapped), "Duplicate JSON field")
        return mapped
    return json.loads(path.read_bytes(), object_pairs_hook=unique)


def save(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(json.dumps(data, sort_keys=True, ensure_ascii=False).encode())
    os.replace(tmp.name, path)


def compact_hash(value):
    return sha(json.dumps(value, sort_keys=True).encode())


def options(tok, ids):
    text = tok.decode(ids, skip_special_tokens=False)
    parts = re.split(r"\n[A-D]\) ", text)
    check(len(parts) == 5 and "\nReply with the letter only." in parts[4], "Unrecognized option order")
    return parts[1:4] + [parts[4].split("\nReply with the letter only.")[0]]


def questions():
    from tokenizers import Tokenizer

    path = Path.home() / ".local/share/qwentum/ud-iq3-xxs-v1/tokenizer.json"
    digest = sha(path.read_bytes())
    check(digest == read(HERE / "bench-ud-v1.json")["tokenizer"]
          == read(ROOT / "public/benchmark-en.json")["tokenizerSha256"], "Tokenizer drift")
    tok = Tokenizer.from_file(str(path))
    bank = metal_gpqa.bank(tok, read(HERE / "bench-ud-gpqa.json"))
    prompts, keys = metal_gpqa.extended(tok)
    for i, ids in enumerate(prompts):
        name = f"E{i+1}"
        if name in bank:
            check(bank[name]["ids"] == ids and bank[name]["expected"] == keys[i], "Panel mismatch")
        bank.setdefault(name, dict(ids=ids, expected=keys[i]))
    return tok, bank


def read_answer(tok, ids, ended, status):
    check(bool(ids) and all(type(i) is int and 0 <= i < 248320 for i in ids), "Bad token stream")
    check((ids[-1] in EOS) == ended and not any(i in EOS for i in ids[:-1]), "Termination mismatch")
    core = ids[:-1] if ended else ids
    if CLOSE not in core:
        check(status == "unfinished", "Missing close")
        return None, None
    tail = core[core.index(CLOSE) + 1:]
    text = tok.decode(tail, skip_special_tokens=False).strip()
    match = re.fullmatch(r"([A-D])\)?|\*\*([A-D])\*\*", text) if ended and CLOSE not in tail else None
    if match:
        check(status in ("correct", "wrong"), "Unexpected valid choice")
        return match[1] or match[2], None
    # Preserve the frozen grammar for less common valid wrappers.
    if status in ("correct", "wrong"):
        letters = [l for i, l in enumerate(LETTERS)
                   if metal_gpqa.strict(tok, core, ended, i) == "correct"]
        check(len(letters) == 1, "Cannot recover a unique submitted choice")
        return letters[0], None
    check(status == "invalid", "Unexpected non-answer")
    check(metal_gpqa.strict(tok, core, ended, 0) == "invalid", "Format grade drift")
    return None, {"answer": text, "closed": core.count(CLOSE), "ended": ended}


def archived_letter(index):
    if index is None:
        return None
    check(type(index) is int and 0 <= index < len(LETTERS), "Invalid recorded option")
    return LETTERS[index]


def record(source, trial, lane, arm, q, strict, evidence, stream, choice, basis, case=None):
    check(strict in ("correct", "wrong", "invalid", "unfinished"), "Unknown status")
    check(bool(choice) == (strict in ("correct", "wrong")) and choice in (*LETTERS, None),
          "Recorded choice inconsistent")
    check(not case or strict == "invalid", "Unexpected review case")
    return dict(source=source, trial=trial, lane=lane, arm=arm, question=q, strict=strict,
                evidence=evidence, stream=stream, choice=choice, basis=basis, case=case)


def native(tok, bank, sources, runs=RUNS):
    for src in sources:
        name = src["plan"]
        check(re.fullmatch("[0-9a-f]{64}", name), "Bad plan")
        directory = runs / name
        live = read(directory / "live.json")
        plan = read(directory / "plan.json")
        check(live["digest"] == name == plan.pop("digest") == stamp(plan)
              and live["protocol"] == read(directory / "protocol.json")["digest"], "Unbound snapshot")
        rows = live["rows"]
        if "grades" in src:
            check(stamp(rows) == src["grades"] and len(rows) == src["count"], "Archive drift")
        seen = set()
        for i, row in enumerate(rows):
            q, arm, suite = row["id"], row["variant"], row["suite"]
            lane = suite.removeprefix("gpqa-")
            check(row["index"] == i and suite in ("gpqa-short", "gpqa-long")
                  and arm in plan["variants"] and any(l["suite"] == suite and q in l["ids"]
                                                       for l in plan["lanes"])
                  and row["cap"] == bank[q]["cap"] and row["cap"] == (1024 if lane == "short" else 4096)
                  and (arm, q) not in seen, "Unexpected GPQA job")
            seen.add((arm, q))
            folder = directory / str(i)
            trace = read(folder / "reasoning.json")
            check(trace["digest"] == name and trace["index"] == i and trace["tag"] == row["tag"]
                  and trace["protocol"] == live["protocol"], "Wrong receipt")
            turn, = trace["turns"]
            ids = turn["tokenIds"]
            check(turn["sequenceHash"] == stamp(ids) and len(ids) == row["generated"]
                  and turn["promptHash"] == stamp(bank[q]["ids"]), "Wrong trace")
            if (folder / "result.json").exists():
                result = read(folder / "result.json")
                seal = result.pop("seal")
                check(seal == stamp(result) and result["turnsHash"] == stamp([turn])
                      and result["protocol"] == live["protocol"]
                      and all(result["job"][k] == row[k] for k in ("suite", "variant", "id", "index", "cap"))
                      and all(result[k] == row[k] for k in ("tag", "gpqaStatus", "reward", "generated",
                                                             "reasoning", "naturalEnd", "end")), "Receipt drift")
            else:
                # Series v2 embeds v1 and its reference. Its frozen grade digest covers these rows.
                check("grades" in src and name == read(HERE / "bench-ud-series-v2.json")["digest"]
                      and arm in ("Original", "H1", "H2", "H3"), "Missing result")
            status = row["gpqaStatus"]
            check(row["reward"] == int(status == "correct") and row["end"] ==
                  {"unfinished": "limit", "invalid": "invalid"}.get(status, "submitted"), "Outcome drift")
            choice, case = read_answer(tok, ids, row["naturalEnd"], status)
            yield record(name, i, lane, arm, q, status, stamp(row), turn["sequenceHash"], choice, "trace", case)


def compact(tok, bank):
    files = CACHE / "response-history"
    for label in COMPACT:
        src = read(ROOT / "public" / f"dimension-{label}.json")
        for panel in src["panels"]:
            lane = panel["name"].split("-")[0]
            if lane not in ("long", "short"):
                continue
            require_panel(panel, bank)
            if panel.get("seal"):
                check(compact_hash(panel["arms"]) == panel["seal"], "Compact seal changed")
            for arm in panel["arms"]:
                for num, row in zip(panel["ids"], arm["rows"], strict=True):
                    if row is None:
                        continue
                    q, h = f"E{num}", row["sequence"]
                    check(re.fullmatch("[0-9a-f]{64}", h), "Bad sequence digest")
                    path = files / f"{lane}-{num}-{h}.json"
                    choice = archived_letter(row["choice"])
                    basis, case = "record", None
                    if path.exists():
                        data = read(path)
                        ids = data["ids"]
                        check(compact_hash(ids) == h and data["meta"][0] == lane and data["meta"][2] == num
                              and data["meta"][3] == panel["budget"], "Unbound Compact trace")
                        base = row.get("baseStatus", row["status"])
                        decoded, case = read_answer(tok, ids, ids[-1] in EOS, base)
                        before = row.get("baseChoice", row["choice"])
                        check(decoded == archived_letter(before), "Bad base choice")
                        basis = "trace"
                    if "baseChoice" in row:
                        # Verification policies may override the base choice. Never score the anchor instead.
                        if row["choice"] != row["baseChoice"] or row["status"] != row["baseStatus"]:
                            basis, case = "policy", None
                    yield record("compact-" + label, f"{lane}/{arm['name']}/{q}", lane, arm["name"], q,
                                 row["status"], stamp(row), h, choice, basis, case)


def require_panel(panel, bank):
    lane = next(x for x in read(HERE / "unified-plan.json")["lanes"]
                if x["name"] == panel["name"].split("-")[0])
    check(lane["ids"] == panel["ids"] and lane["budget"] == panel["budget"]
          and lane["targets"] == sha(bytes(bank[f"E{i}"]["expected"] for i in panel["ids"])),
          "Wrong Compact references")


def legacy(bank):
    for label in ("confirmation", "confirmation-long", "dimension-h52-main", "dimension-h52-long"):
        src = read(ROOT / "public" / f"{label}.json")
        plan = read(HERE / (label.removeprefix("dimension-") + "-plan.json"))
        lane = "long" if label.endswith("-long") else "main"
        parent = read(HERE / ("confirmation-long-plan.json" if lane == "long" else "confirmation-plan.json"))
        prompts = [bank[f"E{i}"] for i in src["ids"]]
        check(src["plan"] == compact_hash(plan) and src["budget"] == plan["budget"]
              and [a["config"] for a in src["arms"]] == plan["configs"]
              and parent["targets"] == sha(bytes(q["expected"] for q in prompts))
              and parent["prompts"] == compact_hash([q["ids"] for q in prompts]), "Legacy panel drift")
        for name, arm in zip(("Original", "H1", "H2", "min", "315", "mirror"), src["arms"]):
            for i, r in zip(src["ids"], arm["rows"], strict=True):
                if r:
                    choice = archived_letter(r["choice"])
                    yield record("legacy-" + label, f"{name}/E{i}", lane, name, f"E{i}", r["status"],
                                 stamp(r), None, choice, "record")


def sources():
    panels = read(HERE / "gpqa-archive-v1.json")["udSources"]
    for path in sorted((RUNS.parent / "groups-v1").glob("*.json")):
        group = read(path)
        if group["id"] not in ("ud-group-short", "ud-group-long"):
            continue
        name = group["digest"]
        check(re.fullmatch("[0-9a-f]{64}", name), "Unsafe group")
        if (RUNS / name / "live.json").is_file():
            check(group == read(RUNS / name / "plan.json"), "Group changed")
            panels.append(dict(plan=name, layers=group["execution"]["gpuLayers"]))
    return panels


def collect():
    tok, bank = questions()
    items = list(native(tok, bank, sources())) + list(compact(tok, bank)) + list(legacy(bank))
    check(len({(r["source"], r["trial"]) for r in items}) == len(items), "Duplicate trial")
    cases = {}
    for item in items:
        prompt = bank[item["question"]]["ids"]
        if item["case"]:
            packet = dict(**item["case"], options=options(tok, prompt))
            code = stamp([RULE, stamp(prompt), packet])
            cases[code] = packet
            item["case"] = code
    return items, bank, dict(sorted(cases.items()))


def ballots(cases, files):
    """Map identical final messages on the same prompt once, without the reference or arm."""
    votes = {}
    for path in files:
        packet = read(path)
        name = packet["reviewer"]
        check(packet["rule"] == RULE and re.fullmatch(r"[a-z0-9_-]{1,48}", name), "Unknown reviewer or rule")
        for code, vote in packet["votes"].items():
            check(code in cases and name not in votes.setdefault(code, {}), "Unknown case or duplicate vote")
            check(set(vote) == {"reason", "choice"}, "Unexpected vote fields")
            reason, choice = vote["reason"], vote["choice"]
            check(cases[code]["ended"] or reason == "unclear", "Truncated answer requires abstention")
            if reason in ("conflict", "unclear"):
                check(choice is None, "Conflicting answers require abstention")
            else:
                check(reason in ("aligned", "explicit", "repeated", "revised", "paraphrase")
                      and choice in tuple(LETTERS), "Invalid reviewed option")
                if reason != "paraphrase":
                    check(choice in re.findall(r"\b[A-D]\b", cases[code]["answer"]), "Choice absent")
            votes[code][name] = vote
    return votes


def interpret(item, votes):
    if item["strict"] == "unfinished":
        return None, "unfinished"
    if item["choice"]:
        return item["choice"], item["basis"]
    if item["case"] is None:
        return None, "unavailable"
    if not votes:
        return None, "pending"
    answers = {v["choice"] for v in votes.values()}
    if len(answers) > 1:
        return None, "disagreement"
    choice, = answers
    if not choice:
        return None, "conflict" if any(v["reason"] == "conflict" for v in votes.values()) else "unclear"
    return choice, "reviewed" if len(votes) == 1 else "consensus"


def evaluate(items, bank, votes):
    output = []
    for item in items:
        reviewers = votes.get(item["case"], {})
        choice, reason = interpret(item, reviewers)
        key = LETTERS[bank[item["question"]]["expected"]]
        result = ("correct" if choice == key else "wrong") if choice else reason
        if item["choice"]:
            check(item["strict"] == result, "Stored grade conflicts with the reference")
        output.append(dict(**item, answer=choice, interpretation=reason,
                           semantic=result, reviewers=len(reviewers), ballot=stamp(reviewers)))
    return output


def summary(rows):
    return dict(n=len(rows), strict=dict(Counter(r["strict"] for r in rows)),
                semantic=dict(Counter(r["semantic"] for r in rows)),
                interpretation=dict(Counter(r["interpretation"] for r in rows)))


def summarize(rows):
    sources_by_id = {s["plan"]: str(s["layers"]) for s in sources()}
    day = read(HERE / "ud-day-zero-v1.json")
    groups, arms = {}, {}
    for r in rows:
        run = r["source"]
        group = ("day-zero" if run in (day["short"], day["long"]) else
                 "ud-" + sources_by_id[run] if run in sources_by_id else run.split("-")[0])
        groups.setdefault(group, []).append(r)
        arms.setdefault(run, {}).setdefault(r["lane"], {}).setdefault(r["arm"], []).append(r)
    panels = {}
    for run, lanes in arms.items():
        panels[run] = {}
        for lane, variants in lanes.items():
            common = set.intersection(*({r["question"] for r in records} for records in variants.values()))
            ref = {r["question"]: r for r in variants.get("Original", [])}
            panel = {}
            for name, records in variants.items():
                shared = [r for r in records if r["question"] in common]
                panel[name] = summary(shared)
                if ref:
                    panel[name]["paired"] = dict(Counter(
                        ref[r["question"]]["semantic"] + ">" + r["semantic"] for r in shared))
            panels[run][lane] = panel
    return dict(all=summary(rows), groups={k: summary(v) for k, v in groups.items()}, panels=panels)


def overlays(rows):
    # Private display only. Excludes reference letters, traces, prompts and valid answers.
    groups = {}
    for r in rows:
        if not re.fullmatch("[a-f0-9]{64}", r["source"]):
            continue
        group = groups.setdefault(r["source"], [])
        if r["strict"] == "invalid":
            group.append([r[k] for k in ("trial", "stream", "question", "arm", "semantic", "answer", "reviewers")])
    for source, entries in groups.items():
        yield source, dict(rule=RULE, entries=entries, digest=stamp([RULE, source, entries]))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--packet-only", action="store_true", help="Export blinded cases, no comparison to keys")
    cli.add_argument("--postgres", type=Path, help="Local socket directory for a dedicated Qwentum database")
    args = cli.parse_args()
    check(__debug__, "Evidence checks require normal Python mode")
    os.umask(0o077)
    STORE.mkdir(exist_ok=True, mode=0o700)
    check(STORE.resolve() == STORE and STORE.stat().st_uid == os.getuid()
          and not STORE.stat().st_mode & 0o077, "Unsafe audit directory")
    items, bank, cases = collect()
    save(STORE / "blind.json", cases)
    reviews = STORE / "reviews"
    reviews.mkdir(exist_ok=True, mode=0o700)
    check(reviews.resolve() == reviews, "Unsafe reviews directory")
    votes = ballots(cases, sorted(reviews.glob("*.json")))
    pending = {key: value for key, value in cases.items() if key not in votes}
    save(STORE / "pending.json", pending)
    if args.packet_only:
        print(len(cases), "distinct cases,", len(pending), "pending")
        return
    rows = evaluate(items, bank, votes)
    receipt = dict(rule=RULE, records=stamp(rows), votes=stamp(votes), cases=len(cases), pending=len(pending))
    if args.postgres:
        from gpqa_semantic_store import persist
        persist(args.postgres, rows, votes, receipt)
    report = summarize(rows)
    save(STORE / "assessments.json", dict(receipt=receipt, rows=rows))
    save(STORE / "summary.json", dict(receipt=receipt, **report))
    for source, data in overlays(rows):
        save(STORE / f"{source}.json", data)
    print(json.dumps(dict(receipt=receipt, groups=report["groups"])))


if __name__ == "__main__":
    main()
