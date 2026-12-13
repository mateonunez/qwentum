"""Portable checks on the numerical contracts. No benchmark inputs or native dependencies."""

import hashlib
import json
import unittest

import numpy as np

from research.screen.future_weights import (
    HERE,
    correction,
    first,
    fit,
    quantized,
    replay,
)


class FutureWeightsTest(unittest.TestCase):
    def test_hash_chain(self):
        prior = HERE / "future-weights-v1.json"
        report = json.loads(prior.read_text())
        sensitivity = json.loads((HERE / "future-refit-v2.json").read_text())
        self.assertEqual(
            sensitivity["prior"], hashlib.sha256(prior.read_bytes()).hexdigest()
        )
        self.assertEqual(
            sensitivity["implementation"],
            hashlib.sha256((HERE / "future_refit.py").read_bytes()).hexdigest(),
        )
        self.assertEqual(
            report["sources"]["research/screen/future_weights.py"],
            hashlib.sha256((HERE / "future_weights.py").read_bytes()).hexdigest(),
        )
        for policy in report["P101"]["policies"].values():
            for name, total in policy["total"].items():
                self.assertEqual(total, sum(r[name] for r in policy["perTrace"]))

    def test_unit_margin_does_not_prevent_earlier_stops(self):
        anchors = np.eye(2, 3)
        gaps = np.array([-2.0, -3.0])
        delta = correction(anchors, gaps)
        np.testing.assert_allclose(anchors @ delta + gaps, [1, 1])
        self.assertEqual(delta[2], 0)
        self.assertEqual(
            first(np.array([[0, 1, 1], [0, -1, 0], [1, 1, 1]])), [1, None, 0]
        )

    def test_quantization_blocks_do_not_mix(self):
        x = np.r_[np.zeros(32), np.linspace(-2, 2, 32)]
        q = quantized(x)
        np.testing.assert_equal(q[:32], 0)
        np.testing.assert_allclose(x, q, atol=0.009)

    def test_excluded_outcomes_cannot_influence_gate_fitting(self):
        rng = np.random.default_rng(42)
        toy = []
        for _ in range(6):
            ids = np.arange(20) % 4
            labels = rng.integers(0, 5, 20)
            table = [(j * 5, int(s + 1), 4, int(labels[j])) for j, s in enumerate(ids)]
            toy.append((table, rng.normal(size=(20, 64)), ids, labels))
        before = replay(toy, 600)["policies"]["row"]["perTrace"][0]
        toy[0][-1][:] = 999
        after = replay(toy, 600)["policies"]["row"]["perTrace"][0]
        self.assertEqual(before, after)
        self.assertEqual(fit(toy[1:])[1].shape, (64,))
