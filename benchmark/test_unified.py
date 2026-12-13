"""Offline-only checks for the common-lane design. No model calls."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
import unified as u
import unified_fit as fit
from resource_budget import ResourceBudget
from system_sample import memory_mib
from unified_catalog import CATALOG, catalog


class LongHold(unittest.TestCase):
    def test_only_explicit_release_of_correct_checkpoint_allows_long(self):
        state = u.initial(u.load(u.PLAN))
        state["weights"] = "frozen"
        state["panels"][0]["status"] = "complete"
        with tempfile.TemporaryDirectory() as folder, patch.object(u, "LONG_HOLD", Path(folder) / "hold"):
            u.check_long_hold(state, False)
            u.LONG_HOLD.write_text(json.dumps({"plan": state["plan"], "weights": "frozen", "before": "long"}))
            with self.assertRaises(SystemExit):
                u.check_long_hold(state, False)
            with self.assertRaises(ValueError):
                u.check_long_hold(dict(state, weights="other"), True)
            state["panels"][1]["status"] = "running"
            with self.assertRaises(ValueError):
                u.check_long_hold(state, True)
            self.assertTrue(u.LONG_HOLD.exists())
            state["panels"][1]["status"] = "queued"
            u.check_long_hold(state, True)
            self.assertFalse(u.LONG_HOLD.exists())


class LongOrder(unittest.TestCase):
    def test_move_only_original_after_h12_then_resume_without_reordering_the_plan(self):
        plan = u.load(u.PLAN)
        order = plan["lanes"][1]["order"].copy()
        state = u.initial(plan)
        state.update(stage="score", weights="test")
        state["panels"][0]["status"] = "complete"
        arms = state["panels"][1]["arms"]
        prior = [arms[j] for j in order[:3]]
        self.assertEqual(u.long_order(plan, state), order)
        with self.assertRaises(ValueError):
            u.long_order(plan, state, {})
        for arm in prior:
            arm["rows"] = [{"sequence": str(i)} for i in range(20)]
        request = dict(plan=state["plan"], weights="test", completed=u.stamp(prior),
                       after="H12", next="Original", before="H11")
        with self.assertRaises(ValueError):
            u.long_order(plan, state, dict(request, weights="other"))
        arms[27]["rows"][0] = {"sequence": "too late"}
        with self.assertRaises(ValueError):
            u.long_order(plan, state, request)
        arms[27]["rows"][0] = None
        expected = [30, 29, 28, 0] + list(range(27, 0, -1))
        checkpoint = u.stamp(arms)
        self.assertEqual(u.long_order(plan, state, request), expected)
        self.assertEqual(u.stamp(arms), checkpoint)
        self.assertEqual(plan["lanes"][1]["order"], order)
        arms[0]["rows"][0] = {"sequence": "resume"}
        self.assertEqual(u.long_order(plan, state), expected)
        self.assertEqual(u.long_order(plan, state, request), expected)
        prior[1]["rows"][0]["sequence"] = "tampered"
        with self.assertRaises(ValueError):
            u.long_order(plan, state)


class Budget(unittest.TestCase):
    def test_long_pacing_is_persistent_and_never_relabels_saved_rows(self):
        state = u.initial(u.load(u.PLAN))
        state["profile"] = dict(u.LIMITS)
        with self.assertRaises(ValueError):
            u.long_pacing(state, True)
        short, panel = state["panels"][:2]
        short["status"] = "complete"
        panel["status"] = "interrupted"
        rows = panel["arms"][-1]["rows"]
        rows[0] = {"pauseMs": 500}
        self.assertEqual(u.long_pacing(state, False), 0.5)
        self.assertEqual(u.long_pacing(state, True), 1.0)
        self.assertEqual(rows[0], {"pauseMs": 500})
        self.assertEqual(state["pacingChange"]["prior"], {"H12-R": [32]})
        rows[1] = {"targetDuty": 1.0, "pauseMs": 0}
        self.assertEqual(u.long_pacing(state, False), 1.0)
        rows[1]["pauseMs"] = 10
        with self.assertRaises(ValueError):
            u.long_pacing(state, True)

    def test_unpaced_has_zero_sleep_and_keeps_memory_stop(self):
        pacer = ResourceBudget(1.0, lambda: 10, self.fail, lambda: {"pressure": "critical"})
        pacer.settle(9, 36)
        self.assertEqual(pacer.snapshot()["targetDuty"], 1.0)
        self.assertEqual(pacer.snapshot()["pauseSeconds"], 0)
        self.assertEqual(pacer.snapshot()["tokensPerSecond"], 36)
        with self.assertRaises(MemoryError):
            pacer.before()

    def test_monitor_samples_on_request_boundaries_every_five_seconds(self):
        now = [0.0]
        samples = []

        def sample():
            samples.append(now[0])
            return {"pressure": "normal"}

        budget = ResourceBudget(clock=lambda: now[0], probe=sample)
        for timestamp in (0, 0.1, 4.999, 5, 5.001, 10.1):
            now[0] = timestamp
            budget.before()
        self.assertEqual(samples, [0, 5, 10.1])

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

    def test_h9_gate_and_scored_panels_share_the_parent_plan(self):
        def replay(_, panel, inputs, i, *args, **kwargs):
            trial = int(i != 0)
            panel["arms"][i]["rows"] = [
                dict(status="correct", choice=0, others="same", emitted=100 - 25 * trial, ms=50 - 10 * trial)
                for _ in panel["ids"]
            ]

        with (
            tempfile.TemporaryDirectory() as folder,
            patch.object(fit, "bank", return_value=([], [])),
            patch.object(u, "measure", side_effect=replay) as measure,
        ):
            result = fit.select_once(Path(folder), b"proposal", self.plan, None)
            self.assertTrue(result["selected"])
            self.assertEqual(fit.select_once(Path(folder), b"proposal", self.plan, None), result)
            self.assertEqual(measure.call_count, 2)

        panel = u.initial(self.plan)["panels"][0]
        for i in range(len(panel["arms"])):
            replay(None, panel, None, i)
        audit = u.judge_panel(self.plan, panel)
        self.assertEqual(len(audit), len(self.plan["arms"]))
        self.assertTrue(audit[1]["passed"])
        self.assertNotIn("plan", panel)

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
