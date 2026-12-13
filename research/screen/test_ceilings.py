"""Exhaustive checks on short synthetic strings for the analytical screen."""

import itertools
import unittest

import numpy as np

from research.screen.ceilings import bounds
from research.screen.challengers import contenders


class BoundTests(unittest.TestCase):
    def test_strict_rivals_and_ties(self):
        scores = np.array([[2, 1, 3, 5, 1, 4], [4, 4, 5, 5, 1, 0]])
        self.assertEqual(contenders(scores, 4).sum(axis=1).tolist(), [4, 4])
        self.assertEqual(contenders(scores, 1).sum(axis=1).tolist(), [1, 2])
        # Removing competitors can only help each target.
        self.assertTrue(
            (contenders(scores, 3)[:, :4] <= contenders(scores[:, :4], 3)).all()
        )

    def test_oracle_matches_all_legal_draft_schedules(self):
        for n in range(1, 9):
            for x in itertools.product(range(2), repeat=n):
                result = bounds([x])
                eligible = [
                    t
                    for t in range(n - 1)
                    if any(x[j : j + 2] == x[t : t + 2] for j in range(t))
                ]
                best = max(
                    len(choices)
                    for size in range(len(eligible) + 1)
                    for choices in itertools.combinations(eligible, size)
                    if all(b - a >= 2 for a, b in itertools.pairwise(choices))
                )
                self.assertEqual(result["copy"], [best])
                for table in itertools.product(range(2), repeat=2):
                    i = hits = offers = 0
                    while i + 1 < n:
                        matched = table[x[i]] == x[i + 1]
                        hits += int(matched)
                        offers += 1
                        i += 1 + int(matched)
                    self.assertLessEqual(hits, result["table"])
                    self.assertGreaterEqual(offers, n - hits - 1)

    def test_no_donors_across_questions(self):
        result = bounds([[1, 2], [1, 2], [1, 3]])
        self.assertEqual(result["copy"], [0, 0, 0])
        self.assertEqual(result["table"], 2)
        self.assertEqual(result["tokens"], 6)

    def test_recent_window_and_offset(self):
        self.assertEqual(bounds([list(range(17)) + [0]])["recent"], [0])
        self.assertEqual(bounds([list(range(16)) + [0]])["recent"], [1])
        self.assertEqual(bounds([[0, 1, 2, 3, 0, 1]])["repeat"], [1])
