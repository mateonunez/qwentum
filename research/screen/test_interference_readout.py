"""Synthetic tests of causal memory writes, scoring and local novelty."""

import tempfile
import unittest
from pathlib import Path

import numpy as np

from research.screen.interference_readout import BlockMemory, _read, evaluate, replay


class ReadoutTests(unittest.TestCase):
    def test_write_only_after_four_successors(self):
        memory = BlockMemory(3)
        for token in [1, 2, 1, 1]:
            memory.commit(token, np.ones(3))
            self.assertEqual(memory.predict(), ({}, set()))
        memory.commit(1, np.ones(3))
        offers, slate = memory.predict()
        self.assertEqual(slate, {(2, 1, 1, 1)})
        self.assertEqual(set(offers.values()), slate)
        self.assertEqual(memory.donors[1], [0])

    def test_no_same_token_donor_abstains_except_global_and_fallback(self):
        memory = BlockMemory(2)
        for token in range(5):
            memory.commit(token, np.ones(2))
        offers, slate = memory.predict()
        self.assertEqual(slate, set())
        self.assertEqual(set(offers), {"globalSum", "globalMean", "globalBinary", "fallbackMean"})
        self.assertEqual(offers["fallbackMean"], offers["globalMean"])

    def test_signed_readout_equals_dense_one_hot_update(self):
        # Two writes to the first block and one to the second.
        blocks = [(1, 2, 3, 4), (4, 3, 2, 1), (1, 2, 3, 4)]
        keys = np.array([[1, 1, 1, -1, 1], [1, 1, 1, 1, 1], [1, 1, -1, 1, 1]])
        query = np.ones(5, dtype=int)
        matrix = np.zeros((2, 5), dtype=int)
        for row, key in zip([0, 1, 0], keys, strict=True):
            matrix[row] += key
        read = matrix @ query
        summed, mean, count = _read(blocks, (keys @ query).tolist())
        self.assertEqual(summed, blocks[read.argmax()])
        self.assertEqual(mean, blocks[(read / [2, 1]).argmax()])
        self.assertNotEqual(summed, mean)
        self.assertEqual(count, blocks[0])

    def test_nearest_key_before_drawing_current_token_and_zero_sign(self):
        memory = BlockMemory(3)
        for t, token in enumerate([1, 2, 2, 2, 2, 1, 3, 3, 3, 3, 1]):
            memory.commit(token, np.full(3, 0 if t in (0, 10) else -1))
        offers, slate = memory.predict()
        self.assertEqual(len(slate), 2)
        self.assertEqual(offers["frequency"], (3, 3, 3, 3))
        self.assertEqual(offers["binary"], (2, 2, 2, 2))
        self.assertEqual(offers["suffixSum"], offers["binary"])
        self.assertEqual(offers["fallbackMean"], offers["binary"])

    def test_position_readout_can_compose_a_novel_block(self):
        tokens = np.array([[1, 2, 2, 3, 3, 9, 1, 2, 3, 2, 2, 8, 1, 3, 2, 2, 2, 7, 1, 2, 2, 2, 2]])
        result = evaluate(np.ones((*tokens.shape, 3)), tokens, tokens)
        self.assertEqual(result["positionalNovelReach"], 1)
        self.assertEqual(result["policies"]["positionSum"]["novelFull"], 1)
        self.assertEqual(result["policies"]["binary"]["novelFull"], 0)

    def test_censor_at_first_mismatch_and_reset_prompts(self):
        tokens = np.full((2, 24), 7)
        h = np.ones((*tokens.shape, 3))
        sample = tokens.copy()
        sample[:, 18] = 8
        expected = evaluate(h[:, :18], tokens[:, :18], sample[:, :18])
        h[:, 18:] = np.nan
        self.assertEqual(evaluate(h, tokens, sample), expected)
        self.assertEqual(expected["anchors"], 12)
        self.assertEqual(expected["policies"]["suffixSum"]["roundsPerPrompt"], [2, 2])
        with self.assertRaises(ValueError):
            evaluate(h, tokens, tokens)

    def test_bad_digest_rejected_before_unpacking(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "observations.npz"
            path.write_bytes(b"synthetic")
            with self.assertRaisesRegex(ValueError, "digest mismatch"):
                replay(path)
