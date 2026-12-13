"""Static Q8 candidates derived only from the six development trajectories."""

from itertools import product

import numpy as np

from efficiency import CACHE, CLOSE, GGUF, decode, digest, encode, read_row
from phases import raw
from ultima_diagnostics import SLACK, first_correct, first_hit, prefix_signs, solve_prefix, spectra
from ultima_methods import grouped_directions
from unified import LIB, load, stamp
from unified_fit import layer39, normalized


def lexical_residual(centered, tokens, minimum=5):
    """Regress out the preceding token on the other questions. Preserve t=0."""
    out = centered.copy()
    coverage = []
    for i, trace in enumerate(centered):
        other = np.arange(len(centered)) != i
        history = tokens[other].ravel()
        examples = centered[other, 1:].reshape(len(history), -1)
        count = 0
        for token in np.unique(tokens[i]):
            matches = history == token
            if matches.sum() >= minimum:
                positions = np.flatnonzero(tokens[i] == token) + 1
                out[i, positions] = trace[positions] - examples[matches].mean(axis=0)
                count += len(positions)
        coverage.append(count)
    return out, coverage


def plane(signal, period):
    wave = np.exp(-2j * np.pi * np.arange(len(signal)) / period) @ signal
    q, r = np.linalg.qr(np.column_stack([wave.real, wave.imag]))
    return q * np.sign(np.diag(r))


def aligned(q, fisher):
    angle = np.deg2rad(np.arange(360))
    circle = np.stack([np.cos(angle), np.sin(angle)], axis=1)
    phase = int(np.argmax(circle @ (q.T @ fisher)))
    return q @ circle[phase], phase


def oriented(q, direction):
    a, b = q.T
    return normalized(b * (a @ direction) - a * (b @ direction))


def minimum_targets(h, gaps, labels, fixed, c):
    choices = [sorted({r['t'] for r in labels if r['question'] == i
                       and r['status'] == 'correct' and r['t'] in fixed}) or [None]
               for i in range(len(h))]
    best = None
    tested = feasible = 0
    for target in product(*choices):
        tested += 1
        mask = prefix_signs(target, gaps.shape[1])
        delta = solve_prefix(h, gaps, mask, epsilon=1.)
        row = encode((c + delta).reshape(-1, 32))
        actual = decode(row).ravel() - c
        margins = gaps + h @ actual
        if tuple(first_hit(x) for x in margins) != target:
            continue
        feasible += 1
        norm = float(np.linalg.norm(actual))
        if best is None or norm < best[0]:
            best = norm, row, list(target)
    if best is None:
        raise ValueError('No Q8 row met all six first-stop targets')
    return best[1], dict(tested=tested, feasible=feasible, targets=best[2], norm=round(best[0], 6))


def candidates(plan, frozen):
    report = load(LIB / 'ultima-diagnostics-v1.json')
    assert report['plan'] == stamp(plan) == frozen['plan']
    assert report['weights'] == stamp(frozen['configs'])
    specs = {s['name']: s for s in frozen['configs']}
    prefix = CACHE / ('unified-' + stamp([plan, frozen['profile']]))
    labels = load(prefix / 'labels.json')
    assert stamp(labels) == frozen['audit']['labelDigest'] == report['labelDigest']
    original = read_row(GGUF, CLOSE)
    assert digest(original) == specs['Original']['row'] and digest(raw) == specs['Original']['matrix']
    c = decode(original).ravel()
    with np.load(prefix / 'dense.npz', allow_pickle=False) as cache:
        h, gaps, seq = cache['h'], cache['gaps'], cache['seq']
    assert h.shape == (6, 513, 2048) and gaps.shape == seq.shape == h.shape[:2]
    fixed = plan['development']['forced']
    targets = first_correct(labels, fixed, len(h))
    assert targets == report['targets']
    edit = solve_prefix(h, gaps, prefix_signs(targets, gaps.shape[1]), SLACK)
    rows = {'H7.3': encode((c + edit).reshape(-1, 32))}
    audit = {'H7.3': dict(targets=targets, epsilon=SLACK)}
    assert [first_hit(x) for x in gaps + h @ (decode(rows['H7.3']).ravel() - c)] == targets
    rows['H16'], audit['H16'] = minimum_targets(h, gaps, labels, fixed, c)

    groups = np.array([r['question'] for r in labels])
    times = np.array([r['t'] for r in labels])
    _, fisher = grouped_directions(h[groups, times], np.array([r['status'] for r in labels]), groups, 0.01)
    strength = frozen['audit']['H12']['norm']

    def quantize(direction):
        return encode((c + strength * direction).reshape(-1, 32))

    x = h[:, :512]
    x = x - x.mean(axis=1, keepdims=True)
    peaks = spectra(h)
    assert peaks == report['spectra']
    q = plane(x.mean(axis=0), peaks['coherent']['period'])
    assert digest(quantize(aligned(q, fisher)[0])) == specs['H12']['row']
    power = peaks['power']['period']
    aligned_power, phase = aligned(plane(x.mean(axis=0), power), fisher)
    rows['H17'] = quantize(aligned_power)
    audit['H17'] = dict(period=power, phase=phase)
    direction = oriented(q, fisher)
    rng = np.random.default_rng(plan['seed'])
    random_q, _ = np.linalg.qr(rng.normal(size=q.shape))
    rows['H18+'] = quantize(direction)
    rows['H18-'] = quantize(-direction)
    rows['H18-R'] = quantize(oriented(random_q, fisher))
    audit['H18'] = dict(period=peaks['coherent']['period'], seed=plan['seed'])
    residual, coverage = lexical_residual(x, seq[:, :511])
    mean = residual.mean(axis=0)
    periods = np.arange(16, 129)
    waves = np.exp(-2j * np.pi * np.arange(512) / periods[:, None])
    peak = int(periods[np.linalg.norm(waves @ mean, axis=1).argmax()])
    clean, phase = aligned(plane(mean, peak), fisher)
    rows['H19'] = quantize(clean)
    audit['H19'] = dict(period=peak, phase=phase, minimum=5, coverage=coverage)
    # Complete the factorial with the exact layer edits and Q8 closing row.
    rows['H23'] = rows['H7.3']
    audit['H23'] = dict(factors=['Original', 'H8', 'H7.3', 'H23'], prefix=0)
    variants = []
    for name, row in rows.items():
        spec, matrix = {}, raw
        if name == 'H23':
            spec = specs['H8'].copy()
            matrix = layer39(frozen['audit']['H8']['39']['sign'])
            assert digest(matrix) == spec['matrix']
        spec.update(name=name, matrix=digest(matrix), row=digest(row))
        variants.append((spec, matrix, row))
    fingerprints = {(a['matrix'], a['row']) for a, _, _ in variants}
    assert len(fingerprints) == len(rows)
    assert fingerprints.isdisjoint((s['matrix'], s['row']) for s in specs.values())
    return variants, audit
