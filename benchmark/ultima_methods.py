"""Numerical tools for Ultima. No inference, model writes or automatic promotions."""

import numpy as np


def behavioral_folds(states, labels, questions, ridge):
    """H6. Compare class means and pooled Fisher directions on entire unseen questions.

    Use strict forced-close labels. Equalize question weights within each class.
    Invalid and unfinished outcomes stay in the audit, outside both class means.
    """
    x = np.asarray(states, dtype=float)
    y, groups = np.asarray(labels), np.asarray(questions)
    if x.ndim != 2 or y.shape != (len(x),) or groups.shape != y.shape or not np.isfinite(x).all():
        raise ValueError("Expected finite states and one label and question ID per state")
    if not np.isin(y, ["correct", "wrong", "unfinished", "invalid"]).all() or ridge <= 0:
        raise ValueError("Use strict labels and positive regularization")
    for question in np.unique(groups):
        held = groups == question
        yield question, held, grouped_directions(x[~held], y[~held], groups[~held], ridge)


def grouped_directions(x, y, groups, ridge):
    """Fit class centroids and Fisher on the supplied training groups only."""
    means, centered = [], []
    for label in ("correct", "wrong"):
        mask = y == label
        if not np.any(mask):
            raise ValueError(f"No {label} training outcomes")
        unique, ids, counts = np.unique(groups[mask], return_inverse=True, return_counts=True)
        weight = 1 / (len(unique) * counts[ids])
        mean = weight @ x[mask]
        means.append(mean)
        centered.append((x[mask] - mean) * np.sqrt(weight[:, None] / 2))
    d = means[0] - means[1]
    z = np.vstack(centered)
    # Woodbury form of (z.T @ z + ridge I)^-1 d, up to scale.
    f = d - z.T @ np.linalg.solve(z @ z.T + ridge * np.eye(len(z)), z @ d)
    directions = np.stack([d, f])
    norm = np.linalg.norm(directions, axis=1, keepdims=True)
    if np.any(norm < 1e-12):
        raise ValueError("No distinguishable direction in this fold")
    return directions / norm


def minimum_edit(states, margins, signs, epsilon, max_steps=2000):
    """H7.2. Solve min ||d||² / 2 subject to Gd ≥ b by dual coordinate ascent."""
    states = np.asarray(states, dtype=float)
    signs, margins = np.asarray(signs), np.asarray(margins)
    if states.ndim != 2 or margins.shape != (len(states),) or signs.shape != margins.shape:
        raise ValueError("Each state needs a margin and sign")
    if not len(states) or not np.isin(signs, [-1, 1]).all() or not epsilon > 0:
        raise ValueError("Use signed constraints with positive slack")
    g = states * signs[:, None]
    b = epsilon - signs * margins
    gram = g @ g.T
    if not np.isfinite(gram).all() or not np.isfinite(b).all() or np.any(gram.diagonal() <= 0):
        raise ValueError("Invalid state or margin")
    dual = np.zeros(len(b))
    for _ in range(max_steps):
        for i in range(len(b)):
            dual[i] = max(0, dual[i] + (b[i] - gram[i] @ dual) / gram[i, i])
        slack = gram @ dual - b
        if slack.min() >= -1e-9 and np.abs(dual * slack).sum() <= 1e-10:
            return g.T @ dual, np.flatnonzero(dual > 0)
    raise ValueError("No certified solution within the iteration limit")


def sensitivity(plus, minus, step):
    """H8. Symmetric changes to the same rank-one edit at a fixed prefix."""
    if step <= 0 or np.shape(plus) != np.shape(minus):
        raise ValueError("Match prefixes and use a positive step")
    return (np.asarray(plus) - np.asarray(minus)) / (2 * step)


def utility(audit, baseline, n, penalties):
    """H9. Rank eligible results only. The caller must enforce data and edit budgets."""
    if audit["passed"] is not True:
        return None
    if n <= 0 or len(penalties) != 3 or min(penalties) < 0:
        raise ValueError("Expected positive sample count and three nonnegative penalties")
    if any(sum(row["outcomes"].values()) != n for row in (audit, baseline)):
        raise ValueError("Compare only like-sized matched panels")
    cost = audit["tokens"] / baseline["tokens"]
    outcomes = audit["outcomes"]
    t, e, r = penalties
    return (
        outcomes.get("correct", 0) - e * outcomes.get("wrong", 0) - r * len(audit["losses"])
    ) / n - t * cost
