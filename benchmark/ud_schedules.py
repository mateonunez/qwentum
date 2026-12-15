"""Refit development-only first crossing experiments on UD. No holdout data or execution."""

from itertools import product
from math import prod

import numpy as np

from transfer import check
from ud_development import FIXED
from ultima_diagnostics import prefix_signs, solve_prefix


def unit(a):
    length = np.linalg.norm(a, axis=-1, keepdims=True)
    check(np.all(length > 1e-10), "Degenerate development direction")
    return a / length


def projection(h, g, signs, start, floor=None):
    if floor is None:
        effective = g
    else:
        bound = floor - signs * g
        need = np.maximum(1 - signs * g, np.maximum(bound / .95, bound / 1.05))
        effective = signs * (1 - need)
    return start + solve_prefix(h, effective + h @ start, signs, 1.)


def refinements(h, g, mask, d):
    early, late = h[:, :80].mean(axis=(0, 1)), h[:, 80:].mean(axis=(0, 1))
    v = unit(late)
    u = unit(early - v * (v @ early))
    b = v * (v @ d) + u * ((u @ d) - .25 * (early @ d) / (early @ u))

    def remove(x):
        return x - (x @ v)[..., None] * v - (x @ u)[..., None] * u

    balanced = b + remove(solve_prefix(remove(h), g + h @ b, mask, 1.))
    check(np.allclose([early @ balanced, late @ balanced], [.75 * (early @ d), late @ d]), "Late drift")
    yield "H16.3", balanced
    for name, space, scale in (("H16.1", unit(early)[:, None], .5),
                               ("H16.2", np.linalg.qr(h[:, 0].T, mode="reduced")[0], 0.)):
        x = h + (scale - 1) * ((h @ space) @ space.T)
        y = solve_prefix(x, g, mask, 1.)
        yield name, y + (scale - 1) * space @ (space.T @ y)


def directions(h, good):
    gain = good[:, :-1].astype(float) - good[:, 1:]
    now = np.stack([h[:, t - 16:t].mean(1) for t in FIXED[:-1]], axis=1)
    prev = np.stack([h[:, t - 32:t - 16].mean(1) for t in FIXED[:-1]], axis=1)

    def axis(z):
        return unit(np.einsum("ij,ijk->k", gain, z - z.mean(0)))

    u, v = axis(unit(now)), axis(unit(now - prev))
    return u, unit(u + unit(v - (v @ u) * u))


def limited(choices, cap):
    """Enumerate all schedules up to cap. Otherwise mark a bounded, evenly spaced screen."""
    size = prod(map(len, choices))
    if size <= cap:
        return list(product(*choices))
    keep = set(np.linspace(0, size - 1, cap, dtype=int))
    return [ts for j, ts in enumerate(product(*choices)) if j in keep]


def cost(ts):
    return sum(t if t is not None else 513 for t in ts)


