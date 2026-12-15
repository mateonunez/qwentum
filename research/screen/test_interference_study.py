"""Portable checks on the public counts and on a synthetic causal prefix."""

import json
import unittest
from pathlib import Path

import numpy as np

from .interference_study import budget, check


class LedgerTest(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(Path(__file__).with_name("interference-memory-v1.json").read_text())

    def test_equal_length(self):
        check(self.data)
        base = self.data["replay"]["nonOverlap"]
        self.assertEqual(base["fullSavedRounds"], base["savedRounds"] +
                         base["text"]["tailSingles"] - base["binary"]["tailSingles"])

    def test_reject_inconsistent_reports(self):
        self.data["budget"][2]["aligned"]["checks"] += 1
        with self.assertRaisesRegex(ValueError, "horizon"):
            check(self.data)
        self.data["controls"]["ambiguous"]["policies"]["sign"]["exact"] += 1
        with self.assertRaisesRegex(ValueError, "replay"):
            check(self.data)
        self.data["readout"]["anchors"] += 1
        with self.assertRaisesRegex(ValueError, "populations"):
            check(self.data)

    def test_abstentions_and_tail(self):
        h = np.ones((1, 21, 3))
        x = np.arange(21)[None, :]
        for row in budget(h, x, [19]):
            for k in ("text", "aligned", "binary"):
                self.assertEqual(row[k], dict(singles=11, checks=0, matched=0, rejected=0))
        repeated = budget(h, x * 0, [19])
        self.assertEqual(repeated[0]["binary"], dict(singles=1, checks=2, matched=8, rejected=0))
        self.assertGreater(repeated[-1]["text"]["singles"], 1)
