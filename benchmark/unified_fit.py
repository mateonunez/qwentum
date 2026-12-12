"""Fit candidate weights only on development data, with private checkpoint storage."""

import struct
import tempfile
from pathlib import Path

import confirmation_blend
import dimensions
import h52
import h53
import numpy as np
import selective
import spectral
import ultima
from confirmation import (
    CACHE,
    CLOSE,
    CONTEXT,
    GGUF,
    LIB,
    LIVE,
    bank,
    configuration,
    digest,
    patched,
    read_row,
    save,
    warm,
)
from confirmation_followup import stamp
from efficiency import BLOCK, OPEN, decode, encode, strict
from phases import bf16, raw
from phases import matrix as rotation
from resource_budget import LIMITS, execute
from ultima_cycles import peak
from ultima_methods import (
    behavioral_folds,
    grouped_directions,
    minimum_edit,
    sensitivity,
    utility,
)

load = h52.load


def private_array(path, **entries):
    tmp = path.with_suffix(".part.npz")
    np.savez(tmp, **entries)
    tmp.replace(path)


def dense_states(prefix, prompts, progress):
    """Read 513 pre-decision states for each trajectory. Reserve 512 other logits for validation."""
    path = prefix / "dense.npz"
    n = 513
    size = len(prompts) * n
    if not path.exists():
        progress("states", 0, size)
        seq = [[] for _ in prompts]
        logits = np.empty((size, spectral.N + spectral.CHECK), dtype=np.float32)
        gaps, closes = np.empty(size), np.empty(size)
        ref = load(LIVE.with_name("efficiency.json"))["arms"][0]["rows"]
        cursor = {}

        def requests():
            for i, prompt in enumerate(prompts):
                for t in range(n):
                    cursor["start"] = t == 0
                    yield prompt + seq[i]

        def capture(j, z, _sample):
            i, t = divmod(j, n)
            token = int(z.argmax())
            assert token not in (248046, 248044, CLOSE)
            if t == 0:
                assert float(z[CLOSE]) == ref[i]["start"]["close"]
                assert digest(z[:CLOSE].tobytes() + z[CLOSE + 1 :].tobytes()) == ref[i]["otherSha256"]
            seq[i].append(token)
            logits[j, : spectral.N] = z[: spectral.N]
            logits[j, spectral.N :] = z[128000 : 128000 + spectral.CHECK]
            gaps[j], closes[j] = float(z[CLOSE]) - float(z[token]), z[CLOSE]
            if j % 32 == 0 or t == n - 1:
                progress("states", j + 1, size)

        with tempfile.TemporaryDirectory(dir=CACHE) as folder:
            target = Path(folder) / "arm.gguf"
            patched(target, raw)
            execute(
                target,
                requests(),
                "unified-states",
                None,
                context=CONTEXT,
                limit=1,
                on_sample=capture,
                replay_from=OPEN,
                replay_start=lambda: cursor["start"],
            )
        w, check = spectral.output_basis()
        h = np.linalg.solve(w.T @ w, w.T @ logits[:, : spectral.N].T).T
        other = logits[:, spectral.N :]
        relative = float(
            (np.linalg.norm(h @ check.T - other, axis=1) / np.linalg.norm(other, axis=1)).max()
        )
        error = float(np.abs(h @ decode(read_row(GGUF, CLOSE)).ravel() - closes).max())
        assert error <= 0.15 and relative <= 0.02
        private_array(
            path,
            h=h.reshape(len(prompts), n, -1),
            gaps=gaps.reshape(-1, n),
            seq=seq,
            error=error,
            relative=relative,
        )
    with np.load(path) as saved:
        assert saved["h"].shape == (6, n, 2048)
        return (
            saved["h"],
            saved["gaps"],
            saved["seq"].tolist(),
            {"relative": float(saved["relative"]), "stopError": float(saved["error"])},
        )