def schedules(study, cap):
    h, g, good = study.h, study.gaps, study.good
    choices = [[t for t, ok in zip(FIXED, row, strict=True) if ok] or [None] for row in good]
    trials = limited(choices, cap)
    study.audit.update(space=prod(map(len, choices)), explored=len(trials))

    def signs(ts):
        return prefix_signs(ts, 513)

    def solve(ts):
        return solve_prefix(h, g, signs(ts), 1.)

    def eligible(d, ts, grid=(1.,)):
        rows, actual = study.quantize(np.array(grid)[:, None] * d)
        mask = signs(ts)
        signed = mask[..., None] * (g[..., None] + h @ actual.T)
        if signed[mask != 0].min() <= 0:
            return None
        i = list(grid).index(1.)
        return float(np.linalg.norm(actual[i])), rows[i], actual[i], float(signed[mask != 0].min())

    def register(name, d, ts, grid=(1.,), bound=np.inf):
        item = eligible(d, ts, grid)
        if item and item[0] <= bound:
            study.add(name, item[1], item[2], targets=list(ts), levels=len(grid), signedMinimum=item[3])
            return True
        return False

    primary = tuple(x[0] for x in choices)
    register("H7.3", solve_prefix(h, g, signs(primary), 1.05), primary)
    grid = np.linspace(.95, 1.05, 21)
    options = []
    for ts in trials:
        try:
            d = solve(ts)
            item = eligible(d, ts)
            if item:
                options.append((item[0], ts, d))
        except ValueError:
            continue
    study.audit["nominal"] = len(options)
    check(options, "No feasible nominal schedule")
    _, ts, d = min(options, key=lambda a: a[:2])
    register("H16", d, ts)
    base = study.delta["H16"]
    mask = signs(ts)
    edits = dict(refinements(h, g, mask, d))
    for name, edit in edits.items():
        register(name, edit, ts)
    d3 = edits["H16.3"]
    try:
        temporal = directions(h, good)
    except ValueError:
        temporal = []

    alternates = {}
    for q, times in enumerate(choices):
        for t in times:
            if t == ts[q]:
                continue
            alt = ts[:q] + (t,) + ts[q+1:]
            candidate = projection(h, g, signs(alt), d)
            item = eligible(candidate, alt, (.95, 1., 1.05))
            if item:
                name = "H25.3-E" if t < ts[q] else "H25.3-L"
                key = (float(np.linalg.norm(item[2] - base)), q, t)
                if name not in alternates or key < alternates[name][0]:
                    alternates[name] = (key, candidate, alt)
    for name, (_, candidate, alt) in alternates.items():
        register(name, candidate, alt, (.95, 1., 1.05))

    d29 = projection(h, g, mask, d3, 1.)
    check(register("H29", d29, ts, grid), "No robust reference")
    bound = float(np.linalg.norm(study.delta["H29"]))
    study.audit["bound"] = bound
    base16 = edits["H16.1"]
    for i, direction in enumerate(temporal):
        trial = projection(h, g, mask, base16 + .1*np.linalg.norm(base16)*direction)
        register("H16." + str(4+i), trial, ts, grid, bound)

    stable = np.all(good, axis=1)
    g37 = g.copy()
    solutions = []
    for t in FIXED:
        alt = tuple(min(x, t) if stable[i] and x is not None else x for i, x in enumerate(ts))
        if alt == ts:
            continue
        m = signs(alt)
        g37[:] = g
        g37[(m < 0) & (~stable[:, None])] += .1
        trial = projection(h, g37, m, d3 / 2)
        item = eligible(trial, alt, grid)
        if item and item[0] <= bound:
            solutions.append((cost(alt), item[0], alt, trial))
    if solutions:
        _, _, alt, trial = min(solutions, key=lambda x: x[:2])
        register("H37", trial, alt, grid)

    confirmed = []
    for times in choices:
        pairs = [b for a, b in zip(FIXED, FIXED[1:]) if a in times and b in times]
        confirmed.append(pairs or times)
    best = None
    for ts4 in sorted(limited(confirmed, cap), key=cost):
        if best and cost(ts4) > cost(best[0]):
            break
        try:
            cand = solve(ts4)
            valid = eligible(cand, ts4, grid)
            if valid and valid[0] <= bound and (best is None or valid[0] < best[1]):
                best = (ts4, valid[0], cand)
        except ValueError:
            continue
    if best:
        register("H31.4", best[2], best[0], grid, bound)

    for norm, times, x in sorted(options, key=lambda a: (cost(a[1]), a[0], a[1])):
        if norm <= bound and eligible(x, times, (.95, 1., 1.05)):
            break
    else:
        return
    check(register("H31", x, times, grid, bound), "Shortest schedule missed the grid")
    m = signs(times)
    for floor in (.55, .275, .1375, .06875):
        if register("H31.1", projection(h, g, m, x, floor), times, grid, bound):
            study.audit["floor"] = floor
            break
    for i, direction in enumerate(temporal):
        register("H31." + str(i+2), projection(h, g, m, x+.1*np.linalg.norm(x)*direction), times, grid, bound)
    if "H7.2" not in study.delta or "H7-3D" not in study.delta:
        return
    risk = h[:, 0] @ (study.delta["H7.2"] - x)
    z = np.tanh((risk - risk.mean()) / max(risk.std(), 1e-10))
    fast, slow = unit(study.delta["H7.2"]), unit(study.delta["H7-3D"])
    gate = np.linalg.lstsq(h[:, 0], z * (h[:, 0] @ ((slow-fast) / 2)), rcond=1e-10)[0]
    for name, scale in (("H38-C", 0), ("H38.1", 1), ("H38.2", -1)):
        start = x + .1 * np.linalg.norm(x) * unit((fast + slow) / 2 + scale * gate)
        register(name, projection(h, g, m, start, .55), times, grid, bound)
