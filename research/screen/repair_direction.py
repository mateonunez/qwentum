"""Read the P118 development pilot, never the active GPQA panel. Print aggregates only."""

import itertools
import json
from collections import Counter, defaultdict
from dataclasses import dataclass

import numpy as np

from .convergence_contract import HERE, PLAN, STATUSES, require, sha, stamp
from .native_receipts import CAP, CLOSE, EOS, Reader

STUDY = "8cfa771e54e1ae2a7b5d9c8d2e754cc92c3a2b0e52fcea56bc2f9d210145620b"
PACKETS = "43996d1f16bf7e73e60d087abdec7bf56618ef527bbc7c8621ee8f3131e80aa4"
CLOCKS = (32, 64, 128, 256)
EPS = 1e-12


@dataclass(frozen=True)
class Transition:
    group: int
    seed: int
    clock: int
    current: int | None
    future: int | None
    before: str
    after: str

    def __post_init__(self):
        for status, option in ((self.before, self.current), (self.after, self.future)):
            require(status in STATUSES, "Unknown grade")
            if status in ("correct", "wrong"):
                require(type(option) is int and 0 <= option < 4, "Missing explicit option")
            else:
                require(option is None, "Unresolved grade cannot supply an option")
        if self.changed is not None:
            if self.changed:
                require(self.before != "correct" or self.after != "correct", "Contradictory key")
            else:
                require(self.before == self.after, "Same option with different grades")

    @property
    def changed(self):
        if self.current is None or self.future is None:
            return None
        return self.current != self.future

    @property
    def outcome(self):
        if self.changed is None:
            return "unresolved"
        if not self.changed:
            return "stable"
        if self.before == "correct":
            return "loss"
        return "repair" if self.after == "correct" else "changedWrong"


def softmax(z):
    z = np.asarray(z, dtype=np.float64)
    require(z.shape == (4,) and np.isfinite(z).all(), "Expected four finite logits")
    v = np.exp(z - z.max())
    return v / v.sum()


def movement(window):
    """Only logits for states t−31 through t. No forced answer or draw enters this read."""
    z = np.asarray(window, dtype=np.float64)
    require(z.shape == (32, 4) and np.isfinite(z).all(), "Missing causal window")
    late_logits = z[-8:].mean(axis=0)
    early_logits = z[-24:-16].mean(axis=0)
    recent = softmax(late_logits)
    shift = late_logits - early_logits
    return recent - softmax(early_logits), recent, shift - shift.mean()


def decompose(delta, prior):
    """Remove the component along the prompt's deviation from uniform in option space."""
    axis = prior - 0.25
    scale = np.sum(axis * axis, axis=-1)
    alignment = np.sum(delta * axis, axis=-1)
    coefficient = np.divide(alignment, scale, out=np.zeros_like(alignment), where=scale > EPS**2)
    return alignment, delta - coefficient[..., None] * axis


def paired(rows, *, same_option=True):
    """A change against persistence and a repair against a changed error are distinct tests."""
    cells = defaultdict(list)
    for i, row in enumerate(rows):
        if row.changed is not None:
            cells[row.group, row.clock, row.current if same_option else None].append(i)
    change, repair = [], []
    for indices in cells.values():
        for i, j in itertools.permutations(indices, 2):
            a, b = rows[i], rows[j]
            require(a.seed != b.seed, "Repeated observation")
            if same_option:
                require(a.before == b.before, "Inconsistent initial grade")
            if a.changed and not b.changed:
                change.append((i, j))
            if same_option and a.outcome == "repair" and b.outcome == "changedWrong":
                repair.append((i, j))
    return change, repair


def concordance(pairs, rows, scores):
    """Give ties half credit and weight each question equally in the macro estimate."""
    by_group = defaultdict(list)
    for i, j in pairs:
        diff = float(scores[i] - scores[j])
        require(np.isfinite(diff), "Missing score")
        by_group[rows[i].group].append(0.5 if abs(diff) <= EPS else float(diff > 0))
    values = [sum(v) / len(v) for v in by_group.values()]
    return {
        "pairs": len(pairs),
        "questions": len(values),
        "events": len({i for i, _ in pairs}),
        "credit": sum(map(sum, by_group.values())) if pairs else None,
        "macro": sum(values) / len(values) if values else None,
    }


def winners(vectors):
    """A tie is an abstention and remains in the denominator."""
    leaders = np.abs(vectors - vectors.max(axis=1, keepdims=True)) <= EPS
    return [int(x.argmax()) if x.sum() == 1 else None for x in leaders]


