"""Future decision compilation. Offline reads only. All Q8 variants stay in memory."""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "benchmark"))
from efficiency import GGUF, bank, decode, encode, read_row
from phases import ids
from short_coupling import CACHE, LIB, read, stamp

TIMES = (0, 64, 128, 256)
PUBLIC = ROOT / "public"


def sha(b):
    return hashlib.sha256(b).hexdigest()


def center(x):
    return x - x.mean(axis=-1, keepdims=True)


def soft(x):
    p = np.exp(x - x.max(axis=-1, keepdims=True))
    return p / p.sum(axis=-1, keepdims=True)


def dev():
    plan = read(LIB / "unified-plan.json")
    freeze = read(LIB / "unified-weights.json")
    folder = CACHE / ("unified-" + stamp([plan, freeze["profile"]]))
    dense = folder / "dense.npz"
    assert (
        sha(dense.read_bytes())
        == "056a095d221969669d4ccd26eb699a41762b65b4ba1bd183166c351f72b8eb3d"
    )
    with np.load(dense, allow_pickle=False) as data:
        h = data["h"]
    assert h.shape == (6, 513, 2048)
    source = PUBLIC / "trajectories.json"
    assert (
        sha(source.read_bytes())
        == "105de122826dbf0615551bc8716dfba0f3e7a7ca4758f26a11152cfea13f7e19"
    )
    d = read(source)
    original = next(a for a in d["arms"] if a["phi"] is None)
    assert original["sha256"] == freeze["configs"][0]["matrix"]
    prompts, keys = bank("dev")
    dev0 = read(PUBLIC / "efficiency.json")["arms"][0]

    assert (
        sha(json.dumps(prompts).encode()) == dev0["prompt"]
        and sha(bytes(keys)) == dev0["keys"]
    )
    # Restore the original A-D order from keyed differences. No key is passed to the predictor.
    rows = original["rows"]
    z = []
    for r, y in zip(rows, keys, strict=True):
        assert [p["t"] for p in r["points"]] == [*TIMES, 512, r["end"]]
        restored = center(
            np.array([np.insert(-np.array(p["gaps"]), y, 0.0) for p in r["points"]])
        )
        assert np.allclose(
            restored[:, y] - np.delete(restored, y, axis=1).max(1),
            [p["margin"] for p in r["points"]],
        )
        z.append(restored)
    w = np.stack([decode(read_row(GGUF, int(i))).ravel() for i in ids])
    assert w.shape == (4, 2048)
    assert (
        sha(w.astype("<f8").tobytes())
        == "8631aa4f31cc94a3639c9427668fcfc2ed1526e7f4b3cda55e273c69de1bd29c"
    )
    return h, np.array(z), w, np.array(keys), np.array([r["end"] for r in rows])


def ridge(x):
    gram = x @ x.T
    return np.linalg.solve(gram + 0.1 * np.eye(len(x)) * np.trace(gram) / len(x), x)


def q8(w):
    encoded = [encode(row.reshape(-1, 32)) for row in w]
    return np.stack([decode(row).ravel() for row in encoded]), sha(b"".join(encoded))


def fit(x, late, teachers, w):
    # B = (X X^T + lambda I)^-1 X. A column-state update is I + (late-X)^T B.
    b = ridge(x)
    displacement = late - x
    direct = w + (w @ displacement.T) @ b
    native, native_hash = q8(direct)
    readouts = []
    for y in teachers.transpose(1, 0, 2):
        edited = w + (y - center(x @ w.T)).T @ b
        np.testing.assert_allclose(edited.mean(0), w.mean(0), atol=1e-10)
        rounded, digest = q8(edited)
        readouts.append((edited, rounded, digest))
    return b, displacement, native, native_hash, readouts


def forecasts(h, z, w):
    # The held-out forced readouts are used only for evaluation and the separate forced control.
    records = []
    for t in TIMES:
        predicted = []
        fp = []
        states = []
        letters = []
        hashes = []
        mean = []
        x = h[:, t]
        for i in range(len(h)):
            train = np.arange(len(h)) != i
            b, d, native, rowhash, heads = fit(
                x[train], h[train, 512], z[train, -3:], w
            )
            late = x[i] + (x[i] @ b.T) @ d
            states.append(late)
            mean.append(h[train, 512].mean(0))
            letters.append(native @ x[i])
            hashes.append([rowhash] + [r[2] for r in heads])
            fp.append([r[0] @ x[i] for r in heads])
            predicted.append([r[1] @ x[i] for r in heads])
        records.append(
            {
                "t": t,
                "states": np.array(states),
                "native": np.array(letters),
                "mean": np.array(mean),
                "heads": np.array(predicted),
                "fp": np.array(fp),
                "digest": stamp(hashes),
            }
        )
    return records


