"""Check the transfer decision without access to a model, traces or Docker."""

import unittest
from prepare_ud_study import tools_source
from ud_transfer import PLAN, compare, packet, series, validate


class TransferTests(unittest.TestCase):
    def test_separate_proposal(self):
        plan = packet({})
        self.assertFalse(plan["launch"])
        self.assertEqual(len(plan["tasks"]), 3)
        self.assertEqual([x["budget"] for x in plan["tasks"]], [65536, 65536, 131072])
        self.assertEqual(sum(map(len, plan["reserve"].values())), 10)
        self.assertEqual(plan["profile"]["gpuLayers"], 31)
        self.assertIn("mp.n_gpu_layers = 31;", tools_source())
        with self.assertRaises(ValueError):
            validate(dict(PLAN, autoStart=True))

    def test_decisions_require_both_whole_panels_and_no_new_failures(self):
        rows = {}
        for lane in series.PLAN["lanes"]:
            for q in lane["ids"]:
                for arm, value in (("Original", 100), ("H1", 50)):
                    rows[arm, q] = dict(gpqaStatus="correct", reasoning=value, generated=value + 3,
                                        active=value, loop=None, repeatTokens=0)
        self.assertEqual(len(packet(rows)["tasks"]), 6)
        rows["H1", "E32"]["gpqaStatus"] = "invalid"
        self.assertEqual(len(packet(rows)["tasks"]), 3)
        self.assertEqual(compare(rows, "H1", "gpqa-long")["failed"], ["lost", "newInvalid"])
        del rows["H1", "E32"]
        self.assertEqual(compare(rows, "H1", "gpqa-long")["decision"], "pending")
        self.assertEqual(len(packet(rows)["tasks"]), 3)
