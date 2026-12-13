"""Frozen H33 decoder supplement. One physical replay, five separately costed policies."""

import tempfile
from pathlib import Path
from time import perf_counter

import h33
import long_extension
import short_queue
import unified as u
from efficiency import strict
from phases import ids, tok
from resource_budget import LIMITS, budget
from short_coupling import require

PLAN = u.LIB / "h33-plan-v1.json"
REPORT = u.REPORT.with_name("dimension-h33-v1.json")
BASE = "H16.3"
NAMES = ["H33.1", "H33.3", "H33.4", "H33-Top2", "H33-Review"]
RESERVE = 128
SLOTS = [tok.encode(x).ids for x in "12"]
assert all(len(x) == 1 for x in SLOTS)
PAIR = (
    "\nRecheck the reasoning above. Which of these two answer options is better?\n"
    "1) {a}\n2) {b}\nReply with the number 1 or 2 only.\nAnswer: "
)
REVIEW = "\nWait, independently check the calculation and alternatives once more before answering.\n"


def prepare(plan, parent, tasks, job):
    """Call under the common lock, after the 50-version integrity check."""
    spec, extension, variants = job
    require(
        u.load(short_queue.SEALED)
        == {"accepted": spec["batches"], "checkpoint": u.stamp(parent["panels"][0]["arms"])},
        "Unsealed Short roster",
    )
    variant = next(v for v in variants if v[0]["name"] == BASE)
    cfg = variant[0]
    require(
        cfg["row"] == "b4404832798eb7723128c9fd125fdc653794b3ac5a1dd95fd052c2c63b1db046"
        and cfg["matrix"] == u.load(u.FREEZE)["configs"][0]["matrix"],
        "Changed H16.3",
    )
    design = dict(
        version=1,
        parent=parent["plan"],
        weights=parent["weights"],
        longExtension=u.stamp(spec),
        shortRows=spec["shortRows"],
        profile=LIMITS,
        arms=NAMES,
        lanes=plan["lanes"][:2],
        reference=BASE,
        row=cfg["row"],
        matrix=cfg["matrix"],
        reserve=RESERVE,
        history=h33.GRID,
        pair=PAIR,
        review=REVIEW,
        letters=ids.tolist(),
        slots=SLOTS,
        stopBefore="math",
        rule="Strict natural answer, switch on two positive slot margins only. "
        "H33.3 also requires a previous lead. H33.4 uses native history. "
        "Review needs a second valid generation or retains the first.",
        order=["short-h33", "long-core", "long-extension", "long-h33"],
    )
    u.ultima.freeze(PLAN, design)
    state = u.initial(design)
    state.update(
        parent=parent["plan"],
        weights=parent["weights"],
        profile=LIMITS,
        shortRows=spec["shortRows"],
        stage="short",
        reference=BASE,
    )
    if REPORT.exists():
        saved = u.load(REPORT)
        u.check_state(design, saved)
        require(
            all(saved[k] == state[k] for k in ("parent", "weights", "profile", "shortRows", "reference")),
            "Different H33 checkpoint",
        )
        state = saved
    else:
        require(not any(any(a["rows"]) for a in parent["panels"][1]["arms"]), "Long already scored")
        u.save(REPORT, state)
    if state["panels"][0]["status"] != "complete":
        require(
            not any(
                any(a["rows"]) for p in (parent["panels"][1], extension["panels"][0]) for a in p["arms"]
            ),
            "Cannot insert Short after Long",
        )
    if any(any(a["rows"]) for a in state["panels"][1]["arms"]):
        require(extension["status"] == "complete", "Early Long supplement")

    def run(index):
        panel = state["panels"][index]
        if index:
            require(
                state["panels"][0]["status"]
                == extension["status"]
                == parent["panels"][1]["status"]
                == "complete",
                "Incomplete GPQA prerequisites",
            )
        source = extension if index else u.load(short_queue.REPORT)
        baseline = next(a["rows"] for a in source["panels"][0]["arms"] if a["name"] == BASE)
        require(len(baseline) == panel["n"] and all(baseline), "Missing H16.3 answers")
        require(panel.get("anchor", u.stamp(baseline)) == u.stamp(baseline), "Changed H16.3 answers")
        panel["anchor"] = u.stamp(baseline)
        validate(panel, baseline, tasks[index][1])
        if panel["status"] != "complete":
            run_panel(state, panel, baseline, variant, tasks[index])
        validate(panel, baseline, tasks[index][1])
        require(panel["status"] == "complete", "H33 unfinished")

    return run