def compilation(h, z, w, keys, records):
    target = h[:, 512]
    print(
        "Six omitted-question folds per time. Native 512 A-D agreement is a diagnostic only."
    )
    print(
        "t | state RMSE identity/mean/compiled | native letter-logit RMSE identity/compiled-Q8 | native top1 match | float vs Q8 flips of 18 | digest"
    )
    for r in records:
        x = h[:, r["t"]]
        rmse = lambda v: round(float(np.sqrt(np.mean(v**2))), 6)
        print(
            r["t"],
            [rmse(target - p) for p in [x, r["mean"], r["states"]]],
            [rmse(target @ w.T - a) for a in [x @ w.T, r["native"]]],
            int(((target @ w.T).argmax(1) == r["native"].argmax(1)).sum()),
            int((r["fp"].argmax(-1) != r["heads"].argmax(-1)).sum()),
            r["digest"],
        )
    print("Forced terminal correct", int((z[:, -1].argmax(1) == keys).sum()))
    print(
        "At each t, correct counts for same-time forced, raw native A-D, native 512 forecast, compiled teachers 256/512/end"
    )
    for j, r in enumerate(records):
        print(
            r["t"],
            [
                int((a.argmax(1) == keys).sum())
                for a in [
                    z[:, j],
                    h[:, r["t"]] @ w.T,
                    r["native"],
                    *r["heads"].transpose(1, 0, 2),
                ]
            ],
        )


def combine(scores, raw):
    p = soft(scores)
    phases = np.pi * (1 - p / p.max(axis=-1, keepdims=True))

    def amplitudes(angle):
        mass = np.abs((np.sqrt(p) * np.exp(1j * angle)).sum(axis=-2)) ** 2
        return mass / mass.sum(axis=-1, keepdims=True)

    return {
        "forced": soft(raw),
        "last": p[..., -1, :],
        "mean": p.mean(axis=-2),
        "zero": amplitudes(0),
        "phase": amplitudes(phases),
    }


def interference(z, keys, records):
    heads = np.stack([r["heads"] for r in records], axis=1)
    scores = combine(heads, z[:, : len(TIMES)])
    for name, p in scores.items():
        hit = p.argmax(-1) == keys[:, None]
        print(
            name,
            "hits",
            hit.sum(0).tolist(),
            "terminal matches",
            (p.argmax(-1) == z[:, -1, None].argmax(-1)).sum(0).tolist(),
            "mean top mass",
            p.max(-1).mean(0).round(3).tolist(),
        )
    for ref in ["mean", "zero"]:
        a = scores[ref].argmax(-1)
        b = scores["phase"].argmax(-1)
        print(
            "phase vs",
            ref,
            "changes",
            int((a != b).sum()),
            "gains",
            int(((a != b) & (b == keys[:, None])).sum()),
            "losses",
            int(((a != b) & (a == keys[:, None])).sum()),
        )


def decide(heads, raw, times, cut):
    scores = combine(heads, raw)
    for name, p in scores.items():
        winner = p.argmax(-1)
        votes = (heads.argmax(-1) == winner[..., None]).sum(-1)
        accept = (p.max(-1) >= cut) & (
            (votes >= 2) if name not in ("forced", "last") else True
        )
        valid = accept.any(1)
        j = accept.argmax(1)
        yield name, valid, np.asarray(times)[j], winner[np.arange(len(winner)), j]


