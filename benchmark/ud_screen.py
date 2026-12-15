"""Exploratory Q6_K probability replay. Never load a tested answer or launch a model."""

import argparse
import json
import os

import numpy as np

import bench_metal as metal
from bench_runner import bind
from transfer import check, sha, stamp
from transfer_agent import EOS
from transfer_night import read
from ud_development import FIXED, GRID, POINTS, development, specification
from ud_rows import CACHE, HERE, OUTPUT, PROFILE, STRIDE, Codec, native_rows, original_rows
from ud_schedules import schedules, unit
from ud_series import PIN, PLAN as SERIES
from ultima_diagnostics import first_hit
from ultima_methods import grouped_directions, minimum_edit

PLAN = read(HERE / "ud-replay-v1.json")
GAMMA = [14.134725, 21.022040, 25.010858]


def probability(close, top):
    """CLOSE vs 20 non-CLOSE competitors. Break exact ties against CLOSE."""
    check(top.shape == close.shape + (20,) and np.all(np.diff(top, axis=-1) <= 0), "Unsorted alternatives")
    scores = np.concatenate((top, close[..., None]), axis=-1)
    rank = (top >= close[..., None]).sum(axis=-1)
    z = np.sort(scores, axis=-1)[..., ::-1][..., :20]
    masses = np.exp(z-z[..., :1])
    cumulative = np.cumsum(masses, axis=-1)
    before = np.concatenate([np.zeros_like(close)[..., None], cumulative[..., :-1]], axis=-1)
    kept = before < .95 * cumulative[..., -1:]
    total = (kept * masses).sum(axis=-1)
    return np.where(rank < kept.sum(axis=-1), np.exp(close-z[..., 0]) / total, 0.)


def dev_coverage(letters, keys):
    """H33 retrieval only on available fixed checkpoints. No verification or generated answer claim."""
    # Anonymous indices, no answer label in either selector.
    selected = letters[:, [POINTS.index(t) for t in (0, 64, 128, 256, 512)]]
    best = np.argsort(-selected[:, -1], axis=1, kind="stable")[:, :2]
    historic = selected[:, :-1].mean(axis=1)
    historic[np.arange(len(best)), best[:, 0]] = -np.inf
    memory = historic.argmax(axis=1)
    return dict(n=len(best), top1=int((best[:, 0] == keys).sum()),
                top2=int((best == np.array(keys)[:, None]).any(axis=1).sum()),
                recalled=int(((best[:, 0] == keys) | (memory == keys)).sum()))


def anchor(states, times, period=None):
    a = states[[0, -1]]
    if period is None:
        return a.T @ np.linalg.solve(a @ a.T, [-1., 2.])
    wave = np.exp(-2j*np.pi*np.array(times)/period) @ (states - states.mean(0))
    plane = np.column_stack((wave.real, wave.imag))
    return plane @ np.linalg.solve(a @ plane, [-1., 2.])


def spectrum(h, direction):
    """Return matched native, shuffled, random, power and directional controls."""
    centered = h[:, :512] - h[:, :512].mean(1, keepdims=True)
    waves = np.exp(-2j * np.pi * np.arange(512) / np.arange(16, 129)[:, None])
    mean = waves @ centered.mean(0)
    ix = np.linalg.norm(mean, axis=1).argmax()
    power = sum(np.linalg.norm(waves @ x, axis=1)**2 for x in centered).argmax()
    rng = np.random.default_rng(PROFILE["seed"])
    perm = waves[ix] @ np.stack([rng.permutation(a, axis=0) for a in centered]).mean(0)
    random = rng.normal(size=2048) + 1j * rng.normal(size=2048)
    angles = np.deg2rad(np.arange(360))
    circle = np.stack([np.cos(angles), np.sin(angles)], axis=1)

    def basis(wave):
        q, r = np.linalg.qr(np.column_stack([wave.real, wave.imag]))
        return q * np.sign(np.diag(r))

    def orient(q):
        a, b = q.T
        return unit(b*(a @ direction) - a*(b @ direction))

    def align(wave):
        q = basis(wave)
        return q @ circle[(circle @ (q.T @ direction)).argmax()]

    yield "H12", align(mean[ix])
    yield "H12-S", align(perm)
    yield "H12-R", align(random)
    yield "H17", align(mean[power])
    turn = orient(basis(mean[ix]))
    yield "H18+", turn
    yield "H18-", -turn
    yield "H18-R", orient(np.linalg.qr(np.random.default_rng(PROFILE["seed"]).normal(size=(2048, 2)))[0])


