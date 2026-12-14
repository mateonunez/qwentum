"""Compile typed directions from three pinned Compact rows, without code execution."""

import re

import numpy as np

from bench_row_material import _decode, _encode
from transfer import check, sha

INPUTS = {
    "C": (248069, "5adcb7dacb71f65ee75034a8df2201548c30b93cb935ad70a4c8b6e2908179c6"),
    "O": (248068, "bad74d8e28f432ac0c2acb3b6c93d0f4c66f9ab1b675e90c865ffa099064283a"),
    "E": (248046, "c518494ea4ea202a83dc4cb25a5187984b40734c4730e78937fd356887d080c1"),
}


def original_axes(original):
    from efficiency import read_row
    from run import GGUF

    axes = {}
    for symbol, (index, digest) in INPUTS.items():
        raw = read_row(GGUF, index)
        check(sha(raw) == digest and (symbol != "C" or raw == original), "axes")
        axes[symbol] = _decode(raw)
    return axes


def unit(x):
    length = float(np.linalg.norm(x))
    check(np.isfinite(length) and length > 1e-10, "direction")
    return x / length


def direction(formula, axes=None):
    """The same interpreter validates types with no private inputs during plan checks."""
    check(type(formula) is dict and set(formula) == {"tokens", "milliNorm"}, "formula")
    amount, tokens = formula["milliNorm"], formula["tokens"]
    check(type(amount) is int and 10 <= amount <= 420, "formula")
    check(type(tokens) is list and 1 <= len(tokens) <= 31, "formula")
    stack = []
    for key in tokens:
        check(type(key) is str, "formula")
        if key in INPUTS:
            stack.append((True, axes[key] if axes is not None else None))
            continue
        if re.fullmatch(r"[0-9](?:\.[0-9]{1,4})?", key):
            stack.append((False, float(key)))
            continue
        check(stack, "formula")
        vb, b = stack.pop()
        if key in ("neg", "unit", "roll", "tanh"):
            check(vb or key == "neg", "formula")
            if axes is not None:
                if key == "neg":
                    b = -b
                elif key == "unit":
                    b = unit(b)
                elif key == "roll":
                    b = np.roll(b, 1)
                else:
                    b = np.tanh(b)
            stack.append((vb, b))
            continue
        check(stack and key in ("+", "-", "*", "perp", "reflect"), "formula")
        va, a = stack.pop()
        check(key == "*" or (va == vb and (va or key in ("+", "-"))), "formula")
        result = None
        if axes is not None:
            if key == "*":
                result = a * b
            elif key == "+":
                result = a + b
            elif key == "-":
                result = a - b
            else:
                u = unit(b)
                result = a - (2 if key == "reflect" else 1) * (a @ u) * u
        stack.append((va or vb, result))
    check(len(stack) == 1 and stack[0][0], "formula")
    if axes is not None:
        return (amount / 1000) * unit(stack[0][1])


def build(formula, axes):
    delta = direction(formula, axes)
    # Identical energy before quantization, a single predeclared null direction.
    shuffled = np.random.default_rng(74112).permutation(delta)
    base = axes["C"]
    results = []
    for edit in (delta, shuffled):
        row = _encode(base + edit)
        decoded = _decode(row)
        check(np.isfinite(decoded).all() and np.linalg.norm(decoded - base) > 1e-10, "direction")
        results.append(row)
    check(results[0] != results[1], "duplicate")
    return results


def diagnostics(plan, rows):
    """Report only aggregate decoded changes. No model values leave the worker."""
    report = {}
    for entry in plan["entries"]:
        if "formula" not in entry:
            continue
        base = _decode(rows["Original"])
        for arm in (entry["id"], entry["control"]):
            delta = _decode(rows[arm]) - base
            report[arm] = {"norm": float(np.linalg.norm(delta)), "changed": int(np.count_nonzero(delta))}
    return report
