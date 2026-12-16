"""Portable checks for the repair diagnostic. No checkpoint, trace or local service needed."""

import json
import unittest

import numpy as np

from . import repair_direction as rd
from .convergence_contract import HERE


class RepairGeometry(unittest.TestCase):
    def test_windows_end_at_t_and_t_minus_16(self):
        z = np.zeros((32, 4))
        z[8:16, 0] = 2
        z[24:, 1] = 1
        z[:8] = z[16:24] = [50, 0, 0, 0]
        delta, recent, shift = rd.movement(z)
        expected = rd.softmax([0, 1, 0, 0])
        np.testing.assert_allclose(recent, expected)
        np.testing.assert_allclose(delta, expected - rd.softmax([2, 0, 0, 0]))
        np.testing.assert_allclose(shift, [-1.75, 1.25, 0.25, 0.25])
        # Each projection has an arbitrary common offset.
        np.testing.assert_allclose(rd.movement(z + np.arange(32)[:, None]), (delta, recent, shift))
        for bad in (z[:-1], z[:, :3], np.full_like(z, np.nan)):
            with self.assertRaises(ValueError):
                rd.movement(bad)

    def test_projection_and_relabeling(self):
        prior = np.array([[0.7, 0.1, 0.1, 0.1], [0.25] * 4])
        delta = np.array([[0.2, 0.1, -0.3, 0]] * 2)
        a, r = rd.decompose(delta, prior)
        np.testing.assert_allclose(a, np.sum(prior * delta, axis=1), atol=1e-14)
        np.testing.assert_allclose(np.sum((prior - 0.25) * r, axis=1), 0, atol=1e-14)
        np.testing.assert_allclose(r[1], delta[1])
        perm = [3, 1, 0, 2]
        ap, rp = rd.decompose(delta[:, perm], prior[:, perm])
        np.testing.assert_allclose(ap, a, atol=1e-14)
        np.testing.assert_allclose(rp, r[:, perm], atol=1e-14)

    def test_same_winner_can_be_robust_or_sensitive_to_remaining_mass(self):
        rows = [rd.Transition(0, i, 32, 0, 0, "wrong", "wrong") for i in range(2)]
        d = np.array([[0.1, -0.3, 0.1, 0.1], [0.0] * 4])
        for p, expected in (([0.85, 0.05, 0.05, 0.05], 1), ([0.7, 0.1, 0.1, 0.1], 0)):
            bounds = rd.leader_control(rows, d, np.array([p]), [(0, 1), (1, 0)])
            self.assertEqual(bounds, 2 * expected)


