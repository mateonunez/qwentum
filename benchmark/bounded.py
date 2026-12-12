"""Measure four-way forced choice after a bounded high-reasoning prefix."""

from pathlib import Path
import tempfile
import fcntl
import json
from time import sleep
import numpy as np
from phases import CACHE, ROOT, LIB, ids, digest, execute, now, patched, save, warm
from margin_plan import weights
from high import CLOSE, CONTEXT, PANEL, prepare, OUT

CAP = 1024
FILE = ROOT / "public/bounded.json"


def run():
    assert not FILE.exists()
    d = dict(status="queued", budget=CAP, updated=now(), arms=[])
    save(FILE, d)

    def publish(status):
        d.update(updated=now(), status=status)
        save(FILE, d)

    try:
        while True:
            first = json.loads(OUT.read_text())
            if first["status"] == "complete":
                break
            if first["status"] == "interrupted":
                raise RuntimeError("Primary run interrupted")
            sleep(3)
        guard = (CACHE / "gpqa.lock").open("a")
        fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
        banks, items, prompts = prepare()
        assert first["items"] == items and digest(json.dumps(prompts).encode()) == first["promptSha256"]
        d.update(started=now(), promptSha256=first["promptSha256"], source=digest(OUT.read_bytes()))
        plan = json.loads((LIB / "margin-plan.json").read_text())
        for i, spec in enumerate(plan["arms"][3:5]):
            m = weights(spec["mode"], spec["phi"])
            assert digest(m) == first["arms"][i]["sha256"] == spec["sha256"]
            arm = dict(samples=[], phi=spec["phi"], sha256=spec["sha256"], tokens=0)
            d["arms"].append(arm)
            publish("starting")
            tag = "bounded-" + str(i)
            # Supply the completed prefix only to the same arm. Keep it in memory only.
            seq = []
            for prompt in prompts[1::2]:
                seq.extend([prompt, []])

            def progress(j, count):
                arm["tokens"] = count
                publish("running")

            def capture(j, generated, sample, eos, values):
                bank, n = PANEL[j // 2]
                if j % 2 == 0:
                    closed = CLOSE in generated
                    prefix = generated[: generated.index(CLOSE)] if closed else generated
                    assert closed or len(prefix) == CAP
                    seq[j + 1].extend(seq[j] + prefix + [CLOSE])
                    arm["pending"] = dict(
                        natural=closed, reasoningTokens=len(prefix), generationMs=sample["totalMs"]
                    )
                    return
                seq[j].clear()
                y = banks[bank][1][n - 1]
                z = values[ids].astype("d")
                gap = float(z[y] - np.delete(z, y).max())
                assert gap != 0
                result = arm.pop("pending")
                result.update(correct=gap > 0, margin=gap, readoutMs=sample["totalMs"])
                arm["samples"].append(result)
                arm["tokens"] = 0
                print(tag, bank, n, gap > 0, result["reasoningTokens"], flush=True)
                publish("running")

            with tempfile.TemporaryDirectory(dir=CACHE) as folder:
                path = Path(folder) / "arm.gguf"
                patched(path, m)
                execute(
                    path,
                    seq,
                    tag,
                    warm,
                    context=CONTEXT,
                    limit=[8] + [CAP, 1] * len(PANEL),
                    on_generation=capture,
                    on_progress=progress,
                )
                assert len(arm["samples"]) == len(PANEL)
                assert (
                    "blk.39.ffn_down_shexp.weight is BF16 in the file: served as Q8_0"
                    in (CACHE / (tag + ".log")).read_text()
                )
                arm["finished"] = now()
        publish("complete")
    except BaseException:
        publish("interrupted")
        raise


if __name__ == "__main__":
    run()
