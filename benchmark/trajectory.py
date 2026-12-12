"""High-effort GPQA trajectories. Each probe replays one independently closed prefix."""

import fcntl
import json
import sys
import tempfile
from pathlib import Path

import numpy as np
from high import CLOSE, CONTEXT, OUT, PANEL, prepare
from margin_plan import weights
from phases import CACHE, LIB, ROOT, digest, execute, ids, now, patched, save, warm

GRID = [0, 64, 128, 256, 512, 1024]
ANGLES = [None, 294, 54, 174]
LIVE = ROOT / "public/trajectories.json"
LOCK = LIB / "trajectory-plan.json"


def measure(d, phi, matrix, prompts, keys, publish):
    index = len(d["arms"])
    arm = dict(phi=phi, sha256=digest(matrix), rows=[], started=now())
    d["arms"].append(arm)
    tag = f"trajectory-{index}"
    budgets = [8]
    memory = {}

    def requests():
        for i, prompt in enumerate(prompts):
            row = dict(points=[])
            arm["rows"].append(row)
            d["step"] = dict(item=i, generated=0, kind="generate")
            publish("running")
            budgets.append(GRID[-1])
            yield prompt
            suffix = memory.pop("prefix")
            for t in sorted(set(min(t, len(suffix)) for t in GRID)):
                d["step"] = dict(item=i, t=t, kind="probe")
                publish("running")
                budgets.append(1)
                yield prompt + suffix[:t] + [CLOSE]
            del suffix
            row["finished"] = now()
            publish("running")

    def progress(j, count):
        d["step"]["generated"] = count
        publish("running")

    def capture(j, generated, sample, eos, values):
        row = arm["rows"][-1]
        step = d["step"]
        if step["kind"] == "generate":
            closed = CLOSE in generated
            prefix = generated[: generated.index(CLOSE)] if closed else generated
            assert closed or len(prefix) == GRID[-1]
            memory["prefix"] = prefix
            row.update(natural=closed, end=len(prefix), generationMs=sample["totalMs"])
        else:
            y = keys[step["item"]]
            z = values[ids].astype("d")
            gaps = z[y] - np.delete(z, y)
            row["points"].append(
                dict(t=step["t"], gaps=gaps.tolist(), margin=float(gaps.min()), ms=sample["totalMs"])
            )
            print(tag, step["item"], step["t"], round(float(gaps.min()), 5), flush=True)
        publish("running")

    publish("starting")
    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        path = Path(folder) / "arm.gguf"
        patched(path, matrix)
        execute(
            path,
            requests(),
            tag,
            warm,
            context=CONTEXT,
            limit=budgets,
            on_generation=capture,
            on_progress=progress,
        )
        assert (
            "blk.39.ffn_down_shexp.weight is BF16 in the file: served as Q8_0"
            in (CACHE / (tag + ".log")).read_text()
        )
    assert len(arm["rows"]) == len(PANEL)
    arm["finished"] = now()
    d.pop("step", None)
    publish("running")


def run(verify):
    CACHE.mkdir(exist_ok=True)
    guard = (CACHE / "gpqa.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    banks, items, prompts = prepare()
    first = json.loads(OUT.read_text())
    assert first["items"] == items and first["promptSha256"] == digest(json.dumps(prompts).encode())
    keys = [banks[b][1][i - 1] for b, i in PANEL]
    protocol = dict(
        items=items,
        grid=GRID,
        anchors=ANGLES[1:],
        promptSha256=first["promptSha256"],
        source=digest(OUT.read_bytes()),
    )
    d = json.loads(LIVE.read_text()) if LIVE.exists() else dict(**protocol, arms=[], started=now())
    assert all(d[k] == v for k, v in protocol.items())
    if d["arms"] and not d["arms"][-1].get("finished"):
        d["arms"].pop()
        d.pop("step", None)
    angles = ANGLES
    if verify:
        from trajectory_plan import forecast

        assert len(d["arms"]) == 4
        plan = forecast(d)
        if not LOCK.exists():
            save(LOCK, dict(frozen=now(), **plan))
        frozen = json.loads(LOCK.read_text())
        assert all(frozen[k] == v for k, v in plan.items())
        d["forecast"] = frozen
        angles = [*ANGLES, frozen["selected"]]
    else:
        assert len(d["arms"]) < 4 and not LOCK.exists()

    def publish(status):
        d.update(updated=now(), status=status)
        save(LIVE, d)

    try:
        for i, phi in enumerate(angles):
            m = weights("base" if phi is None else "contrast", phi)
            if i < 2:
                assert digest(m) == first["arms"][i]["sha256"]
            if i == 4:
                assert digest(m) == d["forecast"]["sha256"]
            if i < len(d["arms"]):
                assert d["arms"][i]["sha256"] == digest(m) and d["arms"][i]["phi"] == phi
                continue
            measure(d, phi, m, prompts[1::2], keys, publish)
        publish("complete" if verify else "fitting")
    except BaseException:
        publish("interrupted")
        raise


if __name__ == "__main__":
    run("--verify" in sys.argv)
