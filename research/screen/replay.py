"""Two development probes on archived traces. No engine, prompt export or worker access."""

import hashlib
import inspect
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from research.future_compile import dev, soft

DENSE = (
    ROOT
    / ".bench-cache/unified-c118a61078edc636b3ddadbed653fc375c470c7dcbe0630e9dc0708c0c7564a9/dense.npz"
)
TRAJECTORIES = ROOT / "public/trajectories.json"
STEP, BETA = 21.76278, 0.70782
QUESTIONS = [f"dev-{i + 1}" for i in range(6)]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def plan(name, goal, family, reference, control, ablation, method, parameter=None):
    source = Path(__file__).read_bytes()
    return {
        "id": name,
        "version": 1,
        "goal": goal,
        "family": family,
        "split": "development",
        "cost": "model",
        "supported": False,
        "setupMs": 0,
        "implementation": digest(
            inspect.getsource(method).encode()
            + json.dumps(parameter, allow_nan=False).encode()
        ),
        "protocol": digest(source + (ROOT / "research/future_compile.py").read_bytes()),
        "reference": reference,
        "control": control,
        "ablation": ablation,
        "questions": QUESTIONS,
        "fit": [],
    }


def suffix(tokens, positions, states):
    """Longest common suffix, breaking ties in favor of the most recent match."""

    def length(i):
        n = 1
        while i >= n and tokens[i - n] == tokens[-1 - n]:
            n += 1
        return n

    return max(reversed(positions), key=length)


def nearest(tokens, positions, states):
    return positions[np.argmax(states[positions] @ states[-1])]


def verify(tokens, states, picker):
    # The current serial step reveals tokens[t] and its pre-decision state.
    # An offer for t+1 is checked only after it has been frozen.
    t = rounds = offers = 0
    output = []
    while t < len(tokens):
        rounds += 1
        output.append(tokens[t])
        if picker and t + 1 < len(tokens):
            positions = np.flatnonzero(tokens[:t] == tokens[t])
            if len(positions):
                j = picker(tokens[: t + 1].copy(), positions.copy(), states[: t + 1])
                if j is None:
                    t += 1
                    continue
                offers += 1
                if not isinstance(j, (int, np.integer)) or j not in positions:
                    raise ValueError("Invalid source position")
                proposed = tokens[j + 1]
                if proposed == tokens[t + 1]:
                    output.append(proposed)
                    t += 1
        t += 1
    return {
        "status": "unfinished",
        "ms": (rounds + BETA * offers) * STEP,
        "reasoning": len(output),
        "emitted": len(output),
        "sequence": digest(np.asarray(output, dtype="<i8").tobytes()),
        "rounds": rounds,
        "offers": offers,
    }


def interfere(prefix, phase):
    probs = soft(prefix)
    angles = phase * (1 - probs / probs.max(axis=1, keepdims=True))
    power = np.abs((np.sqrt(probs) * np.exp(1j * angles)).sum(axis=0)) ** 2
    if power.sum() and power.max() / power.sum() >= 0.8:
        return int(power.argmax())
    return None


def exit_policy(z, trace, key, phase, method=interfere):
    """Only the scorer sees the answer key and the full original endpoint."""
    end = trace["end"]
    probes = 0
    choice = None
    if phase is not None:
        for i, point in enumerate(trace["points"][:4]):
            probes += point["ms"]
            choice = method(z[: i + 1].copy(), phase)
            if choice is not None:
                if not isinstance(choice, (int, np.integer)) or choice not in range(4):
                    raise ValueError("Invalid answer index")
                choice = int(choice)
                break
    early = choice is not None
    if early:
        t = point["t"]
    else:
        t = end
        probes += trace["points"][-1]["ms"]
        choice = int(z[-1].argmax())
    return {
        "status": "correct" if choice == key else "wrong",
        "choice": choice,
        "early": early,
        "ms": trace["generationMs"] * t / end + probes,
        "reasoning": t,
        "emitted": t + 1,
    }


def replay(geometry=None, phases=None):
    """Supply named causal methods. The two examples run only when no methods are supplied."""
    if geometry is None and phases is None:
        geometry = {"State-neighbor": nearest}
        phases = {"Phase-pi": (interfere, np.pi)}
    geometry = geometry or {}
    phases = phases or {}
    names = [*geometry, *phases]
    if not 1 <= len(names) <= 100 or len(set(names)) != len(names):
        raise ValueError("Expected 1–100 distinct hypotheses")
    if not __debug__:
        raise RuntimeError("Enable integrity assertions")
    h, z, _, keys, _ = dev()
    traces = next(
        a for a in json.loads(TRAJECTORIES.read_text())["arms"] if a["phi"] is None
    )["rows"]
    with np.load(DENSE, allow_pickle=False) as data:
        sequences = data["seq"]
    assert sequences.shape == (6, 513) and np.isfinite(h).all()
    states = h / np.linalg.norm(h, axis=-1, keepdims=True).clip(min=1e-12)
    states.setflags(write=False)
    trials = []
    if geometry:
        serial = [
            verify(seq[:512], x, None) for seq, x in zip(sequences, states, strict=True)
        ]
        baseline = [
            verify(seq[:512], x, suffix)
            for seq, x in zip(sequences, states, strict=True)
        ]
        for label, picker in geometry.items():
            rows = [
                {
                    "id": name,
                    "reference": serial[i],
                    "control": baseline[i],
                    "candidate": verify(sequences[i, :512], states[i], picker),
                }
                for i, name in enumerate(QUESTIONS)
            ]
            trials.append(
                {
                    "plan": plan(
                        label,
                        "exact",
                        "geometry",
                        "Serial",
                        "Suffix",
                        "no-geometry",
                        picker,
                    ),
                    "rows": rows,
                }
            )
    for label, (method, angle) in phases.items():
        rows = []
        for i, name in enumerate(QUESTIONS):
            inputs = (z[i], traces[i], keys[i])
            rows.append(
                {
                    "id": name,
                    "reference": exit_policy(*inputs, None),
                    "control": exit_policy(*inputs, 0, method),
                    "candidate": exit_policy(*inputs, angle, method),
                }
            )
        trials.append(
            {
                "plan": plan(
                    label,
                    "speed",
                    "phase",
                    "Forced-end",
                    "Phase-0",
                    "zero-phase",
                    method,
                    angle,
                ),
                "rows": rows,
            }
        )
    return trials


if __name__ == "__main__":
    print(json.dumps(replay(), allow_nan=False))
