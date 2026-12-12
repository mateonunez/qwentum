"""Small matched English GPQA experiment. Never persist generated reasoning."""

import json, re, tempfile, fcntl
from pathlib import Path
from phases import (
    LIB,
    ROOT,
    CACHE,
    ENGINE,
    TOKENIZER,
    TEMPLATE,
    tok,
    warm,
    ids,
    patched,
    execute,
    now,
    digest,
    save,
)
from gpqa import dataset, LETTERS
from margin_run import holdout
from margin_plan import weights

PANEL = [("main", 101), ("main", 69), ("diamond", 66), ("diamond", 115), ("main", 138), ("main", 85)]
CONTEXT = 6144
LIMIT = 4096
OUT = ROOT / "public/high.json"
CLOSE = 248069


def parse(tokens, effort):
    if effort == "high":
        if CLOSE not in tokens:
            return None, "unfinished"
        tokens = tokens[tokens.index(CLOSE) + 1 :]
    final = tok.decode(tokens, skip_special_tokens=True).strip()
    match = re.fullmatch(r"[\s*($\\\[\]{}]*(?:boxed\{)?([A-D])[\s*.$)\]{}!]*", final)
    if not match:
        match = re.match(r"^\s*\**([A-D])(?!\w)", final)
    return (match[1], "letter") if match else (None, "unparsed")


def prepare():
    banks = {"diamond": dataset(), "main": holdout()[:2]}
    previous = json.loads((LIB / "margin-scores.json").read_text())
    old = json.loads((LIB / "gpqa-scores.json").read_text())
    assert digest(ENGINE.read_bytes()) == old["setup"]["engineSha256"]
    assert (
        digest(TOKENIZER.read_bytes())
        == json.loads((ROOT / "public/benchmark-en.json").read_text())["tokenizerSha256"]
    )
    assert tok.encode("</think>").ids == [CLOSE]
    for k, (p, y) in banks.items():
        assert digest(json.dumps(p).encode()) == previous["setup"]["banks"][k]["ids"]
        assert digest(bytes(y)) == previous["setup"]["banks"][k]["targets"]
    t = TEMPLATE.replace("set to off.", "set to high.").removesuffix("</think>")
    records = []
    prompts = []
    for bank, n in PANEL:
        p, y = banks[bank]
        off = p[n - 1]
        msg = tok.decode(off, skip_special_tokens=False)
        pre, end = TEMPLATE.split("{}")
        assert msg.startswith(pre) and msg.endswith(end)
        user = msg[len(pre) : -len(end)]
        assert tok.encode(TEMPLATE.format(user)).ids == off
        high = tok.encode(t.format(user)).ids
        assert high[-1] == 248068 and len(high) + LIMIT <= CONTEXT
        prompts.extend([off, high])
        ref = [old["runs"][0], previous["runs"][0]] if bank == "diamond" else previous["runs"][3:5]
        records.append(
            dict(split=bank, id=n, input=len(off), immediate=[r["items"][n - 1]["correct"] for r in ref])
        )
    return banks, records, prompts


def run():
    CACHE.mkdir(exist_ok=True)
    guard = (CACHE / "gpqa.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    banks, records, prompts = prepare()
    assert not OUT.exists(), "Preserve the previous run"
    d = dict(
        started=now(),
        context=CONTEXT,
        budget=LIMIT,
        offBudget=32,
        items=records,
        arms=[],
        promptSha256=digest(json.dumps(prompts).encode()),
        status="starting",
    )

    def publish(status):
        d.update(updated=now(), status=status)
        save(OUT, d)

    publish("starting")
    try:
        frozen = json.loads((LIB / "margin-plan.json").read_text())["arms"]
        for i, spec in enumerate(frozen[3:5]):
            m = weights(spec["mode"], spec["phi"])
            assert digest(m) == spec["sha256"]
            arm = dict(sha256=digest(m), phi=spec["phi"], samples=[], tokens=0)
            d["arms"].append(arm)
            publish("starting")
            tag = f"high-{i}"

            def progress(j, count):
                arm["tokens"] = count
                publish("running")

            def capture(j, generated, sample, eos, values):
                bank, n = PANEL[j // 2]
                key = banks[bank][1][n - 1]
                effort = ["off", "high"][j % 2]
                answer, state = parse(generated, effort)
                result = dict(
                    effort=effort,
                    state=state,
                    correct=answer == LETTERS[key] if answer else None,
                    eos=eos,
                    elapsedMs=sample["totalMs"],
                    emitted=sample["emitted"],
                )
                if effort == "off":
                    result["immediate"] = int(values[ids].argmax()) == key
                    result["matchesPrior"] = result["immediate"] == records[j // 2]["immediate"][i]
                arm["samples"].append(result)
                arm["tokens"] = 0
                print(tag, j, effort, state, result["correct"], flush=True)
                publish("running")

            with tempfile.TemporaryDirectory(dir=CACHE) as folder:
                path = Path(folder) / "arm.gguf"
                patched(path, m)
                _, _, timing = execute(
                    path,
                    prompts,
                    tag,
                    warm,
                    context=CONTEXT,
                    limit=[8] + [32, LIMIT] * len(PANEL),
                    on_generation=capture,
                    on_progress=progress,
                )
                assert len(arm["samples"]) == len(prompts)
                assert (
                    "blk.39.ffn_down_shexp.weight is BF16 in the file: served as Q8_0"
                    in (CACHE / (tag + ".log")).read_text()
                )
                arm.update(readyMs=timing["readyMs"], finished=now())
        publish("complete")
    except BaseException:
        publish("interrupted")
        raise


if __name__ == "__main__":
    run()
