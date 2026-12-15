"""One-turn, tool-free health check on the public English bank. Original only."""

import random
from pathlib import Path
from time import monotonic

from bench_agent import record
from transfer import check, sha, stamp
from transfer_agent import CLOSE, EOS, OPEN, TEMPLATE


def bank(spec):
    source = Path(__file__).with_name("english.txt")
    check(sha(source.read_bytes()) == spec["sourceDigest"], "English task bank drift")
    # Reconstruct the frozen public shuffle without importing a legacy engine.
    # The task digest below covers prompt bytes, order and keys.
    letters = "ABCD"
    rows = []
    rng = random.Random(347)
    for line in source.read_text(encoding="utf-8").splitlines():
        category, question, *options = line.split("|")
        check(len(set(options)) == len(options) == 4, "Invalid choices")
        if len(rows) % 12 == 0:
            positions = list(range(4)) * 3
            rng.shuffle(positions)
        index = positions.pop()
        answer = options.pop(0)
        rng.shuffle(options)
        options.insert(index, answer)
        choices = "\n".join(f"{letter}) {choice}" for letter, choice in zip(letters, options, strict=True))
        prompt = question + "\n" + choices + "\nReply with the letter only."
        rows.append(dict(category=category, prompt=prompt, expected=letters[index]))
    selected = {}
    for category in ("Math", "Logic", "Python"):
        group = [row for row in rows if row["category"] == category]
        check(len(group) == 12, "English category drift")
        for i, row in enumerate(group[:4], start=1):
            selected[category[0] + str(i)] = row
    check(list(selected) == spec["ids"] and stamp(selected) == spec["tasks"], "Baseline order drift")
    return selected


def longest_repeat(ids):
    """Longest exact repeated span, with at least eight copies and periods of 1–16 tokens."""
    best = 0
    for period in range(1, min(16, len(ids) // 8) + 1):
        run = 0
        for pos in range(period, len(ids)):
            run = run + 1 if ids[pos] == ids[pos - period] else 0
            if run >= 7 * period:
                best = max(best, period + run)
    return best


def classify(tok, ids, expected):
    if ids[-1] not in EOS:
        return "limit", 0
    if ids.count(CLOSE) != 1 or OPEN in ids:
        return "invalid", 0
    text = tok.decode(ids[ids.index(CLOSE) + 1:-1], skip_special_tokens=False).strip()
    if text not in ("A", "B", "C", "D"):
        return "invalid", 0
    return "submitted", int(text == expected)


def run(session, question, plan, capture, publish):
    tok, generate = session
    gpqa = "ids" in question
    cap = question.get("cap", plan["turnCap"])
    if gpqa:
        ids = question["ids"]
    else:
        prompt = TEMPLATE.format("Reasoning effort is set to high.", question["prompt"])
        ids = tok.encode(prompt).ids
    check(len(ids) <= plan["context"] and ids[-1] == OPEN, "Invalid baseline prompt")

    def progress(output, seconds):
        entry, reasoning, _ = record(tok, output, plan["capture"], "generating")
        capture([entry])
        publish("generating", turns=1, inputs=len(ids), generated=len(output), reasoning=reasoning, active=seconds)

    progress([], 0)
    out, seconds, first = generate(ids, cap, progress)
    check(0 < len(out) <= cap, "Bad baseline length")
    check(out[-1] in EOS or len(out) == cap, "Missing stop")
    start = monotonic()
    if gpqa:
        from metal_gpqa import strict

        ended = out[-1] in EOS
        status = strict(tok, out[:-1] if ended else out, ended, question["expected"])
        end = {"correct": "submitted", "wrong": "submitted", "invalid": "invalid", "unfinished": "limit"}[status]
        score = int(status == "correct")
    else:
        end, score = classify(tok, out, question["expected"])
    action = "submit" if end == "submitted" else end
    entry, reasoning, _ = record(tok, out, plan["capture"], action)
    repeated = longest_repeat(out[:reasoning])
    entry.update(first=first, seconds=seconds, promptHash=stamp(ids), sequenceHash=stamp(out))
    if gpqa and plan["capture"]:
        entry["tokenIds"] = out  # Private replay only. Never projected to the dashboard or exports.
    capture([entry])
    return dict(
        **(dict(gpqaStatus=status, naturalEnd=ended) if gpqa else {}),
        end=end, reward=score, active=seconds, turns=1, inputs=len(ids), generated=len(out),
        reasoning=reasoning, repeatTokens=repeated, verifySeconds=monotonic() - start, toolSeconds=0,
        turnsHash=stamp([entry]),
    )
