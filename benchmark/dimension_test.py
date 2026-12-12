"""H5. Test the 315-token direction against an equal-norm reflection through the minimum edit."""

import json
import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np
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
    evaluate,
    guard,
    now,
    patched,
    read_row,
    save,
)
from confirmation_followup import stamp, verify
from dimensions import PERIODS, TARGET, replay, solution
from efficiency import REPORT, decode, encode
from run import DIR, ENGINE, PLE
from spectral import CHECK, OPEN, N, output_basis

LOCK = LIB / "dimension-plan.json"
RUN = LIVE.with_name("dimension-test.json")
INFO = LIVE.with_name("dimension-fit.json")
WIDTH = 248320


def freeze():
    p, k = bank("0-12")
    records, raw = replay()
    assert records == json.loads((LIB / "dimensions.json").read_text())
    plan = {
        "period": 315,
        "screen": PERIODS,
        "budget": 1024,
        "prompts": digest(json.dumps(p).encode()),
        "targets": digest(bytes(k)),
        "control": configuration()[0],
        "anchors": [0, 686],
        "shifts": [-1, 2],
        "variants": [digest(raw[3, x]) for x in [315, "mirror"]],
        "analysis": "Development pilot E1-E12. Compare the 3D edit with a matched reflection. Use a separate dense pair only after recovering a validated Diamond 66 state sequence. No optimization on the pilot.",
    }
    if not LOCK.exists():
        save(LOCK, {"frozen": now(), **plan})
    locked = json.loads(LOCK.read_text())
    assert all(locked[key] == value for key, value in plan.items())
    return locked, p, k, raw


