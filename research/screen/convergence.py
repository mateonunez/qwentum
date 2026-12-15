"""Count-only development replay and read-only H2 comparator. No model or grade execution."""

import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

import numpy as np

from . import convergence_contract as contract
from .convergence_contract import HERE, PLAN, STATUSES, require, sha, stamp
from .ud_draw_audit import AUDIT

ROOT = HERE.parents[1]
CLOSE = 248069
EOS = (248046, 248044)
STRIDE, OUTPUT = 1680, 11006560 + 16500715008


def q6(row):
    """The UD output uses eight Q6_K blocks. Decode signed six-bit values without a model session."""
    blocks = np.frombuffer(row, dtype="u1").reshape(8, 210)
    lo = blocks[:, :128].reshape(8, 2, 64)
    low = np.concatenate([lo & 15, lo >> 4], axis=2)
    hi = blocks[:, 128:192].reshape(8, 2, 32)
    high = np.concatenate([(hi >> shift) & 3 for shift in range(0, 8, 2)], axis=2)
    codes = (low + (high << 4)).astype(float).reshape(8, 16, 16) - 32
    scale = blocks[:, 192:208].view("i1") * blocks[:, 208:].copy().view("<f2").astype(float)
    values = (codes * scale[:, :, None]).ravel()
    require(np.isfinite(values).all(), "Nonfinite weights")
    return values


def native_rows(home, profile, tok):
    letters = [tok.encode(c).ids for c in "ABCD"]
    require(letters == [[32], [33], [34], [35]], "Changed letter IDs")
    shard = profile["shards"][0]
    source = home / shard["file"]
    require(source.stat().st_size == shard["bytes"] and not source.is_symlink(), "Shard identity")
    with source.open("rb") as f:

        def read(i):
            f.seek(OUTPUT + STRIDE * i)
            row = f.read(STRIDE)
            require(len(row) == STRIDE, "Truncated row")
            return row

        close = read(CLOSE)
        require(sha(close) == profile["arms"]["Original"], "Output head changed")
        rows = [read(i[0]) for i in letters]
    digest = sha(b"".join(rows))
    require(digest == "5af9b95a7e481dfd954bb983de19e05f991c9266524151cd26f1c26e699576d1", "Letter row drift")
    return np.stack([q6(r) for r in rows]), q6(close), digest


def development(folder, rows, close, registry):
    spec = json.loads((folder / "plan.json").read_bytes())
    raw = (folder / "audit.json").read_bytes()
    require(stamp(spec) == PLAN["capture"] and sha(raw) == AUDIT, "Wrong development protocol")
    require(registry == spec["registry"], "Profile drift")
    labels = json.loads(raw)["labels"]
    with (folder / "observations.npz").open("rb") as f:
        require(hashlib.file_digest(f, "sha256").hexdigest() == PLAN["observations"], "Capture drift")
        f.seek(0)
        with np.load(f, allow_pickle=False) as data:
            h, seq, sample, heads = (data[k] for k in ("h", "seq", "sample", "heads"))
    require(h.shape == (6, 513, 2048) and seq.shape == sample.shape == h.shape[:2], "Capture dimensions")
    fixed = PLAN["r2"]["fixed"]
    available, fixed_ok = contract.support(seq, sample, fixed)
    require(fixed_ok.sum() == PLAN["r2"]["support"], "Fixed prefix support drift")
    error = float(np.max(np.abs(h[available] @ close - heads[available, 0])))
    require(error < 1e-4, "CLOSE row fails recorded head check")
    outcomes = {(r["question"], r["t"]): r["status"] for r in labels}
    targets = [[outcomes[q, t] for t in fixed] for q in range(len(h))]
    early, late, masked = contract.masked_features(h, available, fixed, targets)
    status = Counter(x for group in masked for x in group if x is not None)
    supported = {
        (q, t) for q in range(len(h)) for t, v in zip(fixed, masked[q], strict=True) if v is not None
    }
    calibration = dict(
        supported=len(supported),
        missing=int(fixed_ok.size - fixed_ok.sum()),
        validStates=int(available.sum()),
        excludedStates=int((~available).sum()),
        featureDigest=sha(np.stack([early, late]).astype("<f8").tobytes()),
        fixedStatus={k: status[k] for k in STATUSES},
        stable=sum(all(x == "correct" for x in group) for group in masked),
        **contract.calibration_comparison([], supported),
    )
    plane, random = (contract.output_plane(rows, mode) for mode in [False, True])
    checkpoints = PLAN["pilot"]["checkpoints"]
    rules = ("freeze", "quiet", "random")
    streams, records, first = [], [], {key: [] for key in rules}
    for q, states in enumerate(h):
        reads = {}
        for t in checkpoints:
            if not available[q, t]:
                break
            prefix = states[: t + 1]
            point = contract.signal(prefix, plane)
            point["random"] = contract.signal(prefix, random)["freeze"]
            reads[t] = point
            records.append((t, point))
        streams.append(reads)
        for rule, decisions in first.items():
            decisions.append(contract.first_hit(reads, rule))
    # No post-CLOSE answers or logits enter the decision. These prefix counts have no outcome labels.
    screen = [
        dict(
            t=t,
            observed=sum(k == t for k, _ in records),
            **{rule: sum(int(p[rule]) for k, p in records if k == t) for rule in rules},
            first=first["freeze"].count(t),
        )
        for t in checkpoints
    ]
    for name in ("time", "margin", "confidence"):
        first[name] = contract.matched_schedule(streams, [r["first"] for r in screen], name)

    def summary(schedule):
        if schedule is None:
            return None
        return {
            "exits": len(h) - schedule.count(None),
            "differences": sum(a != b for a, b in zip(first["freeze"], schedule, strict=True)),
        }

    return {
        "calibration": calibration,
        "rank": plane[1].shape[1],
        "maxCloseError": round(error, 6),
        "shadow": screen,
        "policies": {key: summary(v) for key, v in first.items()},
        "fullAnswers": None,
        "semanticAgreement": None,
        "earlyCorrect": None,
        "measuredTime": None,
    }