def evaluate(heads, raw, times, baseline, keys, end, costs=None):
    good = baseline == keys
    print(
        "n", len(keys), "reference hits", int(good.sum()), "reasoning", int(end.sum())
    )
    for cut in [0.8, 0.7, 0.9]:
        for name, early, t, candidate in decide(heads, raw, times, cut):
            choice = np.where(early, candidate, baseline)
            saved = np.where(early, end - t, 0)
            hit = choice == keys
            assert np.all(saved >= 0)
            metrics = {
                "exits": int(early.sum()),
                "earlyHits": int((early & hit).sum()),
                "wrongEarly": int((early & ~hit).sum()),
                "lost": int((good & ~hit).sum()),
                "gained": int((~good & hit).sum()),
                "correct": int(hit.sum()),
                "changed": int((choice != baseline).sum()),
                "saved": int(saved.sum()),
                "savedCorrect": int(saved[hit].sum()),
                "savedSameCorrect": int(saved[good & hit].sum()),
                "first": np.where(early, t, -1).tolist(),
            }
            if costs is not None:
                base, probe = costs
                metrics.update(
                    baseMs=round(float(base.sum())),
                    proxyMs=round(float(probe.sum() + base[~early].sum())),
                )
            print(cut, name, metrics)


def short(z):
    # A reduced score-space proxy, never a dense Q8 evaluation.
    plan = read(LIB / "gpqa-final-v1.json")
    report = read(PUBLIC / "dimension-gpqa-final-v1.json")
    assert report["plan"] == stamp(plan) and plan["H341"]["shifts"][1] == [0] * 4
    panel = report["panels"][0]
    prior = read(PUBLIC / "dimension-short-queue.json")["panels"][0]
    spec = plan["lanes"][0]
    assert panel["status"] == "complete" and panel["ids"] == prior["ids"] == spec["ids"]
    prompts, allkeys = bank("12-96")
    assert stamp([prompts[i - 13] for i in panel["ids"]]) == spec["prompts"]
    keys = np.array([allkeys[i - 13] for i in panel["ids"]])
    assert sha(bytes(keys.tolist())) == spec["targets"]
    base = next(a["rows"] for a in prior["arms"] if a["name"] == "H16.3")
    control = next(a["rows"] for a in panel["arms"] if a["name"] == "H34-Control")
    assert (
        stamp(base)
        == "9a5d893796bf13c1e4c561601bc247d3b837b7b8593577b0159635c76e2c3d1c"
    )
    assert (
        stamp(control)
        == "169163543ad4f83cc93116b692ad8fae9ecb1569ba6c196e883beaea6a9ff097"
    )
    assert all(
        r["sequence"] == s["sequence"]
        and r["baseStatus"] == s["status"]
        and r["baseChoice"] == s["choice"]
        for r, s in zip(control, base, strict=True)
    )
    ok = [i for i, r in enumerate(control) if r["meanLogits"] is not None]
    assert len(ok) == 10 and all(control[i]["requests"] == 4 for i in ok)
    print(
        "Missing read IDs", [item for i, item in enumerate(panel["ids"]) if i not in ok]
    )
    raw = center(np.array([control[i]["meanLogits"] for i in ok]))
    y = z[:, 0]
    b = ridge(y)
    editors = np.array(
        [np.eye(4) + (target - y).T @ b for target in z[:, -3:].transpose(1, 0, 2)]
    )
    heads = np.einsum("bi,kji->bkj", raw, editors)
    baseline = np.array([base[i]["choice"] for i in ok])
    end = np.array([base[i]["reasoning"] for i in ok])
    ms = np.array([base[i]["ms"] for i in ok])
    probe = np.array([control[i]["ms"] - base[i]["ms"] for i in ok])
    assert np.all(probe > 0)
    print(
        "all ten immediate hits",
        int((raw.argmax(1) == keys[ok]).sum()),
        "phase hits without fallback",
        int((combine(heads, raw)["phase"].argmax(1) == keys[ok]).sum()),
    )
    evaluate(heads[:, None], raw[:, None], [0], baseline, keys[ok], end, (ms, probe))


def run(n):
    h, z, w, keys, end = dev()
    records = forecasts(h, z, w)
    if n == 105:
        compilation(h, z, w, keys, records)
    elif n == 106:
        interference(z, keys, records)
    elif n == 108:
        print(
            "Development. Endpoint is forced A-D after natural close or cap. -1 means no early exit."
        )
        evaluate(
            np.stack([r["heads"] for r in records], axis=1),
            z[:, : len(TIMES)],
            TIMES,
            z[:, -1].argmax(1),
            keys,
            end,
        )
        print("Short transfer proxy. Four t=0 probes plus fallback cost.")
        short(z)
    else:
        raise ValueError(n)


if __name__ == "__main__":
    run(int(sys.argv[1]))
