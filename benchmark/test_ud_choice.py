"""Synthetic outputs for the separate expression diagnostic."""

import unittest
from ud_choice import leading, summary


class ChoiceTests(unittest.TestCase):
    def test_require_one_clear_first_line(self):
        for x in ("A or B", "possibly D", "C. A sentence", "A B", "", "Answer: B"):
            self.assertEqual(leading(x), (None, False))
        self.assertEqual(leading("**B**\n\nC is unlikely."), ("B", False))
        self.assertEqual(leading("B\n\nThe correct answer is **D**."), ("B", True))
        self.assertEqual(leading("\\boxed{A}\n\nB"), ("A", True))

    def test_separate_letter_gains_from_other_recoveries(self):
        inputs = {("Original", i): pair for i, pair in enumerate(
            [("invalid", "correct"), ("wrong", "wrong"), ("unfinished", "unknown"), ("correct", "correct")])}
        for i in range(3):
            inputs["H1", i] = ("correct", "correct")
        inputs["H1", 3] = ("invalid", "correct")
        a, b = summary(inputs, [{"suite": "synthetic", "ids": range(4)}], ["Original", "H1", "H2"])
        self.assertEqual(a["strictCorrect"], 1)
        self.assertEqual(a["invalidLead"]["correct"], 1)
        self.assertEqual(b["changes"], dict(formatOnly=1, choiceChanged=1, unresolvedGain=1,
                                            formatLoss=1, choiceLoss=0, unresolvedLoss=0))
