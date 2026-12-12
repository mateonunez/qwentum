"""Interference model development on local English items only."""

import json
import subprocess
import tempfile
from pathlib import Path
from datetime import datetime, timezone
import numpy as np
from run import (
    CACHE,
    ROOT,
    TOKENIZER,
    TEMPLATE,
    LETTERS,
    Tokenizer,
    patched,
    execute,
    digest,
    ENGINE,
    bf16,
)

LIB = ROOT / "benchmark"
OUT = LIB / "anchors.json"
ANCHORS = [0, 120, 240]
report = json.loads((ROOT / "public/benchmark-en.json").read_text())
raw = (ROOT / "public/qwen4.bf16").read_bytes()[:2097152]
tok = Tokenizer.from_file(str(TOKENIZER))
warm = tok.encode(TEMPLATE.format("Reply with just the letter A.")).ids
letter_ids = [tok.encode(c).ids for c in LETTERS]
assert all(len(a) == 1 for a in letter_ids)
ids = np.array(letter_ids).ravel()


def now():
    return datetime.now(timezone.utc).isoformat()


def save(path, data):
    tmp = CACHE / (path.name + ".part")
    tmp.write_text(json.dumps(data, allow_nan=False, indent=2) + "\n")
    tmp.replace(path)


def matrix(phi):
    if phi is None:
        return raw
    m = subprocess.check_output(["node", "benchmark/edit.mjs", str(phi)], cwd=ROOT)
    assert np.flatnonzero(np.any(bf16(m) != bf16(raw), axis=0)).tolist() == [233, 466]
    return m


def calibrate():
    CACHE.mkdir(exist_ok=True)
    prompts = [tok.encode(TEMPLATE.format(row["prompt"])).ids for row in report["rows"]]
    assert digest(json.dumps(prompts).encode()) == report["idsSha256"]
    assert (
        digest(raw) == report["originalSha256"] and digest(ENGINE.read_bytes()) == report["engineSha256"]
    )
    result = (
        json.loads(OUT.read_text())
        if OUT.exists()
        else dict(started=now(), idsSha256=report["idsSha256"], runs=[])
    )
    assert result["idsSha256"] == report["idsSha256"]
    for phi in ANCHORS[len(result["runs"]) :]:
        m = matrix(phi)
        with tempfile.TemporaryDirectory(dir=CACHE) as folder:
            path = Path(folder) / "arm.gguf"
            patched(path, m)
            logits, _, timing = execute(path, prompts, f"anchor-{phi}", warm)
            result["runs"].append(
                dict(
                    phi=phi,
                    finished=now(),
                    sha256=digest(m),
                    logits=logits[:, ids].tolist(),
                    timing=timing,
                )
            )
            save(OUT, result)


if __name__ == "__main__":
    calibrate()