def forced_labels(prefix, prompts, keys, seq, gaps, times, progress):
    path = prefix / "labels.json"
    if path.exists():
        return load(path)
    positions = []
    for i, signal in enumerate(gaps):
        # Exclude the decision itself. Keep both extremes to check H11 against forced answers.
        peaks = {t: peak(signal[:t]) for t in range(80, 513, 4)}
        rates = {t: p["r"] for t, p in peaks.items() if p}
        high, low = max(rates, key=rates.get), min(rates, key=rates.get)
        assert high != low
        for t in sorted({*times, high, low}):
            positions.append(
                {
                    "question": i,
                    "t": t,
                    "rho": rates[t],
                    "lag": peaks[t]["lag"],
                    "extreme": "high" if t == high else "low" if t == low else None,
                }
            )
    progress("labels", 0, len(positions))
    offered = [prompts[r["question"]] + seq[r["question"]][: r["t"]] + [CLOSE] for r in positions]

    def capture(j, generated, _sample, eos, _z):
        item = positions[j]
        item["status"] = strict([CLOSE, *generated], eos, keys[item["question"]])
        progress("labels", j + 1, len(positions))

    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        target = Path(folder) / "arm.gguf"
        patched(target, raw)
        execute(target, offered, "unified-labels", warm, context=CONTEXT, limit=8, on_generation=capture)
    assert all("status" in r for r in positions)
    save(path, positions)
    return positions


def normalized(v):
    assert np.isfinite(v).all() and np.linalg.norm(v) > 1e-12
    return v / np.linalg.norm(v)


def discriminant_audit(x, labels, groups):
    totals = [0, 0]
    for _, held, vec in behavioral_folds(x, labels, groups, 0.01):
        projected = x[held] @ vec.T
        totals = (
            [
                hits
                + int(scores[labels[held] == "correct"].mean() > scores[labels[held] == "wrong"].mean())
                for hits, scores in zip(totals, projected.T, strict=True)
            ]
            if set(labels[held]) >= {"correct", "wrong"}
            else totals
        )
    return totals


def planes(h, direction, magnitude, seed):
    # Spectrum of the first 512 centered states, with no scored examples in the search.
    centered = h[:, :512] - h[:, :512].mean(axis=1, keepdims=True)
    t = np.arange(512)
    periods = np.arange(16, 129)
    waves = np.exp(-2j * np.pi * t[None, :] / periods[:, None])
    spectrum = waves @ centered.mean(axis=0)
    index = int(np.argmax(np.linalg.norm(spectrum, axis=1)))
    rng = np.random.default_rng(seed)
    perm = waves[index] @ np.stack([rng.permutation(a, axis=0) for a in centered]).mean(axis=0)
    samples = [spectrum[index], perm, rng.normal(size=2048) + 1j * rng.normal(size=2048)]
    angles = np.deg2rad(np.arange(360))
    circle = np.stack([np.cos(angles), np.sin(angles)], axis=1)
    edits, phases = [], []
    for wave in samples:
        plane = np.column_stack([wave.real, wave.imag])
        assert np.linalg.matrix_rank(plane) == 2
        q, r = np.linalg.qr(plane)
        q *= np.sign(np.diag(r))
        phase = int(np.argmax(circle @ (q.T @ direction)))
        edits.append(magnitude * q @ circle[phase])
        phases.append(phase)
    return edits, {"period": int(periods[index]), "phases": phases, "norm": float(magnitude)}


