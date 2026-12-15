"""Portable fixtures for the P119 selector and its timing confound."""

import unittest
from .first_divergence import CLOSE, EOS, assignments, route


class FirstDivergenceTest(unittest.TestCase):
    def test_decision_is_fixed_at_the_first_disagreement(self):
        for x, y, expected in ((7, CLOSE, "close"), (7, 9, "continue"), (CLOSE, 7, "keep")):
            for suffix in ([], [CLOSE], [3, 5, CLOSE]):
                self.assertEqual(route([1, x, *suffix], [1, y, 4, 2]), (expected, 1))

    def test_common_stops_and_incomplete_pairs(self):
        self.assertEqual(route([8, CLOSE, 3], [8, CLOSE, 9]), ("keep", 1))
        self.assertEqual(route([1, 2], [1, 2]), ("keep", 1))
        self.assertEqual(route([next(iter(EOS))], [CLOSE]), ("keep", 0))
        for x, y in (([], []), ([7], [7, 8])):
            with self.assertRaises(ValueError):
                route(x, y)

    def test_frozen_time_bins_can_explain_zero_losses(self):
        # Each panel chooses one path. The alternatives include one loss and one expensive path.
        rows = [
            ("gpqa-short", 79, True, 1, 0, -6),
            ("gpqa-short", 80, False, -1, 1, -8),
            ("gpqa-long", 80, True, 0, 0, -2),
            ("gpqa-long", 80, False, 1, 0, 0),
        ]
        self.assertEqual(assignments(rows, False), dict(total=4, noLoss=2, affordable=3, matched=1))
        self.assertEqual(assignments(rows, True), dict(total=2, noLoss=2, affordable=1, matched=1))
