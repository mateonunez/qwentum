"""Portable controls with synthetic committed prefixes only."""

import hashlib
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from research.screen.interference_controls import (
    KEY_BITS,
    SHUFFLES,
    SOURCE,
    aligned32,
    candidates,
    evaluate,
    lag_indices,
    lengths,
    load,
    prefixes,
    shuffles,
)


def toy():
    # At t=8 the latest occurrence (4) can donate through t and loses to donor 0.
    seq = np.array([[7, 1, 2, 3, 7, 9, 8, 6, 7, 1, 2, 3, 7]])
    states = np.ones((*seq.shape, KEY_BITS), dtype=np.float32)
    states[0, 4] *= -1
    return states, seq


class InterferenceControlsTest(unittest.TestCase):
    def test_only_complete_windows_before_the_first_intervention(self):
        h, x = toy()
        a = evaluate(h, x, x)
        self.assertEqual(a["ambiguous"]["anchors"], 1)
        self.assertEqual(a["ambiguous"]["policies"]["sign"]["exact"], 1)
        self.assertEqual(a["ambiguous"]["policies"]["recent"]["matched"], 0)
        self.assertEqual(a["compressed"]["meanExact"], 1)
        self.assertEqual(a["lagged"]["anchors"], 0)
        h[:, 9:] *= -1
        self.assertEqual(a, evaluate(h, x, x))
        changed = x.copy()
        changed[0, 12] += 1
        empty = evaluate(h, x, changed)
        self.assertEqual(empty["ambiguous"]["anchors"], 0)
        self.assertEqual(empty["shuffled"], [])
        self.assertIsNone(empty["compressed"])

    def test_prefix_recurrence_matches_direct_counting(self):
        x = np.random.default_rng(42).integers(0, 3, size=47)
        sample = x.copy()
        sample[28] += 1
        seen = []
        for t, suffix, _ in prefixes(x, sample):
            seen.append(t)
            self.assertEqual(len(suffix), t - 3)
            for s, length in enumerate(suffix):
                expected = 0
                while s >= expected and x[s - expected] == x[t - expected]:
                    expected += 1
                self.assertEqual(length, expected)
        self.assertEqual(seen, list(range(8, 24)))

    def test_shifts_cannot_wrap_and_restriction_precedes_ranking(self):
        suffix = np.zeros(13, dtype=int)
        suffix[[3, 8, 11]] = [3, 2, 2]
        prefix = np.arange(17)
        self.assertIsNone(candidates(prefix, suffix))
        d, _, best = candidates(prefix, suffix, minimum=8)
        self.assertEqual(d.tolist(), [11, 8])
        self.assertEqual(best, 2)
        keys = np.ones((17, 8), bool)
        self.assertEqual(set(lag_indices(keys, d).values()), {0})
        with self.assertRaises(ValueError):
            lag_indices(keys, np.array([3]))
        with self.assertRaises(ValueError):
            candidates(prefix, suffix[:-1])

    def test_repeated_span_censor_and_consecutive_matches(self):
        x = np.arange(40) % 8
        self.assertEqual(
            [t for t, _, clean in prefixes(x, x) if clean],
            list(range(8, 15)),
        )
        self.assertEqual(
            lengths([[1, 7, 3, 4], [6, 2, 3, 4], [1, 2, 3, 4]], [1, 2, 3, 4]).tolist(),
            [1, 0, 4],
        )

    def test_temporal_shuffle_only_exchanges_eligible_keys(self):
        def draw(width):
            return shuffles(
                np.array([1, 2, 3]),
                np.array([56, 52, 16]),
                60,
                np.random.default_rng(1),
                width,
            )

        self.assertEqual(set(draw(0)), {0, 1, 2})
        self.assertEqual(len(draw(32)), SHUFFLES)
        self.assertEqual(set(draw(32)), {2})

    def test_aligned_comparator_preceding_tokens_and_recency(self):
        # The 32 positions immediately before the suffix align better at the older donor.
        prefix = [5, 6, 8, 2, 1, 3, 7, 2, 5, 6, 9, 2]
        self.assertEqual(aligned32(prefix, [7, 3], 1), 1)
        self.assertEqual(aligned32([7] * 100, [90, 40], 1), 0)

    def test_corrupt_file_rejected_even_with_matching_local_audit(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)
            data = b"wrong capture"
            (path / "observations.npz").write_bytes(data)
            (path / "audit.json").write_text(
                json.dumps(
                    {
                        "plan": SOURCE,
                        "projection": "hidden",
                        "observations": hashlib.sha256(data).hexdigest(),
                    }
                )
            )
            with self.assertRaisesRegex(ValueError, "Wrong development capture"):
                load(path)