def read_pair_arm(base, index, suite, name, cap, variant, protocol, plan, tok):
    """Verify recorded identity. No outcome is re-graded and no message is returned."""
    path = base / str(index)
    data = json.loads((path / "result.json").read_bytes())
    trace = json.loads((path / "reasoning.json").read_bytes())
    seal = data.pop("seal")
    require(stamp(data) == seal and data["protocol"] == protocol == trace["protocol"], "Receipt mismatch")
    job = {"index": index, "suite": suite, "id": name, "cap": cap, "variant": variant}
    require(
        data["job"] == job
        and trace["index"] == index
        and trace["tag"] == data["tag"]
        and trace["digest"] == plan
        and data["turnsHash"] == stamp(trace["turns"]),
        "Trace mismatch",
    )
    (turn,) = trace["turns"]
    ids = turn["tokenIds"]
    status = data["gpqaStatus"]
    require(
        stamp(ids) == turn["sequenceHash"]
        and len(ids) == data["generated"] <= cap
        and turn["reasoning"] == data["reasoning"]
        and status in STATUSES,
        "Sequence mismatch",
    )
    choice = None
    if status in ("correct", "wrong"):
        require(ids[-1] in EOS and ids.count(CLOSE) == 1, "Unclear strict outcome")
        text = tok.decode(ids[ids.index(CLOSE) + 1 : -1], skip_special_tokens=True)
        choices = re.findall("[A-D]", text)
        require(len(choices) == 1, "Unclear decision")
        choice = choices[0]
    return {**data, "ids": ids, "prompt": turn["promptHash"], "choice": choice, "seal": seal}


