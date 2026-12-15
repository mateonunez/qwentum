"""Reproduce the P117 aggregate from one authenticated local development capture.

No model calls, labels, output text, or captured vectors in the report. The timing
ledger counts work units only. Coefficients in the Lab are hypothetical.
"""

import argparse
import hashlib
import json
from pathlib import Path

from . import interference_controls as controls
from . import interference_memory as memory
from . import interference_readout as readout


def budget(h, seq, ends):
    """Matched suffix gates. Each policy consumes its own non-overlapping rounds.

    The horizon is truncated for analysis only. Include the residual tail as
    single steps so all policies have the same number of scored positions.
    """
    gates = (1, 2, 4, 8)
    modes = ("text", "aligned", "binary")
    trials = []
    for states, ids, end in zip(h, seq, ends, strict=True):
        x = tuple(ids[:end].tolist())
        keys = memory.packed_keys(states[:end])
        sizes, hits = [], {mode: [] for mode in modes}
        for t in range(memory.START, end - memory.K):
            prefix = x[:t + 1]
            size, tied, text, binary = memory.choose(prefix, keys[:t + 1])
            sizes.append(size)
            aligned = None
            if tied:
                newest = tied[::-1]
                aligned = newest[controls.aligned32(prefix, newest, size)]
            for mode, s in (("text", text), ("aligned", aligned), ("binary", binary)):
                offer = None if s is None else prefix[s + 1:s + 1 + memory.K]
                hits[mode].append(
                    None if offer is None else memory.matched(offer, x[t + 1:t + 1 + memory.K])
                )
        trials.append((sizes, hits, end - memory.START))

    table = []
    for gate in gates:
        profiles = []
        for sizes, hits, positions in trials:
            row = {}
            for mode in modes:
                lengths = [m if n >= gate else None for n, m in zip(sizes, hits[mode], strict=True)]
                row[mode] = memory.rounds(lengths, positions)
            profiles.append(row)
        combined = {}
        for mode in modes:
            a = memory.combine(profiles, mode)
            singles = a["singles"] + a["tailSingles"]
            rejected = a["attempts"] - a["histogram"][memory.K]
            combined[mode] = dict(singles=singles, checks=a["attempts"], rejected=rejected,
                                  matched=sum(i * n for i, n in enumerate(a["histogram"])))
        table.append(dict(minSuffix=gate, **combined))
    return table


def check(result):
    replay = result["replay"]
    ledger = replay["nonOverlap"]
    control = result["controls"]["ambiguous"]
    read = result["readout"]
    if control["anchors"] != replay["ambiguous"]["anchors"] or (
        read["anchors"], read["eligible"], read["ambiguous"], read["novel"]
    ) != (
        replay["overall"]["anchors"], replay["overall"]["eligible"],
        control["anchors"], replay["coverage"]["novel"],
    ):
        raise ValueError("Different anchor populations")
    for mode, name, key in (("text", "recent", "latest"), ("binary", "sign", "binary")):
        policy = read["policies"][key]
        if (
            control["policies"][name]["exact"] != replay["ambiguous"][mode + "Exact"]
            or policy["full"] != replay["overall"][mode + "Exact"]
            or policy["prefix"] != replay["overall"][mode + "Matched"]
            or policy["attempts"] != ledger[mode]["attempts"]
            or policy["rounds"] != ledger[mode]["rounds"]
        ):
            raise ValueError("Independent replay mismatch")
    for row in result["budget"]:
        for mode in ("text", "aligned", "binary"):
            p = row[mode]
            if p["singles"] + p["checks"] + p["matched"] != ledger["fullPositions"]:
                raise ValueError("Unbalanced horizon")
            if row["minSuffix"] == 1 and mode != "aligned":
                if (p["checks"] != ledger[mode]["attempts"] or
                        p["singles"] + p["checks"] != ledger[mode]["fullRounds"]):
                    raise ValueError("Different base policy")


def build(folder):
    obs = memory.load_observations(folder)
    replay = memory.evaluate(*obs)
    sources = {}
    for path in [Path(m.__file__) for m in (memory, controls, readout)] + [Path(__file__)]:
        sources[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
    result = dict(family="interference-memory-v1", split="development", sources=sources,
                  plan=memory.PLAN, observations=memory.OBSERVATIONS, replay=replay,
                  controls=controls.evaluate(*obs),
                  readout=readout.evaluate(*obs), budget=budget(obs[0], obs[1], replay["ends"]))
    check(result)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    try:
        print(json.dumps(build(parser.parse_args().folder), indent=2, allow_nan=False, sort_keys=True))
    except (OSError, KeyError, ValueError):
        parser.exit(1, "Missing, incompatible or inconsistent development evidence.\n")
