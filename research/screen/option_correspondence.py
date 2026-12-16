"""Option correspondence on the bound P118 pilot, no new prompts or replies."""

import json
import re
from collections import Counter
from itertools import combinations, pairwise, permutations

import numpy as np

from .convergence import OUTPUT, STRIDE, q6
from .convergence_contract import require, sha
from .prefix_charts import performance
from .prefix_motion import pairing, top
from .repair_direction import CLOCKS, EPS, PACKETS, STUDY, load_pilot, softmax


def bodies(tok, prompt):
    text = tok.decode(prompt, skip_special_tokens=False)
    enc = tok.encode(text)
    require(enc.ids == list(prompt), "Prompt retokenization")
    sep = list(re.finditer(r"\n([A-D])\) |\nReply with the letter only\.", text))
    require([s.group(1) for s in sep] == list("ABCD") + [None], "Ambiguous option boundaries")
    result = []
    for a, b in pairwise(sep):
        left, right = a.end() - 1, b.start()
        ids = [i for i, (l, r) in enumerate(enc.offsets) if left <= l and r <= right]
        require(ids and enc.offsets[ids[0]][0] == left, "Partial opening token")
        # A final punctuation token fused with a newline is a separator. Never drop a word.
        tail = text[enc.offsets[ids[-1]][1] : right]
        require(not tail or (len(tail) == 1 and not tail.isalnum()), "Partial final word")
        result.append(tuple(prompt[i] for i in ids))
    return result


def words(prefix, options):
    """Count clipped multiset overlaps and locate the last exclusive option token."""
    hits = np.zeros((4, 3), dtype=int)
    lookup = Counter(v for o in options for v in set(o))
    for j, o in enumerate(options):
        hits[j, 0] = sum((Counter(o) & Counter(prefix)).values())
        hits[j, 1] = sum((Counter(pairwise(o)) & Counter(pairwise(prefix))).values())
        hits[j, 2] = max((i for i, v in enumerate(prefix, 1) if lookup[v] == 1 and v in o), default=0)
    return dict(zip(("unigram", "bigram", "last"), hits.T, strict=True))


def alignment(x, y):
    a = x - x.mean()
    b = y - y.mean()
    d = np.linalg.norm(a) * np.linalg.norm(b)
    require(d > EPS, "Missing angle")
    return (a @ b) / d


def answer_tables(score):
    return {k: x[:, None] - x[None, :] for k, x in score.items()}


def projections(tok, study, w):
    import ud_development

    prompts, _ = ud_development.development(tok)
    pool = [bodies(tok, prompt) for prompt in prompts]
    labels = [
        [tok.encode(fmt.format(k)).ids for k in "ABCD"] for fmt in ("{}", " {}", "({}", "[{}", ".{}", '"{}')
    ]
    require(all(len(x) == 1 for matrix in labels for x in matrix), "Unexpected label lengths")
    ids = sorted({v for opts in pool for o in opts for v in o} | {x[0] for row in labels for x in row})
    shard = study.PROFILE["shards"][0]
    source = study.metal.HOME / shard["file"]
    require(source.stat().st_size == shard["bytes"] and not source.is_symlink(), "Shard identity")
    with source.open("rb") as f:

        def read(i):
            require(0 <= i < 248320, "Bad output index")
            f.seek(OUTPUT + STRIDE * i)
            data = f.read(STRIDE)
            require(len(data) == STRIDE, "Incomplete row")
            return data

        raw = {i: read(i) for i in ids}
    digest = sha(b"".join(i.to_bytes(4, "little") + row for i, row in raw.items()))
    require(
        digest == "f7c6b37e9372f2a92fc7ff4cdf2e1752cb5d91b6db3838df8d4dfd7f1b634670", "Development row drift"
    )
    vectors = {i: q6(x) for i, x in raw.items()}
    forms = np.array([[vectors[x[0]] for x in row] for row in labels])
    require(np.array_equal(forms[0], w), "Letter projection drift")
    contents = [[np.mean([vectors[v] for v in o], axis=0) for o in opts] for opts in pool]
    return pool, np.array(contents), forms, digest, vectors


def tetrahedral(prototypes, states):
    """Use three pair contrasts. This re-expresses the gap and adds no predictive information."""
    basis = np.array([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]) / 2
    directions = basis.T @ prototypes
    z = states @ directions.T
    small, middle, _ = np.sort(abs(z), axis=1).T
    gap = middle + np.sign(z).prod(axis=1) * small
    return int(np.linalg.matrix_rank(directions)), z @ basis.T, gap


