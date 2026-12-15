import unittest

import numpy as np
from ud_selectors import count, proposals, signals


class SelectorTests(unittest.TestCase):
    def test_choice_before_keys_and_abstention(self):
        z = [[4, 1, 0, 2], [0, 2, 1, 0]]
        candidates = proposals(1, z, [[0, 0, 0, 1]], False)
        self.assertEqual(list(candidates.values()), [0, 0, 3, 2, None])
        self.assertEqual(count([(0, 1, candidates)], [0])["H33.1"]["reachableWrong"], 1)
        self.assertEqual(count([(0, 1, candidates)], [1])["H33.1"]["exposedCorrect"], 1)
        self.assertIsNone(proposals(3, z, z[:1], True)["H33.1"])
        self.assertEqual(proposals(1, z, z[:1], True)["H36"], 0)

    def test_trigger_requires_two_real_windows(self):
        x = np.ones((64, 64))
        z = np.zeros((64, 4))
        self.assertEqual(signals(x, z, list(range(32)) * 2), (1., 29, 0.))
        with self.assertRaises(ValueError):
            signals(x[1:], z, [0] * 64)