class RepairEndpoints(unittest.TestCase):
    def test_only_different_seeds_same_question_clock_and_initial_error(self):
        rows = [
            rd.Transition(0, 1, 64, 0, 1, "wrong", "correct"),
            rd.Transition(0, 2, 64, 0, 2, "wrong", "wrong"),
            rd.Transition(0, 3, 64, 0, 0, "wrong", "wrong"),
            rd.Transition(1, 2, 64, 0, 2, "wrong", "wrong"),
            rd.Transition(0, 2, 32, 0, 2, "wrong", "wrong"),
            rd.Transition(0, 4, 64, 3, 2, "wrong", "wrong"),
            rd.Transition(0, 5, 64, 0, None, "wrong", "invalid"),
            rd.Transition(0, 6, 64, None, 1, "unfinished", "correct"),
        ]
        change, repair = rd.paired(rows)
        self.assertEqual(change, [(0, 2), (1, 2)])
        self.assertEqual(repair, [(0, 1)])
        coverage = rd.coverage(rows, [(0, 1), (0, 2), (0, 5), (0, 6)])
        self.assertEqual(coverage["readable"], 3)
        self.assertEqual(coverage["bothWrongAndSwitch"], 2)
        self.assertEqual(coverage["sameWrongBothSwitch"], 1)
        self.assertEqual(rd.paired(rows, same_option=False), ([(0, 2), (1, 2), (5, 2)], []))
        with self.assertRaises(ValueError):
            rd.paired([rows[0], rows[0]])

    def test_unavailable_contrast_and_unknown_destination(self):
        rows = [rd.Transition(0, 0, 32, 2, None, "wrong", "unfinished")]
        pair = rd.concordance([], rows, [])
        self.assertIsNone(pair["credit"])
        self.assertIsNone(pair["macro"])
        self.assertIsNone(rd.destination(rows, [None])["repair"]["hits"])
        self.assertEqual(rd.solo(rows, [0.1])["rise"]["unresolved"], 1)
        self.assertIsNone(rd.natural_check([], {"r": []}, {}, [])["hits"]["r"]["natural"])

    def test_grades_are_consistent_with_semantic_options(self):
        for args in (
            (1, None, "wrong", "correct"),
            (1, 1, "wrong", "correct"),
            (0, 1, "invalid", "wrong"),
            (2, 3, "correct", "correct"),
            (4, 0, "wrong", "wrong"),
        ):
            with self.assertRaises(ValueError):
                rd.Transition(0, 0, 32, *args)

    def test_group_mean_and_ties(self):
        rows = [rd.Transition(i, s, 32, 0, 1, "wrong", "correct") for i in range(2) for s in range(3)]
        result = rd.concordance([(0, 1), (0, 2), (3, 4)], rows, [1, 0, 1, 0, 1, 0])
        self.assertEqual(result["events"], 2)
        self.assertEqual(result["credit"], 1.5)
        self.assertEqual(result["macro"], 0.375)
        guesses = rd.winners(np.array([[0.0, 0.3, 0.3, 0.0], [1, 2, 1, 1]]))
        self.assertEqual(guesses, [None, 1])
        self.assertEqual(rd.destination(rows[:2], guesses)["repair"], {"n": 2, "hits": 1, "abstained": 1})

    def test_natural_choice_and_key_have_different_denominators(self):
        rows = [rd.Transition(0, i, 128, 1, 2, "wrong", "correct") for i in range(2)]
        natural = {(0, 0): {"status": "wrong", "option": 0}, (0, 1): {"status": "unfinished", "option": None}}
        summary = rd.natural_check(rows, {"r": [2, 2]}, natural, [2])
        self.assertEqual((summary["paths"], summary["explicit"]), (2, 1))
        self.assertEqual(summary["hits"]["r"], {"natural": 0, "key": 2})


class PublishedRepairAudit(unittest.TestCase):
    def test_frozen_source_and_denominators(self):
        data = json.loads((HERE / "repair-direction-v1.json").read_bytes())
        self.assertEqual(data["study"], json.loads((HERE / "native-study-v1.json").read_bytes())["study"])
        self.assertEqual(data["packets"], rd.PACKETS)
        self.assertTrue(data["development"])
        self.assertEqual(sum(sum(row.values()) for row in data["transitions"].values()), 54)
        self.assertEqual(data["unresolved"], 12)
        for endpoint in data["repairAgainstChange"].values():
            self.assertEqual(endpoint["pairs"], 0)
            self.assertIsNone(endpoint["macro"])
        for endpoint in data["destinations"].values():
            self.assertEqual(sum(row["n"] for row in endpoint.values()), 42)
        self.assertEqual(data["distinctChanges"], {"changedWrong": 1, "loss": 1, "repair": 4})
        change = data["changeAgainstStable"]
        self.assertEqual(change["leader"], change["alignment"])
        self.assertEqual((change["leader"]["credit"], change["leader"]["questions"]), (9, 4))
        controls = data["postHoc"]
        self.assertEqual(controls["coverage"]["sameWrong"], 15)
        self.assertEqual(controls["coverage"]["bothWrongAndSwitch"], 0)
        self.assertEqual(controls["robustMatched"], 8)
        self.assertEqual(controls["broader"]["strictSame"], 14)
        self.assertEqual(controls["broaderChange"]["leader"]["credit"], 12)
        for table in controls["solo"].values():
            self.assertEqual(sum(sum(s.values()) for s in table.values()), 54)
        self.assertEqual(sum(data["changeAudit"]["promptCredit"].values()), 720)
        self.assertEqual(sum(data["changeAudit"]["derangedCredit"].values()), 265)