def audit_geometry():
    """Independent appendix to the four-option readout. Print aggregate diagnostics only."""
    import ud_research as study

    records, inputs, w, initial, _ = load_pilot()
    tok = study.Tokenizer.from_file(str(study.metal.HOME / "tokenizer.json"))
    _, prototypes, _, _, _ = projections(tok, study, w)
    dimensions = Counter()
    error = 0.0
    outside = 0
    forecasts = []
    for q, p in enumerate(prototypes):
        paths = [(row, h) for row, h in zip(records, inputs, strict=True) if row["group"] == q]
        states = np.array([h[t].astype(float).mean(axis=0) for _, h in paths for t in CLOCKS])
        # A specific four-outcome qubit measurement would impose a probability constraint.
        masses = np.array([softmax(w @ state) for state in states])
        outside += int(np.sum(np.sum(masses**2, axis=1) > 1 / 3 + 1e-10))
        rank, centered, gap = tetrahedral(p, states)
        original = states @ p.T
        expected = np.sort(original, axis=1)
        error = max(error, abs(expected[:, -1] - expected[:, -2] - gap).max())
        require(
            np.max(abs(original - original.mean(axis=1, keepdims=True) - centered)) < 1e-10,
            "Non-equivalent projections",
        )
        dimensions[rank] += 1
        if rank == 3:
            d = p[1:] - p[0]
            offset = np.linalg.lstsq(d, 0.5 * (d * d).sum(axis=1), rcond=None)[0]
            radii = np.linalg.norm(p - (p[0] + offset), axis=1)
            require(np.ptp(radii) < 1e-10, "No common radius")
        else:
            for t in CLOCKS:
                require(
                    len({row["branches"][t]["status"] == "correct" for row, _ in paths}) == 1,
                    "Check rank-deficient pairs",
                )
        for (row, _), scores in zip(paths, centered.reshape(len(paths), len(CLOCKS), 4), strict=True):
            guess = [top(p @ initial[q]), top(scores[0]), top(scores[CLOCKS.index(128)])]
            forecasts.append((guess, row["key"], row["branches"][128]["option"], row["original"]["option"]))
    require(error < 1e-10 and len(forecasts) == 18, "Gap or coverage drift")
    print("ranks", dict(dimensions), "max gap error", float(error), "outside qubit bound", outside)
    for k, name in enumerate(("key", "forced", "natural"), 1):
        observed = [f for f in forecasts if f[k] is not None]
        print(name, len(observed), [sum(f[0][i] == f[k] for f in observed) for i in range(3)])


def replay():
    import ud_research as study

    records, inputs, w, _, _ = load_pilot()
    tok = study.Tokenizer.from_file(str(study.metal.HOME / "tokenizer.json"))
    pool, rows, forms, digest, _ = projections(tok, study, w)
    raw, cells, natural, surface = [], [], [], []
    for r, hist in zip(records, inputs, strict=True):
        q = r["group"]
        for t in CLOCKS:
            h = hist[t].astype(float)
            x = h.mean(axis=0)
            raw.append(dict(text=rows[q] @ x, letter=w @ x, **words(r["prefix"][t - 32 : t], pool[q])))
            surface.append(forms @ h[-8:].mean(axis=0))
            cells.append(
                {
                    "group": q,
                    "clock": t,
                    "next": r["branches"][t]["option"],
                    "target": r["key"],
                    "grade": r["branches"][t]["status"],
                }
            )
            natural.append({"group": q, "clock": t, "next": r["original"]["option"]})
    tables = [answer_tables(v) for v in raw]
    controls = pairing(cells, tables)
    keep = [i for i, s in enumerate(raw) if not s["last"].any()]
    shuffled = [
        pairing(cells, [{"text": r["text"][np.ix_(p, p)]} for r in tables])["rank"]["text"]["macro"]
        for p in permutations(range(4))
    ]
    require(shuffled[0] == controls["rank"]["text"]["macro"], "Misaligned positions")
    pairs = []
    for i, j in combinations(range(len(cells)), 2):
        u, v = cells[i], cells[j]
        if (u["group"], u["clock"]) == (v["group"], v["clock"]) and (u["grade"] == "correct") != (
            v["grade"] == "correct"
        ):
            pairs.append((u["group"], i, j) if u["grade"] == "correct" else (u["group"], j, i))
    features = {"alignment": [alignment(v["text"], v["letter"]) for v in raw]}
    for k in ("letter", "text"):
        features[k] = [np.sort(r[k])[-1] - np.sort(r[k])[-2] for r in raw]
    early = [i for i, s in enumerate(cells) if s["clock"] < 256]

    def check_form(f, sign):
        return sum(top(sign * surface[i][f]) == cells[i]["target"] for i in early)

    return {
        "revision": "option-correspondence.v1",
        "study": STUDY,
        "packets": PACKETS,
        "development": True,
        "rows": digest,
        "clocks": list(CLOCKS),
        "paths": len(records),
        "readable": sum(c["next"] is not None for c in cells),
        "choice": controls,
        "unmentioned": pairing([cells[i] for i in keep], [tables[i] for i in keep]),
        "natural": pairing(natural, tables),
        "atLeastAsGoodIncludingIdentity": sum(x >= shuffled[0] - EPS for x in shuffled)
        if shuffled[0] is not None
        else None,
        "correctPairs": len(pairs),
        "confidence": {name: performance(pairs, v)[0] for name, v in features.items()},
        "topVsKey": {
            k: sum(top(r[k]) == c["target"] for r, c in zip(raw, cells, strict=True)) for k in raw[0]
        },
        "postHocSurface": {
            "count": len(early),
            "top": [check_form(f, 1) for f in range(6)],
            "bottom": [check_form(f, -1) for f in range(6)],
        },
    }


if __name__ == "__main__":
    print(json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False))