def validate(panel, baseline, keys):
    for i, original in enumerate(baseline):
        rows = [a["rows"][i] for a in panel["arms"]]
        if not any(rows) and panel["status"] != "complete":
            continue
        require(all(rows), "Partial H33 block")
        for r in rows:
            require(
                r["sequence"] == original["sequence"]
                and r["others"] == original["others"]
                and r["baseChoice"] == original["choice"]
                and r["baseStatus"] == original["status"]
                and r["emitted"] == original["emitted"] + r["extraTokens"] <= panel["budget"]
                and 0 <= r["extraTokens"] <= RESERVE
                and 0 <= r["reasoning"] <= r["emitted"]
                and 0 < r["firstMs"] <= r["ms"],
                "H33 replay, cost or identity mismatch",
            )
            if not eligible(original, panel["budget"]):
                require(
                    r["choice"] == original["choice"]
                    and r["status"] == original["status"]
                    and r["extraTokens"] == 0,
                    "Ineligible branch",
                )
            else:
                require(
                    r["choice"] in range(4)
                    and r["status"] == ("correct" if r["choice"] == keys[i] else "wrong"),
                    "Bad decision grade",
                )


def eligible(row, cap):
    return row["choice"] is not None and row["emitted"] <= cap - RESERVE


def policies(choice, forced, native):
    """Return pairs requiring independent checks. No target, outcome or question ID is available."""
    winner, second, rival = h33.candidates(forced)
    cheap = h33.candidates([*native, [int(i == choice) for i in range(4)]])[2] if native else None
    agrees = choice == winner
    led = any(z[rival] > z[winner] for z in forced[:-1])
    return dict(winner=winner, second=second, rival=rival, cheap=cheap, led=led), [
        rival if agrees else None,
        rival if agrees and led else None,
        cheap,
        second if agrees else None,
        None,
    ]


def clock():
    return (budget.active_clock(), perf_counter(), budget.paused, budget.telemetry)


def decision(row, choice, requests, reasoning=0, **info):
    result = dict(
        row,
        baseChoice=row["choice"],
        baseStatus=row["status"],
        choice=choice,
        extraTokens=sum(x["emitted"] for x in requests),
        extraInput=sum(x["inputTokens"] for x in requests),
        requests=len(requests),
        **info,
    )
    for k in ("ms", "wallMs", "pauseMs", "monitorMs"):
        result[k] += sum(x[k] for x in requests)
    result["reasoning"] += reasoning
    result["emitted"] += result["extraTokens"]
    return result


def branch(prompt, seq, row, native, cap):
    """Each yield requests an uncached prefill. Share identical reads but charge each policy in full."""
    choice = row["choice"]
    if not eligible(row, cap):
        return [decision(row, choice, [], eligible=False) for _ in NAMES]
    t = row["reasoning"]
    prefix = prompt + seq[:t]
    points = sorted({x for x in h33.GRID if x < t} | {t})
    reads = []
    for step in points:
        reads.append((yield prompt + seq[:step] + [u.CLOSE], 1))
    forced = [x["letters"] for x in reads]
    history = [native[x] for x in points[:-1]]
    info, challengers = policies(choice, forced, history)
    info.update(
        checkpoints=points,
        nativeMatches=sum(
            max(range(4), key=a.__getitem__) == max(range(4), key=b.__getitem__)
            for a, b in zip(history, forced[:-1], strict=True)
        ),
    )
    checks = {}
    for rival in dict.fromkeys(challengers):
        if rival is None:
            continue
        checks[rival] = []
        for a, b in ((choice, rival), (rival, choice)):
            suffix = tok.encode(PAIR.format(a="ABCD"[a], b="ABCD"[b])).ids
            checks[rival].append((yield prefix + [u.CLOSE] + suffix, 1))
    outputs = []
    for j, rival in enumerate(challengers[:-1]):
        costs = [reads, reads, [], reads[-1:]][j]
        proof = dict(answer=choice)
        if rival is not None:
            proof = h33.verify(choice, rival, *(x["slots"] for x in checks[rival]))
            costs = costs + checks[rival]
        outputs.append(
            decision(row, proof["answer"], costs, eligible=True, challenger=rival, verification=proof)
        )
    review = yield prefix + tok.encode(REVIEW).ids, RESERVE
    answer = review["tokens"]
    alt = next((k for k in range(4) if strict(answer, review["eos"], k) == "correct"), None)
    outputs.append(
        decision(
            row,
            alt if alt is not None else choice,
            [review],
            answer.index(u.CLOSE) if u.CLOSE in answer else len(answer),
            eligible=True,
            reviewChoice=alt,
        )
    )
    outputs[0].update(
        memory=info,
        physicalRequests=len(reads) + 2 * len(checks) + 1,
        physicalExtraTokens=len(reads) + 2 * len(checks) + review["emitted"],
    )
    return outputs


