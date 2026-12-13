"""H21.1 exploratory screen on spectral replays alone. No inference and no live rows."""

import json
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SEED = 74112


def geometry(h):
    """Two preceding probe intervals per displacement, with no future states."""
    distance = np.linalg.norm(np.diff(h, axis=1), axis=-1)
    net = h[:, 2:] - h[:, :-2]
    length = np.linalg.norm(net, axis=-1)
    if np.any(length < 1e-10):
        raise ValueError('Undefined displacement angle')
    direct = length / (distance[:, 1:] + distance[:, :-1])
    direction = net / length[..., None]
    alignment = (direction[:, 2:] * direction[:, :-2]).sum(axis=-1)
    return np.stack([direct[:, 2:-1], alignment[:, :-1]], axis=-1)


def errors(x, y):
    """Each fold fits a fixed ridge model with training-only standardization."""
    mae = []
    for i in range(len(x)):
        train = np.arange(len(x)) != i
        a, b = x[train].reshape(-1, x.shape[-1]), y[train].ravel()
        center, scale = a.mean(axis=0), a.std(axis=0)
        z = (a - center) / scale
        w = np.linalg.solve(z.T @ z + np.eye(z.shape[1]), z.T @ (b - b.mean()))
        forecast = (x[i] - center) / scale @ w + b.mean()
        mae.append(np.abs(y[i] - forecast).mean())
    return np.array(mae)


def screen(h, margins, grid):
    # The first four probes form the history. The last is a target only.
    time = np.broadcast_to(grid, margins.shape)
    base = np.stack([margins[:, 4:-1], time[:, 4:-1], np.diff(time, axis=1)[:, 4:]], axis=-1)
    y = margins[:, 5:]
    motion = geometry(h)
    control = errors(base, y)
    model = errors(np.concatenate([base, motion], axis=-1), y)
    # Shuffle paired geometric features within each question, leaving labels and times intact.
    rng = np.random.default_rng(SEED)
    null = []
    for _ in range(99):
        perm = np.stack([rng.permutation(a) for a in motion])
        null.append(errors(np.concatenate([base, perm], axis=-1), y).mean())
    return dict(questions=len(h), transitions=y.size, baselineMAE=round(float(control.mean()), 5),
                geometryMAE=round(float(model.mean()), 5), wins=int((model < control).sum()),
                reductionPct=round(float(100 * (1 - model.mean() / control.mean())), 3),
                shuffledAtLeastAsGood=int((np.array(null) <= model.mean()).sum()), shuffles=len(null),
                previousTokenIds=False)


def build():
    plan = json.loads((HERE / 'unified-plan.json').read_text())
    signals = json.loads((HERE / 'spectral-signals.json').read_text())
    h, margins = [], []
    for i, trace in enumerate(signals['traces']):
        path = HERE.parent / '.bench-cache' / f"spectral-{plan['spectral']}-{i}.npz"
        with np.load(path, allow_pickle=False) as data:
            np.testing.assert_array_equal(trace['margins'], data['margins'])
            np.testing.assert_array_equal(trace['gaps'], data['gaps'])
            assert data['h'].shape == (len(signals['grid']), 2048)
            assert 'seq' not in data.files
            h.append(data['h'])
            margins.append(data['margins'])
    return {'spectral': plan['spectral'], **screen(np.stack(h), np.stack(margins), signals['grid'])}


if __name__ == '__main__':
    print(json.dumps(build(), indent=2, allow_nan=False))