def comparator(pairs):
    """Strict single-letter decisions on identical option order only. H2 is a separate generation."""
    if not pairs:
        return None
    correct, wrong = "correct", "wrong"
    counts, examples = Counter(), []
    for name, a, b in pairs:
        require(a["prompt"] == b["prompt"] and a["prompt"], "Unpaired prompt")
        x, y = a["gpqaStatus"], b["gpqaStatus"]
        counts["originalCorrect"] += x == correct
        counts["originalWrong"] += x == wrong
        counts["sameCorrect"] += x == y == correct and a["choice"] == b["choice"]
        counts["sameWrong"] += x == y == wrong and a["choice"] == b["choice"]
        counts["wrongAgain"] += x == y == wrong
        counts["loss"] += x == correct and y != correct
        counts["gain"] += x != correct and y == correct
        counts["unknownOnCorrect"] += x == correct and b["choice"] is None
        counts["wrongToCorrect"] += x == wrong and y == correct
        counts["unfinishedToCorrect"] += x == "unfinished" and y == correct
        counts["invalidToCorrect"] += x == "invalid" and y == correct
        end = b["reasoning"]
        earlier = end < a["reasoning"] and b["ids"][end : end + 1] == [CLOSE]
        shared = earlier and a["ids"][:end] == b["ids"][:end]
        counts["earlier"] += earlier
        counts["common"] += shared
        counts["commonNonempty"] += shared and end > 0
        if name in ("E47", "E70", "E81", "E49"):
            examples.append(
                {
                    "id": name,
                    "original": x,
                    "h2": y,
                    "common": shared,
                    "savedReasoning": a["reasoning"] - end,
                    "savedEmitted": a["generated"] - b["generated"],
                }
            )

    def arm(i):
        groups = [p[i] for p in pairs]
        return dict(
            **{s: sum(r["gpqaStatus"] == s for r in groups) for s in STATUSES},
            reasoning=sum(r["reasoning"] for r in groups),
            emitted=sum(r["generated"] for r in groups),
            activeSeconds=round(sum(r["active"] for r in groups), 3),
        )

    return dict(n=len(pairs), original=arm(1), h2=arm(2), **counts, examples=examples)


def h2(cache, tok, registry):
    spec = json.loads((ROOT / "benchmark/bench-ud-series-v1.json").read_bytes())
    digest = spec.pop("digest")
    require(digest == stamp(spec) == PLAN["source"], "Series changed")
    require(spec["registry"] == registry, "Profile mismatch")
    base = cache / "ud-study-v1/runs" / PLAN["source"]
    parent = cache / "bench-v2" / spec["source"]
    sealed, panels = [], []
    arms = spec["variants"]
    idx = original = 0
    for i, lane in enumerate(spec["lanes"]):
        suite, cap = lane["suite"], lane["caps"][0]
        pairs = []
        for j, name in enumerate(lane["ids"]):
            first = (i + j) % len(arms)
            index = idx + (arms.index("H2") - first) % len(arms)
            a = read_pair_arm(
                parent, original, suite, name, cap, "Original", PLAN["parentProtocol"], spec["source"], tok
            )
            b = read_pair_arm(base, index, suite, name, cap, "H2", PLAN["protocol"], PLAN["source"], tok)
            sealed.append((a["seal"], b["seal"]))
            pairs.append((name, a, b))
            original += 1
            idx += len(arms)
        panels.append({"suite": suite, "planned": len(lane["ids"]), "paired": comparator(pairs)})
    return {"receiptDigest": stamp(sealed), "panels": panels}


def build(cache, home):
    from tokenizers import Tokenizer

    profile = json.loads((ROOT / "benchmark/bench-ud-v1.json").read_bytes())
    tokenizer = (home / "tokenizer.json").read_bytes()
    require(sha(tokenizer) == profile["tokenizer"], "Tokenizer changed")
    tok = Tokenizer.from_str(tokenizer.decode())
    rows, close, digest = native_rows(home, profile, tok)
    registry = stamp(profile)
    dev = development(cache / "ud-study-v1/development" / PLAN["capture"], rows, close, registry)
    return {
        "family": PLAN["family"],
        "revision": PLAN["revision"],
        "split": PLAN["split"],
        "plan": sha(contract.PLAN_BYTES),
        "observations": PLAN["observations"],
        "optionRows": digest,
        "sources": {p.name: sha(p.read_bytes()) for p in [Path(__file__), Path(contract.__file__)]},
        "development": dev,
        "comparator": h2(cache, tok, registry),
        "newGenerations": 0,
        "supported": False,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--home", type=Path, default=Path.home() / ".local/share/qwentum/ud-iq3-xxs-v1")
    args = parser.parse_args()
    try:
        print(json.dumps(build(args.cache, args.home), indent=2, sort_keys=True, allow_nan=False))
    except (OSError, KeyError, ValueError):
        parser.exit(1, "Incompatible or missing pinned inputs. No result.\n")
