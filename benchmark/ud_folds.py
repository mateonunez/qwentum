"""Exploratory leave-one-prompt-out analysis of stopping probability on fixed UD histories."""

import argparse
import json
from pathlib import Path

import numpy as np

import bench_metal as metal
from transfer import check, sha, stamp
from transfer_night import read
from ud_development import FIXED, specification
from ud_rows import CACHE, HERE, Codec, native_rows, original_rows
from ud_schedules import schedules
from ud_screen import PLAN, SERIES, Replay, probability

# These fits use no fixed calibration donor. Exclude H38, which also needs donor directions.
METHODS = ["Original", "H1", "H2", "H3", "H7.3", "H16", "H16.1", "H16.2", "H16.3", "H16.4", "H16.5",
           "H25.3-E", "H25.3-L", "H29", "H31", "H31.1", "H31.2", "H31.3", "H31.4", "H37"]


class Fit:
    """Supply the training slice only. All target, norm and time searches are repeated."""

    quantize = Replay.quantize

    def __init__(self, h, gaps, good, codec, c):
        self.h, self.gaps, self.good = h, gaps, good
        self.codec, self.c = codec, c
        self.audit, self.delta = {}, {}

    def add(self, name, row, delta, **_):
        check(name not in self.delta and np.isfinite(delta).all(), "Bad fold edit")
        self.delta[name] = delta


def concordance(values, outcomes):
    """Fraction of (correct, wrong) pairs ordered by higher stop probability. Ties are half."""
    yes = [x for x, status in zip(values, outcomes, strict=True) if status == "correct"]
    no = [x for x, status in zip(values, outcomes, strict=True) if status == "wrong"]
    pairs = [1. if x > y else 0. if x < y else .5 for x in yes for y in no]
    return float(np.mean(pairs)) if pairs else None


def aggregate(points, reference):
    result = {}
    for name in METHODS:
        matched = [(i, outputs[name]) for i, outputs in enumerate(points) if name in outputs]
        valid = [(i, row["auc"]) for i, row in matched if row["auc"] is not None]
        if not matched:
            result[name] = dict(fitted=0)
            continue
        result[name] = dict(
            fitted=len(matched), informative=len(valid),
            meanConcordance=float(np.mean([x for _, x in valid])) if valid else None,
            wins=sum(x > points[i][reference]["auc"] for i, x in valid),
            ties=sum(x == points[i][reference]["auc"] for i, x in valid),
            losses=sum(x < points[i][reference]["auc"] for i, x in valid),
            earlyMean=float(np.mean([x["early"] for _, x in matched])),
            earlyMax=max(x["early"] for _, x in matched),
            reachMean=float(np.mean([x["reach"] for _, x in matched])),
        )
    return result


def analyze(folder, identity):
    audit = read(folder / "audit.json")
    path = folder / "observations.npz"
    check(audit["plan"] == identity and audit["replayD1"] and audit["observations"] == metal.digest(path),
          "Unverified development data")
    with np.load(path, allow_pickle=False) as arrays:
        h, heads, top = [arrays[k].astype(float) for k in ("h", "heads", "top")]
    labels = {(r["question"], r["t"]): r["status"] for r in audit["labels"]}
    actual = np.array([[labels[i, t] for t in FIXED] for i in range(len(h))])
    gaps = heads[..., 0] - top[..., 0]
    codec = Codec(CACHE / "codec")
    base = native_rows(codec, *original_rows())
    check({n: sha(row) for n, row in base.items()} == SERIES["closeRows"], "Wrong control rows")
    c = codec.decode(base["Original"])
    controls = {n: codec.decode(row) - c for n, row in base.items()}
    points, problems = [], []
    for i in range(len(h)):
        train = np.arange(len(h)) != i
        fit = Fit(h[train], gaps[train], actual[train] == "correct", codec, c)
        try:
            schedules(fit, PLAN["scheduleLimit"])
        except (ValueError, KeyError, np.linalg.LinAlgError) as e:
            problems.append(dict(fold=i, reason=str(e)[:100]))
        outcomes = {}
        for name, edit in {**controls, **fit.delta}.items():
            values = probability(heads[i, :, 0] + h[i] @ edit, top[i])
            outcomes[name] = dict(
                auc=concordance(values[FIXED], actual[i]),
                early=float(1 - np.prod(1-values[:80])), reach=float(1 - np.prod(1-values)),
            )
        points.append(outcomes)
    sources = [Path(__file__), HERE / "ud_schedules.py", HERE / "ud_screen.py", HERE / "ud-replay-v1.json",
               HERE / "ultima_methods.py", HERE / "ultima_diagnostics.py"]
    return dict(schema="ud-folds-v1", source=audit["observations"], graded=False, problems=problems,
                code=stamp([sha(p.read_bytes()) for p in sources]), rows=aggregate(points, "Original"))


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--development", required=True)
    identity = cli.parse_args().development
    spec = specification()
    check(stamp(spec) == identity, "Wrong protocol")
    folder = CACHE / "development" / identity
    check(read(folder / "plan.json") == spec, "Unexpected input")
    print(json.dumps(analyze(folder, identity), allow_nan=False, indent=2))
