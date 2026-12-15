"""Portable replay checks using artificial sequences only."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

from research.screen.interference_memory import (
    OBSERVATIONS,
    PLAN,
    choose,
    coverage,
    evaluate,
    load_observations,
    matched,
    packed_keys,
    rounds,
)


class InterferenceMemoryTests(unittest.TestCase):
    def setUp(self):
        # One anchor. Both prior nines match a one-token suffix. Only the older block is exact.
        self.x = np.array([[9, 1, 2, 3, 9, 4, 5, 6, 9, 1, 2, 3, 9]])
        self.h = np.ones((1, 13, 9))
        self.h[0, 4] = -1
        self.h[0, 8] = 0

    def test_digest_precedes_array_loading(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(np, "load") as reader:
            directory = Path(tmp)
            audit = {
                "plan": PLAN,
                "observations": OBSERVATIONS,
                "projection": "hidden",
                "positions": 3078,
                "interventions": 1,
                "replayD1": True,
            }
            (directory / "audit.json").write_text(json.dumps(audit))
            (directory / "observations.npz").write_bytes(b"corrupt")
            with self.assertRaisesRegex(ValueError, "digest"):
                load_observations(directory)
            (directory / "audit.json").write_text(json.dumps(dict(audit, projection="other")))
            with self.assertRaisesRegex(ValueError, "metadata"):
                load_observations(directory)
            reader.assert_not_called()

    def test_packed_signs_zero_and_donor_boundary(self):
        keys = packed_keys(self.h[0, :9])
        self.assertEqual((keys[0] ^ keys[4]).bit_count(), 9)
        self.assertEqual(keys[0], keys[8])
        self.assertEqual(choose(self.x[0, :9], keys), (1, [0, 4], 4, 0))
        self.assertEqual(choose(self.x[0, :9], [0] * 9), (1, [0, 4], 4, 4))
        # A match three tokens ago cannot provide a full four-token block.
        self.assertEqual(choose([7, 9, 4, 3, 9], [0] * 5), (0, [], None, None))

    def test_longest_suffix_precedes_similarity(self):
        prefix = [7, 9, 1, 2, 3, 9, 5, 6, 7, 9]
        keys = [0] * len(prefix)
        keys[1] = 255
        self.assertEqual(choose(prefix, keys), (2, [1], 1, 1))
        self.assertEqual(matched([1, 2, 9, 4], [1, 2, 3, 4]), 2)

    def test_alignment_and_future_blindness(self):
        result = evaluate(self.h, self.x, self.x)
        self.assertEqual(
            result["ambiguous"],
            {
                "anchors": 1,
                "eligible": 1,
                "textExact": 0,
                "binaryExact": 1,
                "gained": 1,
                "lost": 0,
                "textMatched": 0,
                "binaryMatched": 4,
            },
        )
        self.assertEqual(result["nonOverlap"]["fullPositions"], 5)
        self.assertEqual(result["nonOverlap"]["savedRounds"], 0)
        self.assertEqual(result["nonOverlap"]["fullSavedRounds"], 4)
        self.h[0, 9:] = -1
        self.assertEqual(evaluate(self.h, self.x, self.x), result)
        self.h[0, 8] = -1
        self.assertEqual(evaluate(self.h, self.x, self.x)["overall"]["binaryExact"], 0)

    def test_censor_at_first_intervention(self):
        sample = self.x.copy()
        sample[0, 12] += 1
        result = evaluate(self.h, self.x, sample)
        self.assertEqual(result["ends"], [12])
        self.assertEqual(result["overall"]["anchors"], 0)
        self.assertIsNone(result["nonOverlap"]["serialBreakEven"])
        self.h[0, 12] = np.nan
        self.assertEqual(evaluate(self.h, self.x, sample), result)
        with self.assertRaises(ValueError):
            evaluate(self.h, self.x, self.x)
        sample[0, 2] += 1
        result = evaluate(self.h, self.x, sample)
        self.assertEqual(result["ends"], [2])
        self.assertEqual(result["nonOverlap"]["fullPositions"], 0)

    def test_donors_never_cross_prompts(self):
        x = np.concatenate((self.x, np.arange(1, 14)[None, :]))
        h = np.concatenate((self.h, self.h))
        result = evaluate(h, x, x)
        self.assertEqual(result["overall"]["anchors"], 2)
        self.assertEqual(result["overall"]["eligible"], 1)
        self.assertEqual(result["nonOverlap"]["binary"]["singles"], 1)

    def test_early_late_boundary_and_identical_blocks(self):
        x = np.ones((1, 137), dtype=int)
        result = evaluate(np.ones((1, 137, 8)), x, x)
        self.assertEqual(result["early"]["anchors"], 1)
        self.assertEqual(result["late"]["anchors"], 124)
        self.assertEqual(result["ambiguous"]["anchors"], 0)

    def test_same_block_different_positions(self):
        # Two complete past blocks, same contents, equal suffix lengths.
        x = np.array([[5, 9, 1, 2, 3, 4, 6, 9, 1, 2, 3, 4, 7, 9, 1, 2, 3, 4]])
        h = np.ones((1, len(x[0]), 8))
        self.assertEqual(choose(x[0, :14], [0] * 14)[1], [1, 7])
        self.assertEqual(evaluate(h, x, x)["ambiguous"]["anchors"], 0)

    def test_rounds_distinguish_abstention_failure_and_tail(self):
        result = rounds([None, 0, 2, 4, 4, 4], 10)
        self.assertEqual(result["histogram"], [1, 0, 1, 0, 1])
        self.assertEqual((result["singles"], result["attempts"]), (1, 3))
        self.assertEqual((result["tail"], result["tailSingles"]), (4, 0))
        self.assertEqual(
            result["fullRounds"] + sum(i * n for i, n in enumerate(result["histogram"])), 10
        )

    def test_chains_require_both_bridges(self):
        x = (9, 1, 2, 0, 2, 3, 4, 0, 9, 1, 2, 3, 4)
        self.assertEqual(
            coverage(x), {"novel": 1, "chainable": 1, "unrestrictedPairs": 1, "longest": 2}
        )
        self.assertEqual(
            coverage((8,) + x[1:]),
            {"novel": 1, "chainable": 0, "unrestrictedPairs": 1, "longest": 2},
        )
        self.assertEqual(
            coverage((1, 2, 3, 4, 0, 0, 0, 0, 9, 1, 2, 3, 4)),
            {"novel": 0, "chainable": 0, "unrestrictedPairs": 0, "longest": 4},
        )
