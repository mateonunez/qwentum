"""Reproduce the three H16 close rows offline, optionally register them for Short."""

import argparse

import numpy as np
from efficiency import CACHE, CLOSE, GGUF, decode, digest, encode, read_row
from short_coupling import LIB, read, require, stamp
from ultima_diagnostics import first_hit, prefix_signs, solve_prefix

HASHES = {
    "H16.3": "b4404832798eb7723128c9fd125fdc653794b3ac5a1dd95fd052c2c63b1db046",
    "H16.1": "591c435f7deabf2e5790ab84345433ce06c526a49d4a8789636ccdbc82958cd6",
    "H16.2": "2b2e60e3905fc5cf1b69ba6ad4c94760136c494c73e4b716b097af1cf0d6180f",
}
TARGETS = [128, 256, 128, 512, 512, None]
INFO = {
    "H16.3": {
        "title": ["Equilibrio temporale", "Temporal balance"],
        "help": [
            "Riduce del 25% l’effetto medio di H16 nei primi 80 passi e conserva la media successiva in calibrazione, prima di Q8.",
            "Reduces H16’s mean shift over the first 80 steps by 25% while preserving the later mean on calibration traces before Q8.",
        ],
        "rule": "E·Δ = 0.75 E·Δ₀   ·   L·Δ = L·Δ₀",
    },
    "H16.1": {
        "title": ["Protezione iniziale", "Early protection"],
        "help": [
            "Penalizza la direzione media dei primi 80 passi. Può attenuare anche le chiusure successive.",
            "Penalizes the mean direction of the first 80 steps. It can also weaken later stops.",
        ],
        "rule": "min ‖Δ‖² + 3 (u·Δ)²",
    },
    "H16.2": {
        "title": ["Protezione del prompt", "Prompt protection"],
        "help": [
            "Rimuove le componenti lungo i sei stati iniziali per isolare l’effetto alla fine del prompt.",
            "Removes components along the six initial states to isolate the effect at the end of the prompt.",
        ],
        "rule": "hᵢ(0)·Δ = 0   ·   i = 1…6",
    },
}


def unit(x):
    return x / np.linalg.norm(x)


def refinements(h, gaps, mask, d0):
    early, late = h[:, :80].mean(axis=(0, 1)), h[:, 80:].mean(axis=(0, 1))
    v = unit(late)
    u = unit(early - v * (v @ early))
    b = v * (v @ d0) + u * ((u @ d0) - 0.25 * (early @ d0) / (early @ u))

    def remove(x):
        return x - (x @ v)[..., None] * v - (x @ u)[..., None] * u

    d = b + remove(solve_prefix(remove(h), gaps + h @ b, mask, 1.0))
    np.testing.assert_allclose([early @ d, late @ d], [0.75 * (early @ d0), late @ d0], atol=1e-8)
    yield "H16.3", d
    for name, basis, a in (
        ("H16.1", unit(early)[:, None], 0.5),
        ("H16.2", np.linalg.qr(h[:, 0].T, mode="reduced")[0], 0.0),
    ):
        x = h + (a - 1) * ((h @ basis) @ basis.T)
        y = solve_prefix(x, gaps, mask, 1.0)
        yield name, y + (a - 1) * basis @ (basis.T @ y)


def development():
    plan = read(LIB / "unified-plan.json")
    frozen = read(LIB / "unified-weights.json")
    prior = read(LIB / "short-extension-v1.json")
    require(
        stamp(plan) == prior["parent"] == frozen["plan"] and stamp(frozen["configs"]) == prior["weights"],
        "Parent changed",
    )
    cache = CACHE / ("unified-" + stamp([plan, frozen["profile"]]))
    labels = read(cache / "labels.json")
    require(stamp(labels) == frozen["audit"]["labelDigest"], "Label mismatch")
    with np.load(cache / "dense.npz", allow_pickle=False) as dense:
        h, gaps = dense["h"], dense["gaps"]
    require(h.shape == (6, 513, 2048) and gaps.shape == (6, 513), "Wrong development set")
    original = read_row(GGUF, CLOSE)
    require(digest(original) == frozen["configs"][0]["row"], "Wrong original")
    c = decode(original).ravel()
    mask = prefix_signs(TARGETS, 513)
    require(prior["audit"]["H16"]["targets"] == TARGETS and np.count_nonzero(mask) == 2054, "Targets")
    d0 = solve_prefix(h, gaps, mask, 1.0)
    baseline = next(a for a in prior["configs"] if a["name"] == "H16")
    require(digest(encode((c + d0).reshape(-1, 32))) == baseline["row"], "H16 reproduction failed")
    return h, gaps, c, d0, mask, baseline, labels, plan["development"]["forced"]


def build():
    h, gaps, c, d0, mask, baseline, _, _ = development()
    rows, audit = {}, {}
    for name, delta in refinements(h, gaps, mask, d0):
        for factor in (1.0, 0.95, 1.05):
            row = encode((c + factor * delta).reshape(-1, 32))
            actual = decode(row).ravel() - c
            scores = gaps + h @ actual
            signed = (scores * mask)[mask != 0]
            require([first_hit(s) for s in scores] == TARGETS and np.all(signed > 0), name + " lost a prefix")
            if factor == 1.0:
                require(digest(row) == HASHES[name], name + " row mismatch: " + digest(row))
                audit[name] = {
                    "minMargin": round(float(signed.min()), 6),
                    "norm": round(float(np.linalg.norm(actual)), 6),
                    "constraints": len(signed),
                }
                rows[name] = row
    return rows, {
        "targets": TARGETS,
        "baseline": baseline["row"],
        "epsilon": 1.0,
        "earlySteps": 80,
        "checkedScales": [0.95, 1.0, 1.05],
        "development": audit,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", action="store_true")
    args = parser.parse_args()
    candidates, audit = build()
    print(audit, flush=True)
    if args.queue:
        from short_queue import register

        register("H16", candidates, INFO, audit, excluded=[30, 41], inspect=[54])
