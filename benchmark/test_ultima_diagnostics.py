"""Small synthetic fixtures. No cache, model or inference required."""

import unittest

import numpy as np

from ultima_diagnostics import SLACK, first_correct, first_hit, prefix_signs, solve_prefix, spectra


class FirstStopTests(unittest.TestCase):
    def test_strict_positive_includes_initial_token(self):
        self.assertEqual(first_hit(np.array([1, 0, 1])), 0)
        self.assertEqual(first_hit(np.array([-1, 0, 0.1, 2])), 2)
        self.assertIsNone(first_hit(np.array([-1, 0])))

    def test_only_fixed_correct_checkpoints_are_targets(self):
        labels = [
            {"question": 0, "t": 256, "status": "correct"},
            {"question": 0, "t": 128, "status": "correct"},
            {"question": 0, "t": 12, "status": "correct"},
            {"question": 1, "t": 128, "status": "wrong"},
        ]
        self.assertEqual(first_correct(labels, [128, 256], 2), [128, None])
        np.testing.assert_array_equal(prefix_signs([1, None], 3), [[-1, 1, 0], [-1, -1, -1]])

    def test_adds_multiple_batches_and_excludes_a_whole_question(self):
        h = np.eye(40).reshape(2, 20, 40)
        gaps = np.zeros((2, 20))
        signs = prefix_signs([18, None], 20)
        signs[1] = 0
        gaps[1] = 100
        result = solve_prefix(h, gaps, signs)
        np.testing.assert_allclose(result.reshape(2, 20), SLACK * signs)

    def test_phase_cancellation_changes_coherent_peak_only(self):
        t = 2 * np.pi * np.arange(512)
        a, b = np.cos(t / 32), 0.5 * np.cos(t / 64)
        peaks = spectra(np.stack([a + b, -a + b])[:, :, None])
        self.assertEqual(peaks["power"]["period"], 32)
        self.assertEqual(peaks["coherent"]["period"], 64)
        self.assertEqual(peaks["coherent"]["heldOut"], [32, 32])


if __name__ == "__main__":
    unittest.main()
