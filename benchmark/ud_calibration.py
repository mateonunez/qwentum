"""Print the Original-only calibration profiles. No scheduler, model or sandbox access."""

import argparse
import json

import ud_official_context as baseline
from transfer import check, sha

VERSION = "qwentum-tools-31-128k-v2"
TURN = 16384
WINDOW = baseline.PLAN["modelContext"]
INPUT = WINDOW - TURN


def source():
    """Keep the original pinned transport and its receipts reproducible."""
    code = baseline.source()
    before = "n <= 122880 && cap > 0 && cap <= 8192 && n + cap <= 131072"
    check(code.count(before) == code.count(baseline.VERSION) == 1, "Unreviewed bridge")
    return code.replace(baseline.VERSION, VERSION).replace(
        before, f"n <= {INPUT} && cap > 0 && cap <= {TURN} && n + cap <= {WINDOW}"
    )


def preview():
    agent, jobs = baseline.prepare(baseline.PLAN)
    limits = {job["suite"]: baseline.runner.MAX_SECONDS[job["suite"]] for job in jobs}
    profiles = []
    for name, turn, total in (("control", agent["turnCap"], WINDOW),
                              ("longer-turn", TURN, WINDOW),
                              ("larger-total", TURN, 2 * WINDOW)):
        # Give both arms the same history allowance, including when a turn is short.
        plan = dict(agent, id="ud-calibration-v2-" + name, source=baseline.PIN,
                    context=INPUT, modelContext=WINDOW, turnCap=turn, gpuLayers=31,
                    lanes=[dict(lane, caps=[total]) for lane in agent["lanes"]],
                    maxSeconds=limits, bridgeSource=sha(source().encode()), autoStart=False,
                    requires=[*baseline.PLAN["requires"], "matched-input-review"])
        if name == "larger-total":
            plan["requires"].extend(["longer-turn-limit", "verified-progress", "time-review"])
        profiles.append(baseline.campaign.sealed(plan))
    return dict(previewOnly=True, launched=False, profiles=profiles)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", action="store_true", help="Print C++ for offline bridge review")
    if parser.parse_args().source:
        print(source(), end="")
    else:
        print(json.dumps(preview(), indent=2))
