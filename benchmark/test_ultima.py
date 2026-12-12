"""Offline checks for Ultima. The rehearsal substitutes all model calls."""

import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import numpy as np
from ultima_methods import behavioral_folds, minimum_edit, sensitivity, utility


class Methods(unittest.TestCase):
    def test_decision_is_causal_and_locked(self):
        from ultima_run import Policy

        for n, expected in ((79, 1), (80, 2)):
            gate = Policy("H10")
            for j in range(n):
                gate.choose([-2.0 + np.sin(j * np.pi / 8), -1, -1])
            self.assertEqual(gate.choose([-150, -1, 0.1]), expected)
            self.assertEqual(gate.proposal, n)
            self.assertEqual(len(gate.margins), n)
            self.assertEqual(gate.signal is None, n == 79)
            self.assertEqual(gate.choose([-1, 10, -1]), expected)

    def test_timer_boundary_and_earlier_contrast(self):
        from ultima_run import Policy

        for n, expected in ((199, 2), (200, 1)):
            timer = Policy("timer")
            for _ in range(n):
                timer.choose([-1, -1, -1])
            self.assertEqual(timer.choose([-1, 1, 1]), expected)
        early = Policy("timer")
        self.assertEqual(early.choose([-1, 1, -1]), 1)
        self.assertEqual(early.choose([-1, -1, 1]), 1)
        self.assertIsNone(early.proposal)

    def test_grouped_behavior(self):
        x = np.array(
            [[1.0, 0.0], [-1.0, 0.0], [1.0, 1.0], [-1.0, 1.0], [2.0, 2.0], [-2.0, 2.0], [88.0, 33.0]]
        )
        y = ["correct", "wrong"] * 3 + ["invalid"]
        q = [1, 1, 2, 2, 3, 3, 3]
        folds = list(behavioral_folds(x, y, q, 0.2))
        self.assertEqual(len(folds), 3)
        for group, mask, directions in folds:
            np.testing.assert_array_equal(mask, np.array(q) == group)
            np.testing.assert_allclose(directions, [[1.0, 0.0], [1.0, 0.0]], atol=1e-10)
            altered = x.copy()
            altered[mask] += 999
            again = next(d for g, _, d in behavioral_folds(altered, y, q, 0.2) if g == group)
            np.testing.assert_allclose(directions, again)
        with self.assertRaises(ValueError):
            list(behavioral_folds(x[:2], y[:2], [1, 2], 0.2))

    def test_constraints(self):
        edit, active = minimum_edit(
            np.array([[1, 0, 0], [1, 1, 0], [0, 0, 1]]), [0, 0, -4], [1, -1, -1], 1
        )
        np.testing.assert_allclose(edit, [1, -2, 0], atol=1e-8)
        np.testing.assert_array_equal(active, [0, 1])
        with self.assertRaises(ValueError):
            minimum_edit([[1], [1]], [0, 0], [1, -1], 0.1, max_steps=10)

    def test_sensitivity_and_quality_floor(self):
        self.assertAlmostEqual(sensitivity(1.3, 0.7, 0.1), 3)
        base = {"outcomes": {"correct": 2, "wrong": 2}, "tokens": 100}
        measured = {"outcomes": {"correct": 3, "wrong": 1}, "tokens": 60, "passed": True, "losses": []}
        self.assertAlmostEqual(utility(measured, base, 4, (0.1, 0.2, 1)), 0.64)
        self.assertIsNone(utility({**measured, "passed": False}, base, 4, (0, 0, 0)))


class LocalRehearsal(unittest.TestCase):
    @unittest.skipUnless(
        (Path(__file__).resolve().parents[1] / ".bench-cache/diamond66-h5.npz").exists(),
        "local cache required",
    )
    def test_plan_and_synthetic_scoring(self):
        import confirmation
        import h53
        import spectral
        import ultima

        def simulate(report, path, p, k, which, indices, tag, variant):
            arm = report["arms"][which]
            self.assertEqual(arm["config"], variant(which)[0])
            for j in indices:
                # The candidate fails only on calibration prompts. H2 fails everywhere in the fixture.
                ok = which != 2 and not (
                    which == 11 and "short" in tag and report["ids"][j] in ultima.FIT
                )
                arm["rows"][j] = {
                    "others": "fixture",
                    "stopLogit": which,
                    "choice": k[j] if ok else (k[j] + 1) % 4,
                    "status": "correct" if ok else "wrong",
                    "ms": 90 if which else 100,
                    "emitted": 85 if which else 100,
                    "firstMs": 2,
                    "reasoning": 82,
                }
            report.update(status="running")
            confirmation.save(path, report)

        plan, inputs, controls, protected, extra, parent = ultima.stage()
        rng = np.random.default_rng(108)
        shape = (6, 36)
        fake = (rng.normal(size=(*shape, 2048)), rng.normal(size=shape), rng.normal(size=shape))
        with (
            TemporaryDirectory() as tmp,
            patch.object(h53, "LIVE", Path(tmp) / "fake.json"),
            patch.object(spectral, "PROGRESS", Path(tmp) / "progress.json"),
            patch.object(spectral, "collect", return_value=fake),
            patch.object(spectral, "execute", side_effect=AssertionError("No inference")),
            patch.object(confirmation, "measure", side_effect=simulate),
            patch.object(confirmation, "execute", side_effect=AssertionError("No inference")),
        ):
            variants = h53.comparison_arms(parent, controls, protected) + [extra]
            h53.evaluate_lanes(plan, inputs, variants, "fixture")
            for lane in plan["lanes"]:
                a = json.loads((Path(tmp) / f"dimension-fixture-{lane['name']}.json").read_text())
                self.assertEqual(len(a["audit"]), 12)
                self.assertEqual(a["scoredIds"], [q for q in lane["ids"] if q not in lane["calibration"]])
                self.assertTrue(a["audit"][11]["passed"])
                self.assertFalse(a["audit"][2]["passed"])
                self.assertEqual(a["audit"][11]["losses"], [])


if __name__ == "__main__":
    unittest.main()
