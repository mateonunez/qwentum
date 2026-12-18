"""Model-free checks for the follow-up pilot only."""
from collections import Counter
import unittest
from unittest.mock import patch

import ud_clock_recheck as p


class ClockRecheckTests(unittest.TestCase):
    def test_reserved_stems_seeds_and_budget_pairing(self):
        sources = {f"s{i}": [dict(question=f"{i} a b c {j}") for j in range(5)] for i in range(10)}
        groups = [dict(group=f"{i:064x}", id=str(i), subject=f"s{i//4}") for i in range(40)]
        pools = dict(groups=dict(validation=groups[::2], repeat=groups[1::2]))
        parent = dict(validation=[dict(group="held", seed=1)], repeat=[dict(group="held2", seed=2)],
                      exposed=[dict(group="retired")], design=dict(implementation="p"),
                      claims=[dict(environment="e")])
        old = dict(groups=[dict(group="pilot", seed=3)])
        with patch.object(p.u.pool, "select", return_value=pools) as draw:
            selected = p.select(sources, [], {"prior"}, parent, old)
            self.assertTrue({"held", "held2", "retired", "pilot", "prior"} <= draw.call_args.args[2])
        self.assertEqual(sorted(Counter(r["subject"] for r in selected).values()), [3]*8 + [4]*2)
        self.assertEqual(len({r["seed"] for r in selected} - {1, 2, 3}), 32)
        plan = p.layout(parent)
        jobs = p.prior.schedule(plan, selected)
        self.assertEqual(len(jobs), 384)
        self.assertEqual({j["phase"] for j in jobs}, {"pilot"})
        self.assertEqual({j["clock"] for j in jobs if j["variant"] == "FixedClock"}, {336, 352})
        self.assertEqual({j["clock"] for j in jobs if j["variant"] == "Deadline"}, {992, 4064})
        for i in range(0, len(jobs), 6):
            block = jobs[i:i+6]
            self.assertEqual({j["variant"] for j in block}, {"Original", "Deadline", "FixedClock", "H16.3", "H16.5", "H29"})
            self.assertEqual(len({(j["seed"], j["id"], j["suite"]) for j in block}), 1)
        self.assertFalse(p.SPEC["confirmationEnabled"])

    def test_signed_gap_each_budget(self):
        rows = {(k,i,a): (dict(ms=10, loop=False, emitted=100 if a != "FixedClock" else x), None)
                for k, x in [("short", 95), ("long", 112)] for i in range(32) for a in p.SPEC["arms"]}
        result = p.checks(rows)
        self.assertEqual(result["measuredMs"], 3840)
        self.assertEqual(result["budgets"]["short"]["gaps"], {"H16.3": -5})
        self.assertEqual(result["budgets"]["long"]["gaps"], {"H16.3": 12})
