"""Read existing local GPQA and development receipts. No inference or scheduler writes."""

import itertools
from collections import Counter

import ud_campaign as c
from transfer import check, stamp
from transfer_night import read
from ud_live_tasks import verify_screen
from ud_rows import CLOSE, HERE, PROFILE

PLAN = read(HERE / "bench-ud-future-v1.json")
PIN = "9d07175bf9e146a82e50d214ad4393c9c852bab164a13174444ee7f380d93af0"
EVIDENCE = HERE / "ud-future-screen-v1.json"
STUDY = HERE.parent / "research" / "screen" / "native-study-v1.json"


def schedule(plan):
    c.validate()
    check(plan == PLAN and plan["digest"] == PIN == stamp({k: v for k, v in plan.items() if k != "digest"})
          and plan["registry"] == stamp(PROFILE) and plan["source"] == c.PIN
          and plan["policy"] == c.transfer.PIN and plan["seed"] == PROFILE["seed"]
          and plan["lanes"] == c.PLAN["lanes"], "Unbound Future comparison")
    trials = c.jobs(plan)
    check(len(trials) == len({(j["variant"], j["id"]) for j in trials}) == 217, "Wrong cohort")
    return trials


def parent(arm):
    for candidate, source in PLAN["candidates"].items():
        if arm in (candidate, PLAN["controls"][candidate]):
            return source
    check(arm in ("Original", "H37", "H29"), "Unknown arm")
    return arm


def prefix(tokens):
    return tokens[:tokens.index(CLOSE) + 1] if CLOSE in tokens else tokens


def historical():
    folder = c.ROOT / c.PIN
    req = read(folder / "request.json")
    check(c.release_id(req["resources"]) == req["release"], "Previous release changed")
    decision = verify_screen(req["release"])
    check(decision["digest"] == PLAN["sourceReceipt"], "Unexpected previous decision")
    rows = read(folder / "live.json")["rows"]
    check(stamp(rows) == decision["grades"], "GPQA rows changed")
    seen, signatures, repeated, arms = set(), {}, set(), {}
    for row in rows:
        arm, q = row["variant"], row["id"]
        slot = folder / str(row["index"])
        trace = read(slot / "reasoning.json")
        turn, = trace["turns"]
        tokens = turn["tokenIds"]
        check(trace["tag"] == row["tag"] and trace["protocol"] == decision["protocol"]
              and trace["index"] == row["index"] and trace["digest"] == c.PIN
              and len(tokens) == row["generated"] and stamp(tokens) == turn["sequenceHash"]
              and (arm, q) not in seen, "Private sequence drift")
        seen.add((arm, q))
        if arm in ("H37", "H29", "Original"):
            signatures[arm, q] = (stamp(prefix(tokens)), turn["sequenceHash"])
        panel = arms.setdefault(arm, {}).setdefault(row["suite"], dict(graded=0, invalid=0, repeated=0))
        panel["graded"] += 1
        panel["invalid"] += row["gpqaStatus"] == "invalid"
        if tokens.count(CLOSE) > 1:
            check(row["gpqaStatus"] == "invalid", "Wrong repeated CLOSE classification")
            repeated.add(q)
            panel["repeated"] += 1
    parents = {arm for arm, panels in arms.items()
               if sum(p["repeated"] for p in panels.values()) >= PLAN["screen"]["minRepeatedQuestions"]}
    check(parents == set(PLAN["candidates"].values()), "Selection must be reviewed again")
    return dict(arms=arms, distinctRepeated=len(repeated), graded=len(rows), source=decision["digest"]), signatures


def sensitivity(points, fixed, rows, checkpoints):
    stable = {pt["point"] for pt in points if all(s["status"] == "correct" and not s["truncated"]
              for s in [pt["reset"], *pt["branches"].values()])}
    adjacent = [(q, a) for q in set(r["group"] for r in rows) for a, b in itertools.pairwise(fixed)
                if (q, a) in stable and (q, b) in stable]
    consecutive = Counter()
    for r in rows:
        reads = r["reads"]
        first = next((b for a, b in itertools.pairwise(checkpoints)
                      if all(t in reads and reads[t]["quiet"] for t in (a, b))), None)
        if first is not None:
            consecutive[r["branches"][first]["status"]] += 1
    return dict(fixed=len(points), stable=len(stable), groups=len({q for q, _ in stable}),
                adjacentPairs=len(adjacent), trajectories=len(rows),
                consecutiveQuietExits=sum(consecutive.values()))


def development():
    import ud_research as study
    from tokenizers import Tokenizer

    native = read(STUDY)
    base = study.STUDY / native["study"]
    check(base.resolve() == base and stamp(read(base / "plan.json")) == base.name, "Study identity drift")
    tok = Tokenizer.from_file(str(study.metal.HOME / "tokenizer.json"))
    prompts, keys, prior, planes = study.capture_data(tok)
    rs = study.receipts

    def natural(i, packet):
        q = i % len(prompts)
        return rs.pilot(packet, q, requests[i][1], stamp(prompts[q]), keys[q], planes,
                        lambda ids: study.score(tok, ids, keys[q]), lambda ids: study.semantic(tok, ids),
                        study.loop_check)

    def control(i, packet):
        return rs.calibration(packet, i, *prior[i], lambda ids: study.score(tok, ids, keys[i]))

    # A missing receipt fails the read. No fallback model or bridge is supplied.
    requests = [(p, seed) for seed in study.PLAN["pilot"]["seeds"] for p in prompts]
    rows = study.batch(base, "pilot", requests, 1, None, natural)
    batches = study.batch(base, "calibration", [(p, PROFILE["seed"]) for p in prompts], 0, None, control)
    points = [pt for group in batches for pt in group]
    required = {(q, t) for q, (_, controls) in enumerate(prior) for t in controls}
    for name, result in [("pilot", rs.pilot_report(rows)), ("calibration", rs.calibration_report(points, required))]:
        record = read(base / (name + ".json"))
        check(record.pop("seal") == stamp(record) == native["outputs"][name]
              and stamp(result) == stamp(record["report"]), "Native development receipt drift")
    return dict(study=native["study"], **sensitivity(points, study.PLAN["r2"]["fixed"], rows,
                                                     study.PLAN["pilot"]["checkpoints"]))


def screen():
    schedule(PLAN)
    results, signatures = historical()
    return c.sealed(dict(version=1, split="exposed", historical=results, development=development())), signatures


if __name__ == "__main__":
    import json
    print(json.dumps(screen()[0], indent=2))
