"""Small synthetic invariants. No models or GPQA files are opened by these tests."""

import unittest

import numpy as np

from research.screen.replay import exit_policy, replay, verify


class ReplayTest(unittest.TestCase):
    def test_prefix_and_rejection(self):
        tokens = np.array([1, 2, 1, 2, 1, 5, 1, 6])
        states = np.arange(16).reshape(8, 2)
        seen = []

        def pick(prefix, positions, available):
            self.assertEqual(len(prefix), len(available))
            self.assertTrue(all(positions < len(prefix) - 1))
            self.assertTrue(all(prefix[positions] == prefix[-1]))
            seen.append(len(prefix))
            return positions[0]

        trial = verify(tokens, states, pick)
        self.assertEqual([3, 5, 7], seen)
        self.assertEqual(trial["rounds"], 7)
        self.assertEqual(trial["sequence"], verify(tokens, states, None)["sequence"])
        self.assertEqual(verify(tokens, states, lambda *_: None)["offers"], 0)
        with self.assertRaises(ValueError):
            verify(tokens, states, lambda *_: 99)

    def test_exit_uses_only_visible_checkpoints_and_charges_probes(self):
        z = np.eye(4)[[0, 1, 2, 3, 0, 1]]
        trace = {
            "generationMs": 1024,
            "end": 1024,
            "points": [{"t": t, "ms": 3} for t in (0, 64, 128, 256, 512, 1024)],
        }

        def decide(prefix, angle):
            return 0 if len(prefix) == 2 else None

        row = exit_policy(z, trace, 1, np.pi, decide)
        self.assertEqual(
            (row["ms"], row["reasoning"], row["status"]), (70, 64, "wrong")
        )
        fallback = exit_policy(z, trace, 1, np.pi, lambda *_: None)
        self.assertEqual((fallback["ms"], fallback["status"]), (1039, "correct"))
        self.assertEqual(exit_policy(z, trace, 1, None)["ms"], 1027)
        with self.assertRaises(ValueError):
            exit_policy(z, trace, 1, np.pi, lambda *_: -1)

    def test_duplicate_and_capacity_checks_precede_data_access(self):
        with self.assertRaises(ValueError):
            replay({"duplicate": None}, {"duplicate": None})
        with self.assertRaises(ValueError):
            replay({str(i): None for i in range(101)})


if __name__ == "__main__":
    unittest.main()