def destination(rows, guesses):
    counts = {}
    for kind in ("repair", "loss", "changedWrong", "stable"):
        ids = [i for i, r in enumerate(rows) if r.outcome == kind]
        counts[kind] = {
            "n": len(ids),
            "hits": sum(guesses[i] == rows[i].future for i in ids) if ids else None,
            "abstained": sum(guesses[i] is None for i in ids),
        }
    return counts


def audit(rows, delta, priors, pairs):
    """Stress tests share exposed data. Counts are descriptive, never permutation p-values."""
    if not pairs:
        return None
    groups = np.array([r.group for r in rows])
    seeds = sorted({r.seed for r in rows})
    lookup = {(r.group, r.seed, r.clock): i for i, r in enumerate(rows)}

    def rank(refs, moves=delta):
        alignment, _ = decompose(moves, refs[groups])
        return concordance(pairs, rows, alignment)["credit"]

    n = len(priors)
    other = (priors.sum(axis=0) - priors) / (n - 1)
    prompt, deranged = [], []
    for perm in itertools.permutations(range(n)):
        credit = rank(priors[list(perm)])
        prompt.append(credit)
        if all(q != p for q, p in enumerate(perm)):
            deranged.append(credit)
    label = [rank(priors[:, perm]) for perm in itertools.permutations(range(4))]
    seed = []
    for perm in itertools.permutations(seeds):
        relabel = dict(zip(seeds, perm, strict=True))
        indices = [lookup[r.group, relabel[r.seed], r.clock] for r in rows]
        seed.append(rank(priors, delta[indices]))
    return {
        "own": rank(priors),
        "otherMean": rank(other),
        "promptCredit": dict(Counter(prompt)),
        "derangedCredit": dict(Counter(deranged)),
        "labelCredit": dict(Counter(label)),
        "seedCredit": seed,
    }


def order(a, b):
    return int(a - b > EPS) - int(b - a > EPS)


def leader_control(rows, delta, prior, pairs):
    """Test whether any redistribution of non-leading mass could flip an ordering."""
    count = 0
    for i, j in pairs:
        p = prior[rows[i].group]
        m = int(p.argmax())
        diff = delta[i] - delta[j]
        worst = p[m] * abs(diff[m]) + (1 - p[m]) * np.min(np.delete(diff, m) * np.sign(diff[m]))
        count += int(worst > EPS)
    return count


def solo(rows, scores):
    """Does a positive score by itself identify a change? No fitted cutoff."""
    require(len(scores) == len(rows) and np.isfinite(scores).all(), "Incomplete scores")
    counts = {"rise": Counter(), "other": Counter()}
    for row, score in zip(rows, scores, strict=True):
        counts["rise" if score > EPS else "other"][row.outcome] += 1
    kinds = ("repair", "loss", "changedWrong", "stable", "unresolved")
    return {k: {kind: v[kind] for kind in kinds} for k, v in counts.items()}


def coverage(rows, pairs):
    """Keep denominators for each filter, including pairs in which neither path changes."""
    readable = [(rows[i], rows[j]) for i, j in pairs if None not in (rows[i].changed, rows[j].changed)]
    wrong = [(a, b) for a, b in readable if a.before == b.before == "wrong"]
    same = [(a, b) for a, b in wrong if a.current == b.current]
    return {
        "total": len(pairs),
        "readable": len(readable),
        "bothWrong": len(wrong),
        "bothWrongAndSwitch": sum(a.changed and b.changed for a, b in wrong),
        "sameWrong": len(same),
        "sameWrongAnySwitch": sum(a.changed or b.changed for a, b in same),
        "sameWrongBothSwitch": sum(a.changed and b.changed for a, b in same),
    }


