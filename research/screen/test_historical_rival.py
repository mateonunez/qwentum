"""Portable checks. Only the optional full reproduction needs a local model and private traces."""

import itertools
import unittest

import numpy as np

from research.screen.historical_rival import (
    REPORTS,
    center,
    certificate,
    complement,
    diagnostics,
    digest,
    predict,
    read,
    restore,
    rival,
)

DATA = read("research/screen/historical-rival-v1.json")


class HistoricalRivalTest(unittest.TestCase):
    def test_reconstruct_without_a_privileged_slot(self):
        z = np.random.default_rng(42).normal(size=(6, 4))
        for label in range(4):
            points = [{"gaps": r[label] - np.delete(r, label)} for r in z]
            np.testing.assert_allclose(restore(points, label), center(z), atol=1e-14)
        with self.assertRaises(ValueError):
            rival(np.ones(4), 0)

    def test_no_teacher_leak_between_groups(self):
        rng = np.random.default_rng(55)
        states = rng.normal(size=(6, 5, 64))
        native = rng.normal(size=(4, 64))
        targets = center(rng.normal(size=(6, 5, 4)))
        for i in range(6):
            held = targets.copy()
            held[i] = np.nan
            left = predict(states, targets, native, i)
            right = predict(states, held, native, i)
            for k, v in left.items():
                self.assertTrue(np.isfinite(v).all())
                np.testing.assert_array_equal(v, right[k])

    def test_slot_permutation_and_common_alternative(self):
        for a, b, c, d in itertools.permutations(range(4)):
            self.assertEqual(complement(a, b, c), d)
            self.assertEqual(complement(a, b, b), b)
        with self.assertRaises(ValueError):
            complement(0, 0, 1)

    def test_reverse_order_and_tie(self):
        for f, g in [(0.8, 0.0), (-0.2, 0.3), (0.5, 0.6)]:
            for a, b in [(f, g), (g, f)]:
                self.assertAlmostEqual(certificate((a + b) / 2, (a - b) / 2), min(a, b))
        with self.assertRaises(ValueError):
            certificate(1, np.nan)

    def test_original_panels_and_exposure(self):
        for path, stamp in DATA["sources"].items():
            self.assertEqual(digest(path), stamp, path)
        for key, path in REPORTS.items():
            panel = read(path)["panels"][0]
            self.assertEqual(diagnostics(panel), DATA["diagnostic"][key])
            panel["status"] = "incomplete"
            with self.assertRaises(ValueError):
                diagnostics(panel)
        self.assertIsNone(DATA["studentGrades"])
        self.assertIsNone(DATA["nativeTimeMs"])
        self.assertEqual(DATA["newModelRequests"], 0)
        self.assertEqual(DATA["fit"], ["P104", "P105"])

    def test_two_distinct_failure_modes(self):
        rows = {
            r["group"]: r
            for panel in DATA["diagnostic"].values()
            for r in panel["comparisons"]
        }
        self.assertEqual(len(rows), 26)
        for q in ["E32", "E39"]:
            self.assertTrue(rows[q]["P106"])
            self.assertFalse(rows[q]["native"] or rows[q]["top2"])
        self.assertTrue(rows["E32"]["fix"])
        self.assertTrue(rows["E39"]["baseCorrect"])
        self.assertFalse(rows["E39"]["switched"])
        self.assertEqual(
            {q for q, r in rows.items() if r["baseCorrect"] and r["teacherMean"] > 0},
            {"E41", "E49"},
        )
        self.assertFalse(any(r["loss"] for r in rows.values()))
