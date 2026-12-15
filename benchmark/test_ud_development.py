"""Portable replay checks. Synthetic data only, no local launches or model dependencies."""

import io
import unittest
from pathlib import Path

import numpy as np

from transfer_night import read
from ud_development import FORCE, POINTS, TRACE, read_trace
from ud_schedules import limited, refinements
from ud_screen import PLAN, anchor, dev_coverage, probability
from ultima_diagnostics import solve_prefix


class Tests(unittest.TestCase):
    def test_support_and_renormalization(self):
        top = np.zeros((2, 20))
        # Equal masses leave 19 survivors. A tied CLOSE ranks 21st here.
        np.testing.assert_array_equal(probability(np.array([20., 0.]), top), [1., 0.])
        z = np.log(2.)
        p = probability(np.array([z]), top[:1])
        self.assertAlmostEqual(p[0], 2/20)
        # Within the top 20 but outside the nucleus.
        top[0, 0] = 15.
        self.assertEqual(probability(np.array([1.]), top[:1])[0], 0.)

    def test_opaque_binary_layout(self):
        x = np.zeros(513, dtype=TRACE)
        x["sample"] = np.arange(513)
        y = np.zeros(2, dtype=FORCE)
        y[1]["letters"] = 2.
        blob = x[:1].tobytes()+y[:1].tobytes()+x[1:].tobytes()+y[1:].tobytes()
        np.testing.assert_array_equal(read_trace(io.BytesIO(blob), [0, 512])[0], x)
        with self.assertRaises(ValueError):
            read_trace(io.BytesIO(blob[:-1]), [0, 512])

    def test_schedule_cap_and_anchor(self):
        self.assertEqual(limited([[1, 2, 3], [None]], 2), [(1, None), (3, None)])
        x = np.random.default_rng(42).normal(size=(513, 15))
        for t in (315, None):
            np.testing.assert_allclose(x[[0, -1]] @ anchor(x, range(513), t), [-1., 2.], atol=1e-8)

    def test_refits_keep_raw_constraints(self):
        h = np.random.default_rng(1).normal(size=(3, 110, 32))
        g = np.full((3, 110), -5.)
        m = np.zeros_like(g)
        m[:, :7] = -1
        m[:, 7] = 1
        d = solve_prefix(h, g, m, 1.)
        variants = dict(refinements(h, g, m, d))
        self.assertEqual(set(variants), {"H16.1", "H16.2", "H16.3"})
        for candidate in variants.values():
            self.assertGreaterEqual(((g+h@candidate)*m)[m!=0].min(), 1.-1e-8)

    def test_coverage_never_reads_keys_for_selection(self):
        z = np.zeros((1, len(POINTS), 4))
        z[0, :-1, 3] = 20
        z[0, -1] = [3., 5., 4., 1.]
        self.assertEqual(dev_coverage(z, [3]), dict(n=1, top1=0, top2=0, recalled=1))
        self.assertEqual(dev_coverage(z, [2])["recalled"], 0)

    def test_roster_matches_the_graded_short_participants(self):
        seen = set()
        for path in (Path(__file__).resolve().parents[1] / "public").glob("dimension-*.json"):
            for p in read(path).get("panels", []):
                if p.get("ids") == [27, 28, 30, 36, 41, 54, 62, 66, 81, 90, 92]:
                    seen.update(a["name"] for a in p["arms"] if any(a["rows"]))
        self.assertEqual(set(PLAN["roster"]), seen)
        self.assertEqual(len(seen), 67)
        self.assertFalse(PLAN["autoStart"] or PLAN["scoreEligible"])

    def test_only_mixed_prompts_contribute_to_stop_concordance(self):
        from ud_folds import concordance, aggregate
        self.assertIsNone(concordance([0, 1], ["correct", "invalid"]))
        self.assertEqual(concordance([0, 1], ["correct", "wrong"]), 0)
        self.assertEqual(concordance([.1, .2, .2, 1], ["wrong", "wrong", "correct", "invalid"]), .75)
        control = {"auc": .5, "early": 0, "reach": .5}
        data = aggregate([{"Original": control, "H37": dict(control, auc=1)},
                          {"Original": dict(control, auc=None)}], "Original")
        self.assertEqual(data["H37"]["wins"], 1)
        self.assertEqual(data["H37"]["fitted"], 1)
        self.assertEqual(data["Original"]["informative"], 1)
        self.assertEqual(data["H31"], {"fitted": 0})
