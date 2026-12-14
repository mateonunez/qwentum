"""Portable controls for the stability screen. No model or prompt access."""

import unittest

import numpy as np

from research.screen.stability import (
    digest,
    drift,
    features,
    high,
    interval,
    matched,
    read,
    windows,
)

REPORT = read("research/screen/answer-stability-v1.json")


class StabilityTest(unittest.TestCase):
    def test_hashes_and_missing_measurements(self):
        for path, stamp in REPORT["sources"].items():
            self.assertEqual(digest(path), stamp, path)
        self.assertIsNone(REPORT["nativeFixes"])
        self.assertIsNone(REPORT["nativeMs"])
        self.assertEqual(REPORT["extraReplayRequests"], 0)
        self.assertIsNone(interval(0, 0))

    def test_motion_is_invariant_to_common_offsets(self):
        z = np.array([5.0, 4.0, 3.0, 1.0])
        d = np.ones((4, 4))
        d[0, 2] = 3
        v = features(z, z + 7, d)
        self.assertEqual(v["stability"], 0)
        self.assertAlmostEqual(v["radius"], 2 / 3)
        self.assertEqual(v["alt"], 1)
        with self.assertRaises(ValueError):
            features(z * 0, z, d)

    def test_pairing_without_replacement(self):
        rows = [
            {"ok": i == 0, "a": 0, "b": b, "confidence": x}
            for i, (b, x) in enumerate([(1, 0.5), (1, 0.51), (2, 0.501), (1, 0.6)])
        ]
        self.assertEqual(matched(rows), [(rows[0], rows[2])])
        self.assertEqual(matched(rows, runner=True), [(rows[0], rows[1])])
        self.assertEqual(matched(rows, eps=0), [])

    def test_sign_and_causality(self):
        z = np.zeros((80, 4))
        z[32:64, 0] = 1
        z[64:] = np.nan
        f, g = drift(z, 64, 0, 1), drift(z, 64, 1, 0)
        self.assertEqual(f["direction"], 1)
        self.assertEqual(g["direction"], -1)
        self.assertEqual(f["stability"], g["stability"])
        with self.assertRaises(ValueError):
            windows(z, 63)
        with self.assertRaises(ValueError):
            windows(z, 65)

    def test_public_high_counts_and_no_missing_as_zero(self):
        for key, source in [("short", "final"), ("long", "focus")]:
            p = read(f"public/dimension-gpqa-{source}-v1.json")["panels"][0]
            self.assertEqual(high(p), REPORT["high"][key])
        groups = REPORT["groups"]
        self.assertEqual(sum(r["all"]["pairs"] > 0 for r in groups), 3)
        self.assertEqual(sum(r["all"]["pairs"] for r in groups), 11)
        self.assertEqual(sum(r["all"]["direction"] for r in groups[1:]), 4)
        self.assertEqual(sum(r["direct"]["candidate"] for r in groups), 8)

    def test_invisible_motion_and_held_out_targets(self):
        from research.screen.stability import decompose, predict_history

        rng = np.random.default_rng(2026)
        w = rng.normal(size=(4, 16))
        h = rng.normal(size=(6, 4, 16))
        visible, hidden = decompose(h, w)
        moved, _ = decompose(h + hidden, w)
        np.testing.assert_allclose(visible, moved, atol=1e-10)
        targets = rng.normal(size=(6, 4, 4))
        result = predict_history(visible, hidden, targets, 2)
        targets[2] = np.nan
        masked = predict_history(visible, hidden, targets, 2)
        self.assertEqual(len(result), 48)
        for k, r in result.items():
            self.assertTrue(np.isfinite(r).all())
            np.testing.assert_array_equal(r, masked[k])

    def test_null_space_controls(self):
        groups = REPORT["groups"]
        for g in groups:
            self.assertEqual(sum(g["residual"]["controlHistogram"]), 44)
        for name, total in [("prior", 11), ("scores", 12), ("null", 13), ("shift", 10)]:
            self.assertEqual(sum(g["residual"][name]["matches"] for g in groups), total)
        self.assertEqual(sum(g["residual"]["null"]["matches"] for g in groups[1:]), 12)
