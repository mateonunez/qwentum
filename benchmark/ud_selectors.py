"""Partial H33 and H36 development replay. No verifier, evaluation prompts or score updates."""

import argparse
import json
from pathlib import Path

import numpy as np

import bench_metal as metal
import h33
from metal_gpqa import LETTERS, strict
from transfer import check, sha, stamp
from transfer_agent import CLOSE, EOS
from transfer_night import read
from ud_development import FIXED, POINTS, development, specification
from ud_rows import CACHE, OUTPUT, PROFILE, STRIDE, Codec


def proposals(choice, forced, native, trigger):
    """The selector sees an emitted choice and the prefix only. Never pass a key or label."""
    winner, second, memory = h33.candidates(forced)
    cheap = h33.candidates([*native, [int(i == choice) for i in range(4)]])[2]
    agrees = choice == winner
    led = any(z[memory] > z[winner] for z in forced[:-1])
    return {"H33.1": memory if agrees else None, "H33.3": memory if agrees and led else None,
            "H33.4": cheap, "H33-Top2": second if agrees else None,
            "H36": memory if trigger and agrees else None}


def signals(sample, logits, tokens):
    """Same two windows and four-token overlap as the archived H36 rule."""
    check(sample.shape == (64, 64) and logits.shape == (64, 4) and len(tokens) == 64, "Window mismatch")
    unit = sample / np.maximum(np.linalg.norm(sample, axis=1, keepdims=True), 1e-12)
    similarity = float(np.mean(np.sum(unit[:32] * unit[32:], axis=1)))
    grams = [{tuple(tokens[i:i+4]) for i in range(t, t+29)} for t in (0, 32)]
    centered = logits - logits.mean(axis=1, keepdims=True)
    shift = float(np.linalg.norm(centered[:32].mean(axis=0) - centered[32:].mean(axis=0)))
    return similarity, len(grams[0] & grams[1]), shift


def letter(tokens, tokenizer):
    """Only unambiguous single-letter completions are eligible, independent of the key."""
    ids = [int(x) for x in tokens if x >= 0]
    if not ids or ids[-1] not in EOS:
        return None
    for key in range(4):
        if strict(tokenizer, [CLOSE, *ids[:-1]], True, key) == "correct":
            return key
    return None


def audit(arrays, tok, weights):
    rng = np.random.default_rng(74112)
    sketch = rng.normal(size=(2048, 64)) / 8
    windows = []
    for i, h in enumerate(arrays["h"]):
        z, vectors = h @ weights.T, h @ sketch
        for t in FIXED:
            section = slice(t-64, t)
            signal = signals(vectors[section], z[section], arrays["seq"][i, section])
            choice = letter(arrays["branches"][i, POINTS.index(t)], tok)
            points = [j for j in h33.GRID if j < t]
            history = arrays["letters"][i, [POINTS.index(j) for j in [*points, t]]]
            windows.append((i, signal, choice, history.tolist(), z[points].tolist()))
    cosine, _, movement = np.median([w[1] for w in windows], axis=0).round(7)
    triggers = 0
    selected = []
    for i, (sim, shared, delta), choice, forced, native in windows:
        trigger = sim >= cosine and shared >= 1 and delta <= movement
        triggers += int(trigger)
        if choice is not None:
            selected.append((i, choice, proposals(choice, forced, native, trigger)))
    return selected, dict(positions=len(windows), eligible=len(selected), triggers=triggers,
                          cosine=float(cosine), movement=float(movement))


def count(selected, keys):
    """Only score coverage after freezing all proposed rivals. A hit does not imply a switch."""
    rows = {}
    for arm in ("H33.1", "H33.3", "H33.4", "H33-Top2", "H36"):
        proposed = [(i, base, by_arm[arm]) for i, base, by_arm in selected if by_arm[arm] is not None]
        rows[arm] = dict(proposed=len(proposed),
                         exposedCorrect=sum(base == keys[i] for i, base, _ in proposed),
                         reachableWrong=sum(rival == keys[i] != base for i, base, rival in proposed))
    return rows


def replay(digest):
    from tokenizers import Tokenizer
    spec = specification()
    check(stamp(spec) == digest, "Incorrect development identity")
    folder = CACHE / "development" / digest
    receipt = read(folder / "audit.json")
    check(read(folder / "plan.json") == spec and receipt["replayD1"] and receipt["plan"] == digest,
          "Development identity drift")
    path = folder / "observations.npz"
    check(metal.digest(path) == receipt["observations"], "Observation drift")
    tok = Tokenizer.from_file(str(metal.HOME / "tokenizer.json"))
    codec = Codec(CACHE / "codec")
    ids = [tok.encode(c).ids for c in LETTERS]
    check(all(len(x) == 1 for x in ids), "Need individual letters")
    with (metal.HOME / PROFILE["shards"][0]["file"]).open("rb") as f:
        rows = []
        for idx, in ids:
            f.seek(OUTPUT + idx * STRIDE)
            rows.append(f.read(STRIDE))
    weights = np.stack([codec.decode(w) for w in rows])
    with np.load(path, allow_pickle=False) as arrays:
        selected, info = audit({k: arrays[k] for k in ("h", "branches", "seq", "letters")}, tok, weights)
    _, keys = development(tok)
    return dict(schema="ud-selector-dev-v1", source=receipt["observations"], graded=False,
                code=stamp([sha(Path(p).read_bytes()) for p in (__file__, h33.__file__)]),
                head=sha(b"".join(rows)), **info, selected=stamp(selected), rows=count(selected, keys))


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--development", required=True)
    print(json.dumps(replay(cli.parse_args().development), indent=2))
