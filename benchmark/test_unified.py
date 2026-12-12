"""Offline-only checks for the common-lane design. No model calls."""

import json
import unittest
from unittest.mock import patch

import numpy as np
import unified as u
import unified_fit as fit
from resource_budget import ResourceBudget
from system_sample import memory_mib
from unified_catalog import CATALOG, catalog


class Budget(unittest.TestCase):
    def test_equal_pause_and_monitor_time_do_not_change_active_time(self):
        now = [0.0]

        def advance(duration):
            now[0] += duration

        def sample():
            advance(0.01)
            return {"pressure": "normal"}

        budget = ResourceBudget(0.5, lambda: now[0], advance, sample)
        for duration in (0.020, 0.030, 0.050):
            budget.before()
            started = now[0]
            advance(duration)
            budget.settle(started, 2)
        self.assertEqual(budget.snapshot()["tokens"], 6)
        self.assertEqual(budget.snapshot()["tokensPerSecond"], 30)
        self.assertAlmostEqual(budget.active_clock(), 0.1)
        self.assertAlmostEqual(now[0], 0.21)
        self.assertEqual(budget.snapshot()["observedDuty"], 0.5)
        self.assertEqual(budget.snapshot()["pauseSeconds"], 0.1)

    def test_memory_estimate_counts_physical_compression_once(self):
        stats = """Mach Virtual Memory Statistics: (page size of 16384 bytes)
Anonymous pages: 64.
Pages wired down: 128.
Pages stored in compressor: 512.
Pages occupied by compressor: 64.
"""
        self.assertEqual(memory_mib(stats), 4)
        self.assertIsNone(memory_mib(""))
        self.assertIsNone(memory_mib(stats.replace("Anonymous", "Other")))

    def test_pressure_stops_before_request(self):
        budget = ResourceBudget(probe=lambda: {"pressure": "critical"})
        with self.assertRaises(MemoryError):
            budget.before()
        self.assertEqual(budget.busy, 0)
        for invalid in [0, -0.1, 1.1]:
            with self.assertRaises(ValueError):
                ResourceBudget(duty=invalid)


class CommonPlan(unittest.TestCase):
    def setUp(self):
        self.plan = u.load(u.PLAN)

    def test_schedule_without_inference(self):
        with patch.object(u, "execute", side_effect=AssertionError("No generation")):
            plan, pairs = u.design()
        self.assertEqual(self.plan, plan)
        public, private = catalog(plan, pairs)
        self.assertEqual(public, u.load(CATALOG))
        self.assertEqual(private, u.load(u.CACHE / "unified-prompts.json"))
        self.assertEqual(len(private["prompts"]), 31)
        self.assertTrue(all(prompt not in json.dumps(public) for prompt in private["prompts"].values()))
        snapshot = u.initial(plan)
        u.check_state(plan, snapshot)
        self.assertTrue(all(not any(a["rows"]) for p in snapshot["panels"] for a in p["arms"]))
        self.assertEqual(len({tuple(p) for prompts, _ in pairs for p in prompts}), 47)

    def test_private_directions_and_frozen_controls(self):
        with patch.object(fit, "execute", side_effect=AssertionError("No generation")):
            variants, base = fit.established()
            self.assertEqual(
                variants["347°"][0]["matrix"],
                u.load(u.LIVE.with_name("benchmark-en.json"))["editedSha256"],
            )
            self.assertNotEqual(fit.layer39(1), fit.layer39(-1))
            rng = np.random.default_rng(42)
            states = rng.normal(size=(6, 513, 2048))
            gaps = rng.normal(size=(6, 513))
            labels = [
                {
                    "question": i,
                    "t": j,
                    "status": "correct" if j == 80 else "wrong",
                    "extreme": "high" if (j == 80) == (i % 2 == 0) else "low",
                }
                for i in range(6)
                for j in (80, 128)
            ]
            edits, audit = fit.train(states, gaps, labels, base, 42)
            self.assertEqual(len(edits), 9)
            self.assertEqual(len(set(edits.values())), 9)
            self.assertEqual(
                set(variants) | set(edits) | {"H8", "H4-A", "H4-B", "H4-C", "H4-D"}, set(u.NAMES)
            )
            self.assertEqual(audit["H11"]["pairs"], 6)
            self.assertEqual(audit["H72"]["constraints"], 12)
            self.assertEqual(len(audit["H12"]["phases"]), 3)
            json.dumps(audit, allow_nan=False)

    def test_outcome_audit_checks_selected_control(self):
        row = {
            "choice": 0,
            "status": "correct",
            "firstMs": 1,
            "ms": 2,
            "reasoning": 4,
            "emitted": 6,
            "others": "same",
            "sequence": "seq",
            "selected": 1,
        }
        panel = {"budget": 1024, "arms": [{"name": n, "rows": [row.copy()]} for n in self.plan["arms"]]}
        configs = [{"matrix": "original"} for _ in panel["arms"]]
        u.validate(panel, [0], configs)
        panel["arms"][3]["rows"][0]["sequence"] = "drift"
        with self.assertRaises(AssertionError):
            u.validate(panel, [0], configs)


if __name__ == "__main__":
    unittest.main()