def probe(panel, prompts, keys, traces, variant, publish):
    limits, reply = [], {}

    def capture(_, tokens, sample, eos, values):
        reply["answer"] = dict(
            tokens=tokens,
            eos=eos,
            letters=values[ids].tolist(),
            slots=values[[s[0] for s in SLOTS]].tolist(),
            emitted=sample["emitted"],
            inputTokens=sample["inputTokens"],
        )

    def requests():
        for i, (seq, native, row) in traces.items():
            publish(item=i, generated=row["emitted"], phase="verify")
            routine = branch(prompts[i], seq, row, native, panel["budget"])
            result = None
            while True:
                try:
                    query, limit = routine.send(result)
                except StopIteration as done:
                    outputs = done.value
                    break
                limits.append(limit)
                start = clock()
                yield query
                result = reply.pop("answer")
                result.update(
                    {
                        k: 1000 * (x - y)
                        for k, x, y in zip(
                            ("ms", "wallMs", "pauseMs", "monitorMs"), clock(), start, strict=True
                        )
                    }
                )
            # Scoring is downstream of all five decisions, including the review.
            for arm, out in zip(panel["arms"], outputs, strict=True):
                if out["choice"] is not None:
                    out["status"] = "correct" if out["choice"] == keys[i] else "wrong"
                if out["eligible"]:
                    require(out["extraTokens"] <= RESERVE, "Exceeded reserve")
                arm["rows"][i] = out
            print("H33", panel["name"], panel["ids"][i], [o["status"] for o in outputs], flush=True)
            publish()

    spec, matrix, head = variant
    with tempfile.TemporaryDirectory(dir=u.CACHE) as folder:
        path = Path(folder) / "probe.gguf"
        u.patched(path, matrix)
        u.patch_head(path, head)
        assert u.digest(u.read_row(path, u.CLOSE)) == spec["row"]
        if any(eligible(row, panel["budget"]) for _, _, row in traces.values()):
            u.execute(
                path,
                requests(),
                "h33-checks-" + panel["name"],
                None,
                context=u.CONTEXT,
                limit=limits,
                on_generation=capture,
            )
        else:
            require(next(requests(), None) is None, "Unexpected branch request")


def run_panel(state, panel, baseline, variant, inputs, *, on_update=None):
    old = budget.observer
    state.pop("error", None)

    def publish(*_, **updates):
        panel.update(updated=u.now(), **updates)
        state.update(stage=panel["name"], updated=u.now(), resources=budget.snapshot())
        if on_update is None:
            u.save(REPORT, state)
        else:
            on_update(panel)

    try:
        budget.observer = publish
        state["status"] = "running"
        pending = [i for i, r in enumerate(panel["arms"][0]["rows"]) if not r]
        if pending:
            publish(status="running", phase="replay", active=0, item=pending[0], generated=0)
            traces = {i: ([], {}, {}) for i in pending}
            copy = dict(
                panel,
                logName="h33-" + panel["name"],
                previewName=NAMES[0],
                arms=[dict(name=BASE, rows=list(panel["arms"][0]["rows"]))],
            )

            def observe(i, step, values, token):
                seq, native, _ = traces[i]
                if step in h33.GRID:
                    native[step] = values[ids].tolist()
                seq.append(token)

            def progress(*_):
                i = copy["item"]
                row = copy["arms"][0]["rows"][i]
                if row:
                    require(
                        all(
                            row.get(k) == baseline[i].get(k)
                            for k in (
                                "sequence",
                                "others",
                                "stopLogit",
                                "emitted",
                                "reasoning",
                                "choice",
                                "status",
                            )
                        ),
                        "H16.3 replay diverged at " + str(panel["ids"][i]),
                    )
                    traces[i][2].update(row)
                publish(
                    item=i,
                    generated=copy["generated"],
                    replayed=panel["n"] - len(pending) + sum(bool(x[2]) for x in traces.values()),
                )

            u.measure(state, copy, inputs, 0, variant, None, calibration=progress, observe=observe)
            probe(panel, *inputs, traces, variant, publish)
        validate({**panel, "status": "complete"}, baseline, inputs[1])
        state["status"] = "complete" if panel["name"] == "long" else "waiting"
        publish(status="complete", active=None, item=None, generated=0, phase="complete")
        print("H33", panel["name"], "complete", flush=True)
    except BaseException as exc:
        state.update(status="interrupted", error=type(exc).__name__)
        publish(status="interrupted")
        raise
    finally:
        budget.observer = old


if __name__ == "__main__":
    with u.guard(), short_queue.transaction():
        protocol, tasks = u.design()
        parent = u.load(u.REPORT)
        job = long_extension.prepare(protocol, parent, tasks)
        prepare(protocol, parent, tasks, job)
        print("H33 verified", u.stamp(u.load(PLAN)))
