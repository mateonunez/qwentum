"""Portable synthetic tests for the forced-CLOSE draw sensitivity bound."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

from research.screen import ud_draw_audit as audit


class DrawAuditTests(unittest.TestCase):
    def setUp(self):
        self.tokens = np.zeros((1, 129), dtype=int)
        self.samples = self.tokens.copy()
        self.points = [0, 80, 128]
        self.branches = np.full((1, 3, 8), -1, dtype=int)
        self.branches[0, :, 0] = audit.LETTER_BASE + 1
        self.z = np.tile([2.0, 0.0, -1.0, -2.0], (1, 3, 1))
        self.labels = [
            {"question": 0, "t": t, "status": s}
            for t, s in zip(self.points, ("wrong", "correct", "invalid"), strict=True)
        ]

    def evaluate(self):
        return audit.evaluate(
            self.tokens, self.samples, self.z, self.branches, self.labels, self.points
        )

    def test_digest_checked_before_arrays(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(np, "load") as reader:
            (Path(tmp) / "audit.json").write_text("{}")
            with self.assertRaisesRegex(ValueError, "audit"):
                audit.report(tmp)
            reader.assert_not_called()

    def test_seeded_canonical_draw(self):
        u = audit.quantiles(514)
        self.assertAlmostEqual(u[0], 0.9707336885971322, places=14)
        np.testing.assert_array_equal(u[:5], audit.quantiles(5))
        self.assertTrue(((u >= 0) & (u < 1)).all())

    def test_prefix_stops_before_substitution_and_consumes_close_draw(self):
        self.samples[0, 80] = 77
        u = np.full(130, 0.97)
        u[81] = u[129] = 0.1
        with patch.object(audit, "quantiles", return_value=u):
            result = self.evaluate()
        row = result["fixed"]
        self.assertEqual((row["recorded"], row["eligible"], row["excluded"]), (2, 1, 1))
        self.assertEqual(row["bound"], 1)
        self.assertEqual(row["rankCounts"], [0, 1, 0, 0])
        self.assertEqual(row["byStatus"]["correct"]["bound"], 1)
        self.assertEqual(row["byStatus"]["invalid"]["eligible"], 0)
        self.assertEqual(result["natural"]["bound"], 1)

    def test_only_direct_letter_contributes(self):
        self.branches[0, 0, :2] = [4, audit.LETTER_BASE + 1]
        one = self.evaluate()["natural"]
        self.assertEqual((one["eligible"], one["direct"]), (3, 2))
        self.assertEqual(one["byStatus"]["wrong"]["direct"], 0)
        for label in self.labels:
            label["status"] = "correct"
        other = self.evaluate()["natural"]
        self.assertEqual(one["bound"], other["bound"])
        self.assertEqual(one["rankCounts"], other["rankCounts"])

    def test_ties_and_tolerance(self):
        self.assertEqual(audit.lower_edge([1, 1, 0, -1], 1, 0.9), 0.0)
        u = np.full(130, 0.97)
        edge = audit.lower_edge(self.z[0, 0], 1, u[0])
        self.assertAlmostEqual(edge, audit.lower_edge(self.z[0, 0] + 10000.0, 1, u[0]))
        u[1] = edge - audit.TOLERANCE / 2
        u[81] = edge - 2 * audit.TOLERANCE
        with patch.object(audit, "quantiles", return_value=u):
            row = self.evaluate()["natural"]
        self.assertEqual(row["bound"], 1)
        self.assertEqual(row["byStatus"]["wrong"]["bound"], 0)

    def test_bound_cannot_exceed_actual_cdf_edge_with_missing_competitors(self):
        rng = np.random.default_rng(42)
        for _ in range(50):
            logits = rng.normal(size=16)
            order = np.argsort(-logits)
            cdf = np.cumsum(np.exp(logits[order]))
            cdf /= cdf[-1]
            cutoff = int(np.searchsorted(cdf, 0.95))
            cdf = cdf[: cutoff + 1] / cdf[cutoff]
            for rank in range(len(cdf)):
                choice = order[rank]
                if choice >= 4:
                    continue
                actual = cdf[rank - 1] if rank else 0
                reset = (actual + cdf[rank]) / 2
                lower = audit.lower_edge(logits[:4], choice, reset)
                self.assertLessEqual(lower, actual + 1e-14)

    def test_six_correct_probes_are_insufficient_after_a_prefix_intervention(self):
        points = list(audit.FIXED)
        seq = np.zeros((2, 513), dtype=int)
        sample = seq.copy()
        sample[0, 454] = 77
        labels = [{"question": i, "t": t, "status": "correct"} for i in range(2) for t in points]
        branches = np.full((2, 6, 8), -1, dtype=int)
        branches[:, :, 0] = audit.LETTER_BASE
        result = audit.evaluate(seq, sample, np.zeros((2, 6, 4)), branches, labels, points)
        stable = result["stableFixed"]
        self.assertEqual(stable["supportedPerPrompt"], [5, 6])
        self.assertEqual((stable["allCorrect"], stable["allSupportedCorrect"]), (2, 1))
        self.assertIsNone(result["gradesChanged"])
        self.assertFalse(result["gradesRewritten"])

    def test_misalignment_or_malformed_branch_fails(self):
        self.labels.reverse()
        with self.assertRaises(ValueError):
            self.evaluate()
        self.labels.reverse()
        self.branches[0, 0, 3] = 123
        with self.assertRaises(ValueError):
            self.evaluate()