def train(h, gaps, labels, arms, seed):
    c, h1, _, minimum, _, mirror = [decode(a[2]).ravel() for a in arms]
    strength = float(np.linalg.norm(minimum - c))
    # Equal edit lengths for H6 and H11. H12 uses the same norm in all three planes.
    ids = np.array([r["question"] for r in labels])
    t = np.array([r["t"] for r in labels])
    statuses = np.array([r["status"] for r in labels])
    good = np.isin(statuses, ["correct", "wrong"])
    x, margins = h[ids, t], gaps[ids, t]
    centroid, fisher = grouped_directions(x, statuses, ids, 0.01)
    audit = {
        "labels": {k: int((statuses == k).sum()) for k in ("correct", "wrong", "invalid", "unfinished")},
        "H6": {
            "heldOutWins": discriminant_audit(x, statuses, ids),
            "mixedQuestions": sum(
                int(set(statuses[ids == i]) >= {"correct", "wrong"}) for i in np.unique(ids)
            ),
        },
    }
    signs = np.where(statuses[good] == "correct", 1, -1)
    edit, active = minimum_edit(x[good], margins[good], signs, 1.0, max_steps=15000)
    effective = decode(encode((c + edit).reshape(-1, 32))).ravel() - c
    actual = signs * (margins[good] + x[good] @ effective)
    audit["H72"] = {
        "constraints": len(actual),
        "active": len(active),
        "positive": int((actual > 0).sum()),
        "satisfied": int((actual >= 1.0).sum()),
        "worst": float(actual.min()),
    }
    # Positive labels for H11 denote local maxima of prior correlation. Utility is checked separately.
    extrema = np.array([r["extreme"] for r in labels])
    high, low = extrema == "high", extrema == "low"
    loop = np.where(high, "correct", np.where(low, "wrong", "invalid"))
    _, decoder = grouped_directions(x, loop, ids, 0.01)
    audit["H11"] = {
        "heldOutWins": discriminant_audit(x, loop, ids)[1],
        "timeWins": int((t[high] > t[low]).sum()),
        "gapWins": int((margins[high] > margins[low]).sum()),
        "highCorrect": int((statuses[high] == "correct").sum()),
        "lowCorrect": int((statuses[low] == "correct").sum()),
        "pairs": int(high.sum()),
    }
    edits, audit["H12"] = planes(h, fisher, strength, seed)
    # H9 gets one bounded update from H6-B toward the remaining signed constraints.
    start = strength * fisher
    correction, _ = minimum_edit(x[good], margins[good] + x[good] @ start, signs, 1.0, max_steps=15000)
    bound = float(np.linalg.norm(h1 - c))
    trial = start + correction
    trial *= min(1.0, bound / np.linalg.norm(trial))
    audit["H9"] = {"cap": bound, "norm": float(np.linalg.norm(trial)), "rounds": 1}
    coef = load(LIB / "ultima-cycles.json")["geometry"]["models"][-1]["coef"]
    geometry = np.array(coef) @ np.stack([h1 - c, mirror - c, minimum - c])
    deltas = {
        "H6-A": strength * centroid,
        "H6-B": strength * fisher,
        "H7-3D": geometry,
        "H7.2": edit,
        "H9": trial,
        "H11": strength * decoder,
        "H12": edits[0],
        "H12-S": edits[1],
        "H12-R": edits[2],
    }
    return {name: encode((c + delta).reshape(-1, 32)) for name, delta in deltas.items()}, audit


def layer38():
    with GGUF.open("rb") as f:
        header = f.read(11026432)
        name = b"blk.38.ffn_down_shexp.weight"
        assert header.count(name) == 1
        dims = struct.unpack_from("<IQQIQ", header, header.index(name) + len(name))
        assert dims[:4] == (2, 512, 2048, 8)
        offset = len(header) + dims[-1]
        f.seek(offset)
        return offset, f.read(2048 * 16 * BLOCK.itemsize)


