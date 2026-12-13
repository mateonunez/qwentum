"""Synthetic trials only. No model, task environments or private answers are loaded."""

import json
import unittest

from transfer_pilot import PILOT, PLAN, design, review, trials

P = json.loads(PILOT.read_bytes())


def fixture(group="deepswe"):
    return [
        {"suite": suite, "variant": "Original", "id": task, "cap": cap, "end": "submitted", "reward": 0}
        for suite, task, cap in trials(P) if suite == group
    ]


class Pilot(unittest.TestCase):
    def test_exact_schedule_and_immutable_reference(self):
        catalog = json.loads(PLAN.read_bytes())
        self.assertEqual(design(catalog, P["variants"][0]), P)
        cases = list(trials(P))
        self.assertEqual(len(set(cases)), 42)
        self.assertEqual([x[2] for x in cases], [4096] * 14 + [8192] * 14 + [16384] * 14)
        self.assertEqual([(a, b) for a, b, _ in cases[:14]] * 3, [(a, b) for a, b, _ in cases])

    def test_no_result_infrastructure_and_partial_results(self):
        cases = fixture()
        self.assertEqual(review(P, "deepswe", cases)["reason"], "no-complete-solve")
        cases[-1]["reward"] = 1
        self.assertEqual(review(P, "deepswe", cases[1:])["reason"], "incomplete")
        cases[0]["end"] = "infrastructure"
        self.assertEqual(review(P, "deepswe", cases)["reason"], "incomplete")
        for extra in [cases[-1], dict(cases[0], variant="H16"), dict(cases[0], cap=6000)]:
            with self.assertRaises(ValueError):
                review(P, "deepswe", [extra, *cases])

    def test_same_score_different_solves_is_not_a_plateau(self):
        cases = fixture("terminal")
        cases[0]["reward"] = cases[3]["reward"] = cases[4]["reward"] = 1
        self.assertIsNone(review(P, "terminal", cases)["budget"])
        cases[2]["reward"] = cases[5]["reward"] = 1
        self.assertEqual(review(P, "terminal", cases)["budget"], 8192)
        cases[0]["reward"] = 0.3
        with self.assertRaises(ValueError):
            review(P, "terminal", cases)

    def test_tied_caps_with_too_many_cutoffs(self):
        cases = fixture()
        for i, row in enumerate(cases):
            row["reward"] = int(i % 6 == 0)
            if i % 6 >= 3:
                row["end"] = "limit"
        self.assertIsNone(review(P, "deepswe", cases)["budget"])
        cases[-1]["end"] = "submitted"
        self.assertEqual(review(P, "deepswe", cases)["budget"], 16384)

    def test_partial_projects_use_mean_and_full_solves(self):
        cases = fixture("nl2repo")
        cases[0]["reward"] = cases[6]["reward"] = cases[12]["reward"] = 1
        cases[1]["reward"], cases[7]["reward"], cases[13]["reward"] = 0.1, 0.75, 0.75
        self.assertEqual(review(P, "nl2repo", cases)["budget"], 8192)


if __name__ == "__main__":
    unittest.main()