def correlation(z):
    best = -1.
    for lag in range(16, min(128, len(z)-64)+1):
        a, b = z[lag:], z[:-lag]
        a, b = a-a.mean(), b-b.mean()
        norm = np.linalg.norm(a) * np.linalg.norm(b)
        if norm > 0:
            best = max(best, float(a @ b / norm))
    return best


class Replay:
    def __init__(self, arrays, labels, codec):
        self.codec, self.labels = codec, labels
        self.h, self.z, self.top = [arrays[k].astype(float) for k in ("h", "heads", "top")]
        self.margins, self.seq = arrays["margins"], arrays["seq"]
        self.gaps = self.z[..., 0] - self.top[..., 0]
        self.origin = probability(self.z[..., 0], self.top)
        self.good = np.array([[next(r["status"] == "correct" for r in labels
                                    if r["question"] == i and r["t"] == t) for t in FIXED] for i in range(6)])
        self.rows, self.delta, self.audit, self.report = {}, {}, {}, {}
        original, opening = original_rows()
        self.c, self.o = codec.decode(original), codec.decode(opening)
        with (metal.HOME / PROFILE["shards"][0]["file"]).open("rb") as f:
            f.seek(OUTPUT + EOS[0] * STRIDE)
            self.end = codec.decode(f.read(STRIDE))
        for name, row in native_rows(codec, original, opening).items():
            check(sha(row) == SERIES["closeRows"][name], "Series weight drift")
            self.add(name, row, codec.decode(row)-self.c)

    def quantize(self, edits):
        x = np.asarray(self.c + edits, dtype="<f4")
        check(x.ndim == 2 and x.shape[1] == 2048 and np.all(np.isfinite(x)), "Bad candidate")
        encoded = self.codec.convert("pack", x.tobytes())
        check(len(encoded) == len(x)*STRIDE, "Bad native Q6_K pack")
        decoded = np.frombuffer(self.codec.convert("unpack", encoded), dtype="<f4").reshape(x.shape)
        return [encoded[i:i+STRIDE] for i in range(0, len(encoded), STRIDE)], decoded - self.c

    def metrics(self, shift):
        p = probability(self.z[..., 0] + shift, self.top)
        return dict(support=int((p > 0).sum()), entered=int(((p > 0) & (self.origin == 0)).sum()),
                    removed=int(((p == 0) & (self.origin > 0)).sum()),
                    early=float((1 - np.prod(1-p[:, :80], axis=1)).mean()),
                    mass=float(p.sum()), peak=float(p.max()),
                    greedy=[first_hit(row) for row in self.gaps+shift])

    def add(self, name, row, delta, **extra):
        check(name in PLAN["roster"] and name not in self.report and len(row) == STRIDE, "Bad row name")
        check(np.all(np.isfinite(delta)), "Bad direction")
        same = next((k for k, v in self.rows.items() if v == row), None)
        self.rows[name], self.delta[name] = row, delta
        self.report[name] = dict(kind="row", row=sha(row), norm=float(np.linalg.norm(delta)),
                                 same=same, **extra, **self.metrics(self.h @ delta))

    def edit(self, name, delta):
        rows, actual = self.quantize(np.array([delta]))
        self.add(name, rows[0], actual[0])

    def anchors(self):
        h = self.h[2]
        weights = np.stack([self.c, self.o, self.end])
        for n, name in [(2, "Selective"), (3, "H5-3D")]:
            w = weights[:n]
            ts = [0, 128, 384, 512]
            estimated = np.linalg.solve(w @ w.T, self.z[2, ts, :n].T).T @ w
            self.edit(name, anchor(estimated, ts, 315 if n == 3 else None))
        m = anchor(h, range(513))
        v = m - anchor(h, range(513), 315)
        self.edit("Min", m)
        self.edit("H5-315", m-v)
        self.edit("H5-Mirror", m+v)
        a = h[np.r_[0:17, 512]]
        protected = unit(v - a.T @ np.linalg.solve(a @ a.T, a @ v)) * np.linalg.norm(v)
        for k, scale in zip("ABC", [2, -2, 1], strict=True):
            self.edit("H5.3-"+k, m + scale*protected)
        self.edit("H7.1", self.delta["H5-Mirror"] + .34955*self.delta["H1"])
        # Frozen historical geometric mixture, refitted donors. No fitting to the new scored panels.
        coeff = [1.7617864566143795, .4495581863548196, -5.869098950572177]
        self.edit("H7-3D", np.array(coeff) @ np.stack([self.delta[n] for n in ("H1", "H5-Mirror", "Min")]))
        hit = first_hit(self.gaps[2] + h @ self.delta["H1"])
        if hit is not None and hit > 0:
            self.edit("H7.2-D66", minimum_edit(h[:hit+1], self.gaps[2, :hit+1],
                                               np.r_[np.full(hit, -1), 1], 1.)[0])

    def spectral(self):
        x = self.h[:, GRID].reshape(-1, 2048)
        m = self.margins[:, [POINTS.index(t) for t in GRID]]
        y = np.where((np.array(GRID) <= 16) | (m <= .5), -1., np.where(m > 2., 2., 0.)).mean(0)

        def waves(freq):
            angle = np.outer(np.log1p(GRID), freq)
            return np.column_stack((np.cos(angle), np.sin(angle)))

        def ridge(a):
            return a + np.eye(len(a))*.01*np.trace(a)/len(a)

        lo, hi = GAMMA[0], GAMMA[-1]
        rand = lo + (np.arange(3) + np.random.default_rng(74111).random(3))*(hi-lo)/3
        signal = self.gaps[:, GRID[1:]].T
        residual = signal - signal.mean(0)
        grid = np.linspace(lo, hi, 151)
        bases = [np.linalg.qr(waves([k])[1:])[0] for k in grid]
        peaks = []
        for _ in range(3):
            idx = np.argmax([np.linalg.norm(q.T @ residual) if all(abs(a-b)>1.8 for b in peaks)
                             else -1 for a, q in zip(grid, bases)])
            peaks.append(grid[idx])
            residual -= bases[idx] @ (bases[idx].T @ residual)
        gram = ridge(x @ x.T)
        for code, freq in zip("ABCD", (GAMMA, np.linspace(lo, hi, 3), rand, sorted(peaks)), strict=True):
            design = waves(freq)
            pred = design @ np.linalg.solve(ridge(design.T @ design), design.T @ y)
            self.edit("H4-"+code, x.T @ np.linalg.solve(gram, np.tile(pred, len(self.h))))

    def behavior(self):
        labels = [r for r in self.labels if r["t"] in FIXED and r["status"] in ("correct", "wrong")]
        q, t = [np.array([r[k] for r in labels], dtype=int) for k in ("question", "t")]
        states, margins = self.h[q, t], self.gaps[q, t]
        y = np.array([r["status"] for r in labels])
        signs = np.where(y == "correct", 1, -1)
        self.edit("H7.2", minimum_edit(states, margins, signs, 1., max_steps=15000)[0])
        centroid, fisher = grouped_directions(states, y, q, .01)
        scale = np.linalg.norm(self.delta["Min"])
        self.edit("H6-A", scale*centroid)
        self.edit("H6-B", scale*fisher)
        start = scale*fisher
        trial = start + minimum_edit(states, margins + states @ start, signs, 1., max_steps=15000)[0]
        self.edit("H9", trial*min(1., np.linalg.norm(self.delta["H1"])/np.linalg.norm(trial)))
        for name, d in spectrum(self.h, fisher):
            self.edit(name, scale*d)
        # Regress out preceding token effects learned from the other five development questions.
        x = self.h[:, :512] - self.h[:, :512].mean(1, keepdims=True)
        residual = x.copy()
        for i in range(len(x)):
            other = np.arange(len(x)) != i
            history = self.seq[other, :511].ravel()
            values = x[other, 1:].reshape(-1, 2048)
            for token in np.unique(self.seq[i, :511]):
                matches = history == token
                if matches.sum() >= 5:
                    residual[i, np.flatnonzero(self.seq[i, :511] == token)+1] -= values[matches].mean(0)
        clean = residual-residual.mean(1, keepdims=True)
        self.edit("H19", scale*next(spectrum(clean, fisher))[1])
        peaks = np.array([[correlation(trace[:t]) for t in FIXED] for trace in self.gaps])
        qs = np.repeat(np.arange(len(x)), 2)
        ts = np.array(FIXED)[np.column_stack([peaks.argmax(1), peaks.argmin(1)]).ravel()]
        truth = np.tile(["correct", "wrong"], len(x))
        self.edit("H11", scale*grouped_directions(self.h[qs, ts], truth, qs, .01)[1])

    def routes(self):
        first, second = [self.h @ self.delta[name] for name in ("H1", "H2")]
        for name in ("H10", "Timer"):
            shift = first.copy()
            chosen = 0
            for i, g in enumerate(self.gaps):
                a, b = first_hit(g+first[i]), first_hit(g+second[i])
                if b is None or (a is not None and a < b):
                    continue
                accept = b < 200 if name == "Timer" else correlation(g[:b]) >= .5
                if accept:
                    shift[i, b:] = second[i, b:]
                    chosen += 1
            self.report[name] = dict(kind="route", switched=chosen, **self.metrics(shift))
        analytic = .5*(self.z[..., 0] - self.z[..., 1])
        exact = self.h @ self.delta["H1"]
        self.audit["H1"] = dict(analytic=self.metrics(analytic), decoded=self.metrics(exact),
                                maxLogitError=float(np.max(np.abs(analytic-exact))))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--development", required=True)
    args = parser.parse_args()
    plan = specification()
    check(stamp(plan) == args.development and PLAN["parent"] == PIN, "Unbound development measurements")
    folder = CACHE / "development" / stamp(plan)
    audit = read(folder / "audit.json")
    check(read(folder / "plan.json") == plan and audit["plan"] == stamp(plan) and audit["replayD1"], "Dev drift")
    check(metal.digest(folder / "observations.npz") == audit["observations"], "Dev data drift")
    from tokenizers import Tokenizer
    _, keys = development(Tokenizer.from_file(str(metal.HOME / "tokenizer.json")))
    with np.load(folder / "observations.npz", allow_pickle=False) as arrays:
        replay = Replay(arrays, audit["labels"], Codec(CACHE / "codec"))
        replay.audit["H33"] = dev_coverage(arrays["letters"], keys)
    failures = []
    for step in (replay.anchors, replay.spectral, replay.behavior, replay.routes, lambda: schedules(replay, PLAN["scheduleLimit"])):
        try:
            step()
        except (ValueError, KeyError, np.linalg.LinAlgError) as err:
            failures.append([step.__name__, str(err)[:110]])
    source = stamp({n: sha((HERE / n).read_bytes()) for n in (
        "ud_screen.py", "ud_schedules.py", "ud-replay-v1.json", "ultima_diagnostics.py", "ultima_methods.py")})
    data = dict(id=PLAN["id"], protocol=source, source=stamp(plan), observations=audit["observations"],
                rows=replay.report, evidence=replay.audit, failures=failures, graded=False)
    os.umask(0o077)
    out = folder / source
    out.mkdir(exist_ok=True, mode=0o700)
    for name, row in replay.rows.items():
        dest = out / (name + ".q6")
        if not dest.exists():
            dest.write_bytes(row)
        check(dest.read_bytes() == row, "Local row changed")
    bind(out / "summary.json", {**data, "seal": stamp(data)})
    # Whitelist aggregates. Keep every prefix, key, observation and per-question hit private.
    summary = dict(parent=PIN, source=stamp(plan), schema=PLAN["id"], protocol=source,
                   positions=audit["positions"], probes=audit["forced"], graded=False,
                   recall=replay.audit["H33"], rows=[
                       dict(id=k, kind=v["kind"], support=v["support"], entered=v["entered"],
                            removed=v["removed"], same=v.get("same"), earlyPpm=round(v["early"]*1_000_000))
                       for k, v in replay.report.items()])
    receipt = dict(summary=summary, digest=stamp(summary))
    bind(out / "overview.json", receipt)
    from bench_runner import save
    save(CACHE / "overview.json", receipt)
    print(json.dumps(dict(source=source, screened=len(replay.report), unique=len(set(replay.rows.values())),
                          failures=failures, pending=sorted(set(PLAN["roster"]) - set(replay.report)))))


if __name__ == "__main__":
    main()