def follow_up(rows, delta, priors, metrics, matched, keys):
    """Post hoc controls. Keep the two sampling questions and the original pair set separate."""
    broader, _ = paired(rows, same_option=False)
    all_pairs = [
        (i, j)
        for i, j in itertools.combinations(range(len(rows)), 2)
        if rows[i].group == rows[j].group and rows[i].clock == rows[j].clock
    ]
    full, leader = metrics["alignment"], metrics["leader"]

    def agreement(pairs):
        counts = Counter((order(full[i], full[j]), order(leader[i], leader[j])) for i, j in pairs)
        return {
            "total": len(pairs),
            "strictSame": counts[1, 1] + counts[-1, -1],
            "sharedTies": counts[0, 0],
            "disagreements": sum(n for (a, b), n in counts.items() if a != b),
        }

    def drop_one(pairs):
        groups = {rows[i].group for i, _ in pairs}
        if len(groups) < 2:
            return None
        advantage = []
        for g in groups:
            keep = [(i, j) for i, j in pairs if rows[i].group != g]
            macro = [concordance(keep, rows, s)["macro"] for s in (full, leader)]
            advantage.append(macro[0] - macro[1])
        return [min(advantage), max(advantage)]

    def fixed(pairs):
        return sorted(concordance(pairs, rows, col)["credit"] for col in delta.T) if pairs else None

    groups = sorted({rows[i].group for i, _ in matched})
    leaders = priors.argmax(axis=1)
    return {
        "coverage": coverage(rows, all_pairs),
        "allSeedPairs": agreement(all_pairs),
        "matched": agreement(matched),
        "broader": agreement(broader),
        "fixedLetterCredits": fixed(matched),
        "fixedLetterBroaderCredits": fixed(broader),
        "matchedLeaderQuestions": len(groups),
        "matchedDistinctLeaders": len({leaders[q] for q in groups}),
        "matchedLeadersCorrect": sum(int(leaders[q] == keys[q]) for q in groups) if groups else None,
        "robustMatched": leader_control(rows, delta, priors, matched),
        "robustBroader": leader_control(rows, delta, priors, broader),
        "solo": {key: solo(rows, metrics[key]) for key in ("alignment", "leader")},
        "dropQuestionMatched": drop_one(matched),
        "dropQuestionBroader": drop_one(broader),
        "broaderChange": {k: concordance(broader, rows, s) for k, s in metrics.items()},
    }


def natural_check(rows, guesses, natural, keys):
    """One clock per trajectory. Unreadable natural answers have no implied option."""
    selected = [(i, natural[r.group, r.seed]) for i, r in enumerate(rows) if r.clock == 128]
    explicit = [(i, answer) for i, answer in selected if answer["option"] is not None]
    return {
        "paths": len(selected),
        "explicit": len(explicit),
        "statuses": {k: sum(a["status"] == k for _, a in selected) for k in STATUSES},
        "hits": {
            k: {
                "key": sum(v[i] == keys[rows[i].group] for i, _ in selected),
                "natural": sum(v[i] == a["option"] for i, a in explicit) if explicit else None,
            }
            for k, v in guesses.items()
        },
    }


def report(rows, delta, recent, shifts, priors, natural, keys):
    expected = set(itertools.product(range(len(priors)), CLOCKS[:-1], PLAN["pilot"]["seeds"]))
    observed = {(r.group, r.clock, r.seed) for r in rows}
    require(expected == observed and len(observed) == len(rows), "Incomplete or repeated path")
    require(priors.shape == (6, 4) and len(keys) == 6, "Expected six development groups")
    require(
        delta.shape == recent.shape == shifts.shape == (len(rows), 4)
        and np.isfinite(delta).all()
        and np.isfinite(recent).all()
        and np.isfinite(priors).all()
        and np.isfinite(shifts).all(),
        "Missing scores",
    )
    group = np.array([r.group for r in rows])
    a, r = decompose(delta, priors[group])
    norm = np.linalg.norm(r, axis=1)
    early = {(row.group, row.seed): i for i, row in enumerate(rows) if row.clock == CLOCKS[0]}
    first = [early[row.group, row.seed] for row in rows]
    leaders = winners(priors)
    require(None not in leaders, "Ambiguous prompt leader")
    coord = np.arange(len(rows)), np.asarray(leaders)[group]
    metrics = {
        "residual": norm,
        "movement": np.linalg.norm(delta, axis=1),
        "alignment": a,
        "residual32": norm[first],
        "alignment32": a[first],
        "leader": delta[coord],
        "leaderLevel": recent[coord],
        "linearLeader": shifts[coord],
    }
    change, repair = paired(rows)

    def scores(pairs):
        return {key: concordance(pairs, rows, v) for key, v in metrics.items()}

    sources = {"residual": r, "movement": delta, "recent": recent, "prompt": priors[group]}
    guesses = {k: winners(v) for k, v in sources.items()}
    return {
        "transitions": {
            s: {k: sum(x.before == s and x.after == k for x in rows) for k in STATUSES} for s in STATUSES
        },
        "unresolved": sum(x.changed is None for x in rows),
        "repairAgainstChange": scores(repair),
        "changeAgainstStable": scores(change),
        "changeComposition": dict(Counter(rows[i].outcome for i, _ in change)),
        "distinctChanges": dict(Counter(rows[i].outcome for i in {i for i, _ in change})),
        "changeAudit": audit(rows, delta, priors, change),
        "destinations": {k: destination(rows, v) for k, v in guesses.items()},
        "postHoc": follow_up(rows, delta, priors, metrics, change, keys),
        "naturalAt128": natural_check(rows, guesses, natural, keys),
    }


