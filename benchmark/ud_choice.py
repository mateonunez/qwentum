"""Read-only GPQA diagnostic. Never grade, rewrite an answer, fit weights or nominate a variant."""

import argparse
import json
import re
from collections import Counter

import metal_gpqa
import ud_series as series
from transfer import check, stamp
from transfer_agent import CLOSE, EOS
from transfer_night import read
from ud_transfer import verified_rows

# Only accept an isolated leading answer on its own line. Detect explicit later
# corrections conservatively. Citations of other options are not corrections.
LEAD = re.compile(r"[\s*($\\\[\]{}]*(?:boxed\{)?([A-D])[\s*.$)\]{}!]*")
CLAIM = re.compile(
    r"(?im)(?:^\s*(?:\*{1,2})?|(?:\b(?:final|correct)\s+(?:answer|choice)|\banswer|\bi choose)"
    r"\s*(?:is\b)?[\s:=-]+)[*($\\\[{}]*(?:boxed\{)?([a-d])(?=[*.$)\]{}! \t]*(?:$|\n))"
)


def leading(text):
    """Return one isolated leading letter and flag distinct explicit later declarations."""
    first, _, tail = text.strip().partition("\n")
    match = LEAD.fullmatch(first)
    if not match:
        return None, False
    return match[1], any(m[1].upper() != match[1] for m in CLAIM.finditer(tail))


def diagnose(ids, status, expected, tok):
    if status in ("correct", "wrong"):
        return status
    if status != "invalid" or ids[-1] not in EOS or ids.count(CLOSE) != 1:
        return "unknown"
    text = tok.decode(ids[ids.index(CLOSE)+1:-1], skip_special_tokens=True)
    choice, conflict = leading(text)
    if conflict:
        return "conflicting"
    if not choice:
        return "unknown"
    return "correct" if choice == metal_gpqa.LETTERS[expected] else "wrong"


def summary(obs, lanes, variants):
    result = []
    for lane in lanes:
        for arm in variants:
            outcomes = Counter()
            for q in lane["ids"]:
                if (arm, q) not in obs:
                    continue
                status, decision = obs[arm, q]
                outcomes["graded"] += 1
                outcomes["strictCorrect"] += status == "correct"
                if status == "invalid":
                    outcomes["invalid"] += 1
                    outcomes[decision] += 1
                if arm == "Original":
                    continue
                before, original = obs["Original", q]
                if status == "correct" and before != "correct":
                    outcomes[{"correct": "formatOnly", "wrong": "choiceChanged"}.get(
                        original, "unresolvedGain")] += 1
                if before == "correct" and status != "correct":
                    outcomes[{"correct": "formatLoss", "wrong": "choiceLoss"}.get(
                        decision, "unresolvedLoss")] += 1
            if outcomes:
                result.append(dict(suite=lane["suite"], arm=arm, graded=outcomes["graded"],
                                   strictCorrect=outcomes["strictCorrect"], invalid=outcomes["invalid"],
                                   invalidLead={k: outcomes[k] for k in ("correct", "wrong", "unknown", "conflicting")},
                                   changes=None if arm == "Original" else {
                                       k: outcomes[k] for k in ("formatOnly", "choiceChanged", "unresolvedGain",
                                                               "formatLoss", "choiceLoss", "unresolvedLoss")}))
    return result


def collect(paired):
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(series.metal.HOME / "tokenizer.json"))
    bank = metal_gpqa.bank(tok, series.PARENT)
    parent = series.parent_rows(bank, tok)
    obs, sources = {}, {}

    def add(arm, name, item):
        row, trace, seal, _ = item
        ids = trace["turns"][0]["tokenIds"]
        status = row["gpqaStatus"]
        obs[arm, name] = status, diagnose(ids, status, bank[name]["expected"], tok)
        sources[arm + "/" + name] = seal

    for name, item in parent.items():
        add("Original", name, item)
    if paired:
        rows = verified_rows()
        protocol = read(series.DIRECTORY / "protocol.json")["digest"]
        for job in series.jobs(series.PLAN):
            key = job["variant"], job["id"]
            if key[0] == "Original" or key not in rows:
                continue
            item = series.validated_trace(series.DIRECTORY / str(job["index"]), series.PLAN, job,
                                          protocol, bank[key[1]], tok)
            check(rows[key] == dict(item[0], loop=item[3]), "Trace changed")
            add(*key, item)
    return dict(schema="ud-choice-v1", source=stamp(sources), gradesChanged=False,
                rows=summary(obs, series.PLAN["lanes"], series.PLAN["variants"]))


def dashboard(report, development):
    """Export a separate, count-only local snapshot. Never write into a worker folder."""
    from bench_runner import bind, save
    from ud_selectors import replay
    from ud_rows import CACHE
    selected = replay(development)
    check(report["gradesChanged"] is False and not selected["graded"], "Invalid diagnostic")
    info = dict(schema="ud-diagnostics-v1", parent=series.PIN, development=development,
                choices=report, selectors={k: selected[k] for k in (
                    "positions", "eligible", "triggers", "rows", "selected", "source", "code")})
    digest = stamp(info)
    packet = dict(summary=info, digest=digest)
    out = CACHE / "diagnostics"
    check(out.resolve() == out, "Unexpected report directory")
    out.mkdir(mode=0o700, exist_ok=True)
    bind(out / (digest + ".json"), packet)
    save(out / "latest.json", packet)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--paired", action="store_true")
    cli.add_argument("--dashboard", metavar="DEVELOPMENT_DIGEST")
    args = cli.parse_args()
    packet = collect(args.paired)
    if args.dashboard:
        dashboard(packet, args.dashboard)
    print(json.dumps(packet, indent=2))
