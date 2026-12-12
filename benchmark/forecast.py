"""Freeze the interference hypothesis before reading any GPQA scores."""

import json
import numpy as np
from phases import ANCHORS, OUT, ROOT, LETTERS, digest, matrix, report, save, now

LOCK = ROOT / "benchmark/forecast.json"


def forecast():
    a = json.loads(OUT.read_text())
    assert a["idsSha256"] == report["idsSha256"]
    assert [r["phi"] for r in a["runs"]] == ANCHORS
    for r in a["runs"]:
        assert digest(matrix(r["phi"])) == r["sha256"]
    y = [LETTERS.index(r["expected"]) for r in report["rows"]]

    def old(key):
        return np.log(np.array([r[key]["probabilities"] for r in report["rows"]]))

    def nll(z):
        return np.logaddexp.reduce(z, axis=-1) - z[..., np.arange(len(y)), y]

    def features(angles):
        t = np.deg2rad(angles)
        return np.column_stack((np.ones_like(t), np.cos(t), np.sin(t)))

    # Solve per question and letter. The softmax discards common logit offsets.
    z = np.array([r["logits"] for r in a["runs"]])
    coefs = np.linalg.solve(features(ANCHORS), z.reshape(3, -1))
    projected = (features(np.arange(360)) @ coefs).reshape(360, len(y), 4)
    assert np.allclose(projected[ANCHORS], z)
    baseline = nll(old("before"))
    gain = (baseline - nll(projected)).mean(axis=1)
    first = int(gain.argmax())
    distance = np.abs(np.arange(360) - first)
    second = int(np.where(np.minimum(distance, 360 - distance) >= 45, gain, -np.inf).argmax())
    chosen = list(dict.fromkeys([first, second, int(gain.argmin())]))
    return dict(
        anchors=ANCHORS,
        devIdsSha256=a["idsSha256"],
        anchorFileSha256=digest(OUT.read_bytes()),
        predictedGain=gain.tolist(),
        developmentLoss=float(baseline.mean()),
        observed347=float(np.mean(baseline - nll(old("after")))),
        selected=chosen,
        rule="Minimum predicted conditional loss, runner-up at least 45 degrees away, maximum loss control",
        primary="Mean original minus edited conditional A-D first-token NLL in nats",
        secondary="Accuracy of the highest first-token logit among A-D",
    )


def freeze():
    f = forecast()
    if not LOCK.exists():
        save(LOCK, dict(frozen=now(), **f))
    saved = json.loads(LOCK.read_text())
    assert all(f[k] == saved[k] for k in f), "Forecast inputs have changed"
    return saved


if __name__ == "__main__":
    f = freeze()
    print(f["selected"], [f["predictedGain"][i] for i in f["selected"]])