def windows(packet):
    """Extract pre-draw operands from the same binary layout as the frozen pilot reader."""
    reader, seen, closed = Reader(packet), {}, False
    tokens = []
    for t in range(CAP):
        x = reader.token()
        if not closed and t in CLOCKS:
            reader.take(32)  # KV digest
            seen[t] = np.frombuffer(reader.take(32 * 2048 * 4), "<f4").reshape(32, 2048)
            reader.branch(CAP - t - 1, False)
        if t < CLOCKS[-1]:
            tokens.append(x)
        closed |= x == CLOSE
        if x in EOS:
            break
    reader.finish()
    require(tuple(seen) == CLOCKS, "Incomplete pilot coverage")
    return seen, tuple(tokens)


def load_pilot():
    """Private development receipts only. All paths are fixed and there is no inference fallback."""
    import ud_research as study

    from .convergence import native_rows

    def read(path):
        return json.loads(path.read_bytes())

    published = read(HERE / "native-study-v1.json")
    folder = study.STUDY / STUDY
    check = read(folder / "complete.json")
    require(
        check == {"study": STUDY, "outputs": published["outputs"]}
        and published["study"] == STUDY
        and stamp(read(folder / "plan.json")) == STUDY,
        "Development study drift",
    )
    receipts = [read(folder / f"pilot-{i}.json") for i in range(18)]
    require(
        stamp(receipts) == PACKETS
        and tuple(PLAN["pilot"]["checkpoints"]) == CLOCKS
        and PLAN["pilot"]["seeds"] == [74112, 74113, 74114],
        "Pilot drift",
    )
    dense = study.CACHE / "development" / PLAN["capture"] / "observations.npz"
    require(sha(dense.read_bytes()) == PLAN["observations"], "Missing prompt reference")
    with np.load(dense, allow_pickle=False) as data:
        dense_states = data["h"]
        require(np.array_equal(data["sample"][:, :256], data["seq"][:, :256]), "Substituted pilot prefix")
        initial = dense_states[:, 0].astype(float)
    require(
        sha((study.metal.HOME / "tokenizer.json").read_bytes()) == study.PROFILE["tokenizer"],
        "Tokenizer drift",
    )
    tok = study.Tokenizer.from_file(str(study.metal.HOME / "tokenizer.json"))
    prompts, keys, _, planes = study.capture_data(tok)
    weights, _, _ = native_rows(study.metal.HOME, study.PROFILE, tok)
    jobs = [(q, seed) for seed in PLAN["pilot"]["seeds"] for q in range(len(prompts))]
    records, inputs = [], []
    for i, ((q, seed), receipt) in enumerate(zip(jobs, receipts, strict=True)):
        packet = (folder / f"pilot-{i}.bin").read_bytes()
        require(
            receipt
            == {"groupIndex": i, "mode": 1, "prompt": stamp(prompts[q]), "seed": seed, "data": sha(packet)},
            "Unbound pilot packet",
        )
        readings, tokens = windows(packet)
        inputs.append(readings)
        if seed == 74112:
            for t, window in inputs[-1].items():
                require(np.array_equal(window, dense_states[q, t - 31 : t + 1]), "Unmatched native window")
        row = study.receipts.pilot(
            packet,
            q,
            seed,
            stamp(prompts[q]),
            keys[q],
            planes,
            lambda ids, key=keys[q]: study.score(tok, ids, key),
            lambda ids: study.semantic(tok, ids),
            study.loop_check,
        )
        records.append({**row, "prefix": tokens})
    result = {
        "study": STUDY,
        "stage": "pilot",
        "development": True,
        "report": study.receipts.pilot_report(records),
    }
    require(stamp(result) == check["outputs"]["pilot"], "Pilot aggregate mismatch")
    return records, inputs, weights, initial, keys


def replay():
    records, inputs, weights, initial, keys = load_pilot()
    priors = np.stack([softmax(weights @ h) for h in initial])
    rows, moves, ends, shifts = [], [], [], []
    for row, windows_by_clock in zip(records, inputs, strict=True):
        for t in CLOCKS[:-1]:
            d, recent, shift = movement(windows_by_clock[t].astype(float) @ weights.T)
            shifts.append(shift)
            moves.append(d)
            ends.append(recent)
            a, b = (row["branches"][s] for s in (t, t * 2))
            rows.append(
                Transition(row["group"], row["seed"], t, a["option"], b["option"], a["status"], b["status"])
            )
    natural = {(r["group"], r["seed"]): r["original"] for r in records}
    return dict(
        revision="repair-direction.v1",
        study=STUDY,
        packets=PACKETS,
        development=True,
        **report(rows, np.array(moves), np.array(ends), np.array(shifts), priors, natural, keys),
    )


if __name__ == "__main__":
    print(json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False))
