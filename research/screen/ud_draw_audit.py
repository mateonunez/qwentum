"""Audit conditional first-token changes after a forced CLOSE on stored development data.

The probe resets its sampler before the first branch token. Reconstruct the
alternative quantile assuming one independent two-word MT19937 draw per token,
including the close. This is a fixed-logit sensitivity bound. Neither the full
post-close CDF nor a counterfactual generated answer is observed.
"""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

AUDIT = "8723d262794f73a7bc2eb8d6900493280f95e14af8c742443346f387cd928d18"
OBSERVATIONS = "3058f3cd830bac1c5367508f22ca4f7b13d6c57d37fcbdcb6bfb8ae7430784e4"
SEED = 74112
TOLERANCE = 0.0001
FIXED = (80, 128, 192, 256, 384, 512)
# Direct A–D only under the capture's pinned vocabulary. No parsing later tokens.
LETTER_BASE = 32
STATUSES = ("correct", "wrong", "invalid")


def quantiles(n):
    """Match scalar MT19937 seeding and little-word-first canonical doubles."""
    words = np.random.RandomState(SEED).randint(0, 2**32, (n, 2), dtype=np.uint32)
    lo, hi = words.astype(np.float64).T
    return (hi + lo * 2.0**-32) * 2.0**-32


def lower_edge(logits, choice, reset):
    """Lower bound on the start of the observed letter's interval in a sorted CDF.

    Let A be all preceding mass, m the chosen mass, Z total retained mass.
    Since reset <= (A+m)/Z, the lower edge A/Z >= reset*A/(A+m).
    The sum S over strictly higher letters is <= A at temperature one with
    a descending truncated CDF. Replacing A by S keeps the inequality even
    when unobserved tokens intervene. Equal logits contribute no lower bound.
    """
    z = np.asarray(logits, dtype=np.float64)
    if z.shape != (4,) or not np.isfinite(z).all() or not 0 <= choice < 4:
        raise ValueError("Invalid letter comparison")
    higher = z > z[choice]
    mass = np.exp(z - z.max())
    s = mass[higher].sum()
    return float(reset * s / (s + mass[choice]))


def strata():
    return {
        "recorded": 0,
        "eligible": 0,
        "excluded": 0,
        "direct": 0,
        "rankCounts": [0] * 4,
        "bound": 0,
        "byStatus": {s: {"eligible": 0, "direct": 0, "bound": 0} for s in STATUSES},
    }


def evaluate(seq, sample, letters, branches, labels, points):
    """Count eligible probes and conditional exclusions, then stratify by archived outcome."""
    n, width = seq.shape
    shape = n, len(points)
    if (
        sample.shape != seq.shape
        or letters.shape != (*shape, 4)
        or branches.shape != (*shape, 8)
        or len(labels) != n * len(points)
        or list(points) != sorted(set(points))
        or not all(0 <= t < width for t in points)
        or not np.isfinite(letters).all()
        or branches.dtype.kind != "i"
        or np.any(branches[:, :, 0] < 0)
        or np.any(branches < -1)
        or np.any((branches[:, :, :-1] == -1) & (branches[:, :, 1:] >= 0))
    ):
        raise ValueError("Unexpected draw arrays")
    u = quantiles(width + 1)
    natural, fixed = strata(), strata()
    stable = {
        "prompts": n,
        "required": len(FIXED),
        "allCorrect": 0,
        "allSupportedCorrect": 0,
        "supportedPerPrompt": [],
    }
    for i in range(n):
        supported = correct = 0
        diffs = np.flatnonzero(seq[i] != sample[i])
        stop = int(diffs[0]) if diffs.size else width
        for j, t in enumerate(points):
            row = labels[i * len(points) + j]
            if row["question"] != i or row["t"] != t or row["status"] not in STATUSES:
                raise ValueError("Misaligned archived outcome")
            # At checkpoint t only x[:t] precedes the injected close. A substitution
            # at t itself is outside that prefix, but contaminates every later probe.
            groups = (natural, fixed) if t in FIXED else (natural,)
            if t in FIXED:
                supported += int(t <= stop)
                correct += int(row["status"] == "correct")
            for group in groups:
                group["recorded"] += 1
                if t > stop:
                    group["excluded"] += 1
                    continue
                group["eligible"] += 1
                status = group["byStatus"][row["status"]]
                status["eligible"] += 1
                choice = int(branches[i, j, 0]) - LETTER_BASE
                if not 0 <= choice < 4:
                    continue
                z = letters[i, j]
                group["direct"] += 1
                status["direct"] += 1
                group["rankCounts"][int((z > z[choice]).sum())] += 1
                # The aligned draw at t pays for CLOSE. The first reply uses t+1.
                if u[t + 1] < lower_edge(z, choice, u[0]) - TOLERANCE:
                    group["bound"] += 1
                    status["bound"] += 1
        # A missing fixed checkpoint cannot establish that all six were correct.
        stable["supportedPerPrompt"].append(supported)
        stable["allCorrect"] += int(correct == len(FIXED))
        stable["allSupportedCorrect"] += int(correct == supported == len(FIXED))
    return {
        "schema": "ud-draw-audit-v1",
        "seed": SEED,
        "resetQuantile": float(u[0]),
        "tolerance": TOLERANCE,
        "natural": natural,
        "fixed": fixed,
        "conditional": True,
        "newGenerations": 0,
        "stableFixed": stable,
        "gradesChanged": None,
        "gradesRewritten": False,
    }


def report(folder):
    folder = Path(folder)
    raw = (folder / "audit.json").read_bytes()
    if hashlib.sha256(raw).hexdigest() != AUDIT:
        raise ValueError("Unexpected draw audit")
    audit = json.loads(raw)
    with (folder / "observations.npz").open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if digest != OBSERVATIONS or audit["observations"] != OBSERVATIONS:
            raise ValueError("Unexpected observation digest")
        stream.seek(0)
        with np.load(stream, allow_pickle=False) as data:
            arrays = [data[k] for k in ("seq", "sample", "letters", "branches")]
    # The 36-point grid, six fixed checkpoints and 64 mirror ud_development.py.
    grid = np.rint(np.expm1(np.linspace(np.log(17), np.log(513), 35))).astype(int).tolist()
    points = sorted({0, 64, *grid, *FIXED})
    return {
        "observations": OBSERVATIONS,
        "audit": AUDIT,
        "implementation": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        **evaluate(*arrays, audit["labels"], points),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Local development capture directory")
    args = parser.parse_args()
    try:
        print(json.dumps(report(args.folder), indent=2, allow_nan=False))
    except (OSError, KeyError, ValueError):
        parser.exit(1, "The authenticated development capture is missing or invalid.\n")