def patch38(target, sign):
    # A single Q8 column is rank one. Retain the original scales and all unaffected codes.
    assert sign in (-1, 1) and target.is_relative_to(CACHE) and not target.samefile(GGUF)
    offset, source = layer38()
    blocks = np.frombuffer(source, dtype=BLOCK).copy().reshape(2048, 16)
    codes = blocks["q"][:, 233 // 32, 233 % 32]
    d = decode(configuration(a=0.5)[2]).ravel() - decode(configuration()[2]).ravel()
    codes[:] = np.clip(codes.astype(int) + sign * 4 * np.sign(d), -127, 127).astype(np.int8)
    data = blocks.tobytes()
    with target.open("r+b") as f:
        f.seek(offset)
        assert f.read(len(data)) == source and data != source
        f.seek(offset)
        f.write(data)
        f.seek(offset)
        assert f.read(len(data)) == data
    return digest(data)


def layer39(sign):
    a = bf16(raw)
    d = normalized(decode(configuration(a=0.5)[2]).ravel() - decode(configuration()[2]).ravel())
    a[:, 466] += sign * 0.1 * np.linalg.norm(a[:, 466]) * d
    data = (a.view("uint32") >> 16).astype("<u2").tobytes()
    assert np.flatnonzero(np.any(bf16(data) != bf16(raw), axis=0)).tolist() == [466]
    return data


def layer_fit(prefix, dev, progress):
    # Select each sign using only initial development margins. Both layers change in the final arm.
    path = prefix / "layers.json"
    if path.exists():
        return load(path)
    effects = {}
    index = 0
    for layer in (38, 39):
        rows = {}
        for sign in (-1, 1):
            progress("layers", index, 4)
            with tempfile.TemporaryDirectory(dir=CACHE) as folder:
                target = Path(folder) / "arm.gguf"
                patched(target, raw if layer == 38 else layer39(sign))
                key = patch38(target, sign) if layer == 38 else digest(layer39(sign))
                z, _, _ = execute(
                    target, dev, f"unified-layer-{layer}-{sign}", warm, context=CONTEXT, limit=1
                )
                gaps = z[:, CLOSE] - np.maximum(z[:, :CLOSE].max(axis=1), z[:, CLOSE + 1 :].max(axis=1))
                rows[sign] = (gaps, key)
            index += 1
            progress("layers", index, 4)
        delta = sensitivity(rows[1][0], rows[-1][0], 1.0)
        assert np.any(delta != 0), f"Layer {layer} has no measured effect"
        sign = -1 if delta.mean() > 0 else 1
        effects[str(layer)] = {"sign": sign, "hash": rows[sign][1], "sensitivity": delta.tolist()}
    save(path, effects)
    return effects


def select_once(prefix, proposal, criteria, progress):
    """H9 uses real strict generation on a disjoint development gate, never scored prompts."""
    path = prefix / "gate.json"
    if path.exists():
        result = load(path)
        assert result["proposal"] == digest(proposal)
        return result
    from unified import measure

    inputs = bank("0-4")
    data = {
        "name": "gate",
        "budget": 1024,
        "ids": [1, 2, 3, 4],
        "arms": [{"name": name, "rows": [None] * 4} for name in ("Original", "H9")],
    }
    for i, head in enumerate([configuration()[2], proposal]):
        variant = (
            {"name": data["arms"][i]["name"], "matrix": digest(raw), "row": digest(head)},
            raw,
            head,
        )
        measure(None, data, inputs, i, variant, None, calibration=progress)
    for left, right in zip(*(a["rows"] for a in data["arms"]), strict=True):
        assert left["others"] == right["others"]
    base, trial = h53.judge(data, criteria)
    score = utility(trial, base, 4, (0.1, 0.25, 1.0))
    ref = utility({**base, "passed": True}, base, 4, (0.1, 0.25, 1.0))
    result = {
        "proposal": digest(proposal),
        "selected": bool(score is not None and score > ref),
        "baseline": ref,
        "utility": score,
        "audit": trial,
    }
    save(path, result)
    return result


def spectral_rows(plan):
    report = load(spectral.PROGRESS)
    assert report["status"] == "complete" and report["plan"] == plan["spectral"]
    assert report["done"] == report["total"] == 216
    assert all(report[k] <= v for k, v in report["limits"].items())
    chunks = []
    for i in range(6):
        with np.load(CACHE / f"spectral-{report['plan']}-{i}.npz") as f:
            chunks.append([f[k] for k in ("h", "gaps", "margins")])
    fitted, *_ = spectral.fit(*(np.stack(a) for a in zip(*chunks, strict=True)))
    assert [a[0] for a in fitted] == report["configs"]
    return fitted[1:]


def established():
    base = h52.variants()
    c = decode(base[0][2]).ravel()
    variants = dict(zip(["Original", "H1", "H2", "Min", "H5-315", "H5-Mirror"], base, strict=True))
    variants.update(
        {
            "H3": confirmation_blend.variant(1),
            "H10": base[0],
            "Timer": base[0],
        }
    )

    historical = rotation(347)
    assert digest(historical) == load(LIVE.with_name("benchmark-en.json"))["editedSha256"]
    variants["347°"] = ({**base[0][0], "phi": 347, "matrix": digest(historical)}, historical, base[0][2])

    def head(name, encoded):
        variants[name] = ({"row": digest(encoded), "matrix": digest(raw)}, raw, encoded)

    head("Selective", selective.project()[1])
    head("H5-3D", dimensions.replay()[1][3, 315])
    protected, _ = h53.protected_rows()
    for v in protected[1:]:
        variants[v[0]["name"]] = v
    h1 = decode(base[1][2]).ravel()
    mirror = decode(base[5][2]).ravel()
    head("H7.1", encode((mirror + ultima.ALPHA * (h1 - c)).reshape(-1, 32)))
    assert variants["H7.1"][0]["row"] == load(ultima.PLAN)["candidate"]["row"]
    with np.load(CACHE / "diamond66-h5.npz") as f:
        states = f["h"][:135]
    margin = np.array(load(LIVE.with_name("dimension-probe.json"))["originalMargins"])[:135]
    delta, _ = minimum_edit(states, margin, np.r_[np.full(134, -1), 1], 1.0)
    head("H7.2-D66", encode((c + delta).reshape(-1, 32)))
    assert variants["H7.2-D66"][0]["row"] == load(LIB / "ultima-h72.json")["checks"][1]["row"]
    return variants, base


def fit_all(plan, progress):
    prefix = CACHE / ("unified-" + stamp([plan, LIMITS]))
    prefix.mkdir(exist_ok=True)
    progress("verify", 0, 1)
    variants, base = established()
    for v in spectral_rows(plan):
        variants[v[0]["name"]] = v
    progress("verify", 1, 1)
    _, dev, keys, _, _ = spectral.freeze()
    h, gaps, seq, quality = dense_states(prefix, dev, progress)
    labels = forced_labels(prefix, dev, keys, seq, gaps, plan["development"]["forced"], progress)
    progress("fit", 0, 1)
    edits, audit = train(h, gaps, labels, base, plan["seed"])
    audit.update(states=quality, labelDigest=stamp(labels))
    progress("fit", 1, 1)
    layers = layer_fit(prefix, dev, progress)
    audit["H8"] = layers
    matrix = layer39(layers["39"]["sign"])
    assert digest(matrix) == layers["39"]["hash"]
    variants["H8"] = (
        {
            "matrix": digest(matrix),
            "row": base[0][0]["row"],
            "sign38": layers["38"]["sign"],
            "layer38": layers["38"]["hash"],
        },
        matrix,
        base[0][2],
    )
    gate = select_once(prefix, edits["H9"], plan["criteria"], progress)
    audit["H9"].update(gate)
    for name, row in edits.items():
        spec = {"matrix": digest(raw), "row": digest(row)}
        if name == "H9" and not gate["selected"]:
            row = base[0][2]
            spec.update(row=digest(row), fallback=True)
        variants[name] = (spec, raw, row)
    assert set(variants) == set(plan["arms"])
    configs = []
    for name in plan["arms"]:
        spec, matrix, row = variants[name]
        assert spec["row"] == digest(row) and spec["matrix"] == digest(matrix)
        configs.append(({**spec, "name": name}, matrix, row))
    return configs, audit
