"""Predict per-question decision boundaries before new inference."""

import json
import subprocess
import numpy as np
from phases import LIB, ROOT, CACHE, digest, save, now, raw, matrix, bf16
from gpqa import dataset, CHECKSUM

PLAN = LIB / "margin-plan.json"
SOURCE = LIB / "gpqa-scores.json"
MAIN = "acdeeac8f622267f2cd727d7d474202ea08dec80f7d3c3593b3ef8644f19b8e3"


def weights(mode, phi):
    if mode == "rotation":
        return matrix(phi)
    if mode == "base":
        return raw
    assert mode == "contrast"
    v = subprocess.check_output(["node", "benchmark/contrast.mjs", str(phi)], cwd=ROOT)
    assert np.flatnonzero(np.any(bf16(v) != bf16(raw), axis=0)).tolist() == [233, 466]
    return v


def margins(z, y):
    correct = z[..., np.arange(len(y)), y]
    other = np.where(np.eye(4)[y], -np.inf, z).max(axis=-1)
    return correct - other


def compute():
    prompts, y = dataset()
    data = json.loads(SOURCE.read_text())
    assert digest(json.dumps(prompts).encode()) == data["setup"]["idsSha256"]
    assert digest(bytes(y)) == data["setup"]["targetsSha256"]
    runs = data["runs"]
    phases = [r["phi"] for r in runs]
    assert phases == [None, 152, 197, 332]
    z = np.array([[a["logits"] for a in b["items"]] for b in runs])
    base = margins(z[0], y)
    assert np.all(base != 0)

    def basis(t):
        a = np.radians(t)
        return np.column_stack((np.ones_like(a), np.cos(a), np.sin(a)))

    fitted = basis(np.arange(360)) @ np.linalg.solve(basis(phases[1:]), z[1:].reshape(3, -1))
    rotation = fitted.reshape(360, len(y), 4)
    assert np.allclose(rotation[phases[1:]], z[1:])
    # The difference of antipodal outputs cancels the phase-independent component.
    contrast = z[0] + (rotation - np.roll(rotation, 180, axis=0))
    curves = {}
    for name, pred in [("rotation", rotation), ("contrast", contrast)]:
        m = margins(pred, y)
        safe = m[:, base > 0].min(axis=1)
        rescue = m[:, base < 0].max(axis=1)
        wins = ((base < 0) & (m > 0)).sum(axis=1)
        losses = ((base > 0) & (m <= 0)).sum(axis=1)
        curves[name] = dict(
            safety=safe.tolist(),
            rescue=rescue.tolist(),
            wins=wins.tolist(),
            losses=losses.tolist(),
            crossing=[
                dict(id=j + 1, original=float(base[j]), values=m[:, j].tolist())
                for j in range(len(y))
                if np.any((m[:, j] > 0) != (base[j] > 0))
            ],
        )
    feasible = np.flatnonzero((losses == 0) & (wins > 0))
    top = feasible[wins[feasible] == wins[feasible].max()]
    primary = int(top[np.minimum(safe, rescue)[top].argmax()])
    secondary = int(top[rescue[top].argmax()])
    arms = []
    for mode, phi, split in [
        ("contrast", primary, "diamond"),
        ("contrast", secondary, "diamond"),
        ("rotation", secondary, "diamond"),
        ("base", None, "main"),
        ("contrast", primary, "main"),
    ]:
        v = weights(mode, phi)
        arms.append(
            dict(
                mode=mode,
                phi=phi,
                split=split,
                sha256=digest(v),
                changed=int(np.count_nonzero(bf16(v) != bf16(raw))),
                energyRatio=float(
                    np.square(bf16(v)[:, [233, 466]].astype(float)).sum()
                    / np.square(bf16(raw)[:, [233, 466]].astype(float)).sum()
                ),
            )
        )
    return dict(
        source=digest(SOURCE.read_bytes()),
        csv=[CHECKSUM, MAIN],
        anchors=phases[1:],
        curves=curves,
        arms=arms,
        primary=primary,
        secondary=secondary,
        rule="At least one correction and zero regressions on Main outside Diamond at the locked primary phase.",
    )


def freeze():
    CACHE.mkdir(exist_ok=True)
    data = compute()
    if not PLAN.exists():
        save(PLAN, dict(frozen=now(), **data))
    frozen = json.loads(PLAN.read_text())
    assert all(frozen[k] == v for k, v in data.items())
    return frozen


if __name__ == "__main__":
    f = freeze()
    print(f["arms"])