def dense(prompt):
    ref = json.loads(REPORT.read_text())["arms"][0]["rows"][2]
    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        root = Path(folder)
        target = root / "arm.gguf"
        patched(target, configuration()[1])
        logits = root / "positions"
        tokens = root / "input"
        tokens.write_text(",".join(map(str, prompt)))
        args = [
            ENGINE,
            "--pack",
            root / "pack",
            "--native",
            target,
            "--native-dense-gguf",
            target,
            "--ple-gguf",
            PLE,
            "--expert-profile",
            DIR / "profile.bin",
            "--expert-cache",
            "64",
            "--mmap-experts",
            "--prefill",
            "auto",
            "--max-context",
            str(CONTEXT),
            "--greedy",
            "--tokens-file",
            tokens,
            "--max-new",
            "1024",
            "--dump-logits",
            logits,
        ]
        env = {k: os.environ[k] for k in ("HOME", "TMPDIR", "PATH") if k in os.environ}
        env.update(
            STRATA_METAL_STREAM="0",
            STRATA_HC_Q8="0",
            STRATA_PREFILL_CPU_SHARE="0",
            STRATA_METAL_KEEPALIVE_MS="0",
        )
        with (CACHE / "confirm-dense.log").open("w") as log:
            result = subprocess.run(
                args, cwd=CACHE, env=env, stdout=subprocess.DEVNULL, stderr=log, timeout=600, check=False
            )
        assert result.returncode == 0 and logits.exists(), "position dump unavailable"
        size = logits.stat().st_size
        print("position bytes", size, flush=True)
        with logits.open("rb") as file:
            peek = file.read(100)
        offset = size % (4 * WIDTH)
        if offset < 256:
            matrix = np.memmap(
                logits, dtype="<f4", mode="r", offset=offset, shape=(size // (4 * WIDTH), WIDTH)
            )
        elif all(32 <= v < 127 or v in [9, 10, 13] for v in peek):
            # Convert one row at a time to bound memory use.
            array = root / "positions.f32"
            with logits.open("r") as lines, array.open("wb") as out:
                for line in lines:
                    values = np.fromstring(line, sep=" ", dtype=np.float32)
                    assert len(values) == WIDTH, "unsupported text layout"
                    values.tofile(out)
            matrix = np.memmap(array, dtype="<f4", mode="r").reshape(-1, WIDTH)
        else:
            raise ValueError("unrecognized position layout")
        anchors = [
            j
            for j in (0, len(prompt) - 1, len(prompt))
            if j + 686 < len(matrix) and abs(float(matrix[j, CLOSE]) - ref["start"]["close"]) < 1e-4
        ]
        assert len(anchors) == 1, "start logit mismatch"
        z = matrix[anchors[0] : anchors[0] + 687]
        assert np.isfinite(z).all() and np.flatnonzero(z.argmax(axis=1) == CLOSE).tolist() == [686], (
            "close mismatch"
        )
        assert digest(z[0, :CLOSE].tobytes() + z[0, CLOSE + 1 :].tobytes()) == ref["otherSha256"], (
            "first position hash mismatch"
        )
        w, check = output_basis()
        h = np.linalg.solve(w.T @ w, w.T @ z[:, :N].T).T
        other = z[:, 128000 : 128000 + CHECK]
        rel = np.linalg.norm(h @ check.T - other, axis=1) / np.linalg.norm(other, axis=1)
        close = decode(read_row(GGUF, CLOSE)).ravel()
        err = np.abs(h @ close - z[:, CLOSE])
        assert rel.max() < 0.02 and err.max() < 0.15, "reconstruction tolerance exceeded"
        units = h / np.linalg.norm(h, axis=1, keepdims=True)
        entropy = []
        for row in z:
            centered = row.astype(float) - float(row.max())
            weights = np.exp(centered)
            entropy.append(float(np.log(weights.sum()) - np.dot(weights, centered) / weights.sum()))
        save(
            LIB / "dimension-signals.json",
            {
                "close": z[:, CLOSE].tolist(),
                "opening": z[:, OPEN].tolist(),
                "entropy": entropy,
                "cosinePreviousToken": (units[1:] * units[:-1]).sum(axis=1).tolist(),
            },
        )
        return h, {"n": len(h), "maxRelativeError": float(rel.max()), "maxStopError": float(err.max())}


def run():
    plan, p, k, raw = freeze()
    if INFO.exists() and json.loads(INFO.read_text()).get("status") == "complete":
        return
    control, m, base = configuration()
    variants = [(control, m, base)]

    def add(name, row):
        variants.append(({"name": name, "matrix": control["matrix"], "row": digest(row)}, m, row))

    add("3D · 315", raw[3, 315])
    add("3D · mirror", raw[3, "mirror"])
    info = {"plan": stamp(plan), "status": "running", "arms": [], "phase": "state", "updated": now()}
    save(INFO, info)
    state = CACHE / "diamond66-h5.npz"
    try:
        if not state.exists():
            h, metrics = dense(bank("dev")[0][2])
            np.savez(state, h=h, metrics=json.dumps(metrics), parent=stamp(plan))
        with np.load(state) as f:
            assert str(f["parent"]) == stamp(plan)
            h = f["h"]
            info["dense"] = json.loads(str(f["metrics"]))
        times = np.arange(len(h))
        center = solution(h, times, None)
        selected = solution(h, times, 315)
        original = decode(base).ravel()
        pair = []
        for delta in [selected, 2 * center - selected]:
            assert np.allclose(h[[0, -1]] @ delta, TARGET)
            row = encode((original + delta).reshape(64, 32))
            actual = decode(row).ravel() - original
            pair.append(
                (row, {"norm": float(np.linalg.norm(actual)), "anchors": (h[[0, -1]] @ actual).tolist()})
            )
        info["dense"]["pair"] = [s for _, s in pair]
        add("2048 · 315", pair[0][0])
        add("2048 · mirror", pair[1][0])
    except (ValueError, AssertionError, subprocess.TimeoutExpired, np.linalg.LinAlgError) as e:
        print("Dense diagnostic unavailable", type(e).__name__, str(e)[:80], flush=True)
        info["dense"] = {"unavailable": True}
    spec = {
        "parent": stamp(plan),
        "ids": list(range(1, 13)),
        "budget": plan["budget"],
        "configs": [v[0] for v in variants],
    }
    info.update(phase="test", arms=spec["configs"], updated=now())
    save(INFO, info)
    try:
        evaluate(
            RUN,
            spec,
            p,
            k,
            [(list(range(12)), "02143" if len(variants) == 5 else "021")],
            "confirm-h5",
            variants.__getitem__,
        )
        measured = verify(spec, RUN, k)
        pilot = json.loads(REPORT.read_text())["arms"][-3]
        info["controlDifferences"] = [
            j + 1
            for j, (x, y) in enumerate(zip(measured["arms"][0]["rows"], pilot["rows"]))
            if any(x[key] != y[key] for key in ("status", "emitted", "reasoning"))
        ]
        info.update(status="complete", phase="done", updated=now())
        save(INFO, info)
    except BaseException:
        info.update(status="interrupted", updated=now())
        save(INFO, info)
        raise


if __name__ == "__main__":
    with guard():
        run()
