"""Synthetic fixtures only. No private captures or generated answers required."""

import unittest
from copy import deepcopy

import numpy as np

from . import convergence_contract as c
from .convergence import comparator, q6


class DevelopmentTests(unittest.TestCase):
    def test_mask_excludes_state_after_substitution_and_invalidates_only_later_targets(self):
        x = np.zeros((2, 135), dtype=int)
        y = x.copy()
        y[1, 80] = 4
        avail, ok = c.support(x, y, [80, 128])
        self.assertEqual(ok.tolist(), [[True, True], [True, False]])
        h = np.ones((*x.shape, 3))
        h[1, 81:] = np.nan
        a, b, labels = c.masked_features(h, avail, [80, 128], [["correct"] * 2] * 2)
        self.assertTrue(np.all(a == 1) and np.all(b == 1))
        self.assertIsNone(labels[1][1])
        self.assertTrue(avail[1, 80])

    def test_q6_decodes_low_and_high_bits_and_signed_scales(self):
        block = bytes([0x21] * 128 + [0b11100100] * 64 + [255] * 16) + np.float16(0.5).tobytes()
        expected = np.repeat([15.5, 7.5, -1, -9], 32)
        np.testing.assert_array_equal(q6(block * 8), np.tile(expected, 16))
        with self.assertRaises(ValueError):
            q6(block)

    def test_option_geometry_and_random_rank_control(self):
        rows = np.eye(4, 8)
        w, u = c.output_plane(rows)
        v, r = c.output_plane(rows, random=True)
        self.assertEqual(u.shape, r.shape)
        self.assertEqual(u.shape[1], 3)
        np.testing.assert_allclose(w @ w.T, v @ v.T, atol=1e-12)
        self.assertFalse(np.allclose(u @ u.T, r @ r.T))
        with self.assertRaises(ValueError):
            c.output_plane(np.ones((4, 8)))

    def test_only_orthogonal_motion_distinguishes_the_ablation(self):
        plane = c.output_plane(np.eye(4, 8))
        h = np.zeros((32, 8))
        h[:, 1] = 2
        static = c.signal(h, plane)
        self.assertTrue(static["quiet"])
        self.assertFalse(static["freeze"])
        h[16:, 7] = 1
        self.assertTrue(c.signal(h, plane)["freeze"])
        h[-16:, 0] = 4
        self.assertFalse(c.signal(h, plane)["quiet"])
        self.assertFalse(c.signal(h * 0, plane)["freeze"])
        with self.assertRaises(ValueError):
            c.signal(h[:30], plane)

    def test_first_decision_is_irrevocable_and_no_hindsight_backfill(self):
        reads = {32: {"freeze": False}, 64: {"freeze": True}, 128: {"freeze": True}}
        self.assertEqual(c.first_hit(reads, "freeze"), 64)
        self.assertIsNone(c.first_hit({64: reads[64]}, "freeze"))
        with self.assertRaises(ValueError):
            c.first_hit(reads, "gold")

    def test_quotas_use_current_read_and_abstain_when_coverage_is_impossible(self):
        streams = [{32: {"margin": 0.1}, 64: {"margin": 0.7}}, {32: {"margin": 0.2}}]
        self.assertEqual(c.matched_schedule(streams, [1, 1, 0, 0], "margin"), [64, 32])
        self.assertIsNone(c.matched_schedule(streams, [2, 1, 0, 0], "margin"))

    def test_semantics_preserve_incorrect_agreement_and_unscorable_text(self):
        ok = {"status": "correct", "mapping": "map", "option": 1}
        wrong = {"status": "wrong", "mapping": "map", "option": 3}
        invalid = {"status": "invalid", "mapping": "map", "option": 1}
        unknown = {"status": "unfinished", "mapping": "map", "option": None}
        r = c.paired([(ok, invalid, 1), (wrong, wrong, 1), (ok, wrong, 1), (ok, unknown, 1)])
        self.assertEqual(
            [
                r[k]
                for k in (
                    "all",
                    "correctAgreement",
                    "stableWrong",
                    "rescuedByContinuing",
                    "unknown",
                    "semanticCorrect",
                    "strictLost",
                    "invalid",
                    "unfinished",
                )
            ],
            [4, 1, 1, 1, 1, 1, 3, 1, 1],
        )
        self.assertIsNone(c.paired([]))
        with self.assertRaises(ValueError):
            c.paired([(ok, dict(ok, mapping="other"), 1)])

    def test_missing_restore_or_wrong_sampler_prevents_a_comparison(self):
        point = (0, 80)
        self.assertIsNone(c.calibration_comparison([], {point})["cloneAfterDraw"])
        proof = {"cache": "kv", "tokens": "x", "stop": "y", "sampler": "s", "filtered": "d"}
        reset = {
            "seed": 74112,
            "draw": 0,
            "status": "invalid",
            "firstHash": "a",
            "distribution": "h",
            "cap": 8,
            "truncated": True,
        }
        arms = {str(seed): dict(reset, seed=seed) for seed in c.PLAN["r2"]["independentSeeds"]}
        arms["after-draw-t"] = dict(reset, draw=81, firstHash="b")
        r = {
            "point": point,
            "uninterrupted": proof,
            "restored": dict(proof),
            "drawAfterClose": 81,
            "reset": reset,
            "branches": arms,
        }
        self.assertEqual(c.restoration([r], {point, (1, 80)}), "incomplete")
        z = c.calibration_comparison([r], {point})
        self.assertEqual(z["cloneAfterDraw"]["changedFirst"], 1)
        self.assertEqual(z["cloneAfterDraw"]["changedStatus"], 0)
        arms["after-draw-t"]["draw"] = 80
        with self.assertRaises(ValueError):
            c.calibration_comparison([r], {point})
        r["restored"]["sampler"] = "bad"
        self.assertEqual(c.calibration_comparison([r], {point})["restore"], "mismatch")
        r["restored"] = dict(proof, cache="other")
        self.assertEqual(c.restoration([r], {point}), "mismatch")

    def test_h2_is_an_observed_contrast_not_a_forced_exit(self):
        a = {
            "prompt": "p",
            "gpqaStatus": "correct",
            "choice": 1,
            "reasoning": 2,
            "generated": 5,
            "active": 2,
            "ids": [5, 7, 248069, 33, 1],
        }
        b = dict(a, gpqaStatus="invalid", reasoning=1, generated=6, choice=None, ids=[5, 248069, 8, 7, 8, 9])
        row = comparator([("E49", a, b)])
        self.assertEqual((row["common"], row["loss"], row["unknownOnCorrect"]), (1, 1, 1))
        self.assertEqual(row["examples"][0]["savedEmitted"], -1)
        self.assertIsNone(comparator([]))

    def test_full_shadow_keeps_seeds_clustered_and_oracle_separate(self):
        natural = {
            "option": 1,
            "status": "correct",
            "mapping": "m",
            "emitted": 98,
            "reasoning": 90,
            "cap": 4096,
        }
        branches = {t: dict(natural, draw=t + 1, prefix=str(t), reasoning=t, emitted=t + 3) for t in [32, 64]}
        branches[32].update(option=2, status="wrong")
        trials = [
            {
                "group": q,
                "seed": s,
                "original": natural,
                "branches": deepcopy(branches),
                "prefixes": {32: "32", 64: "64"},
                "key": 1,
                "reads": {32: {"freeze": True}, 64: {"freeze": True}},
            }
            for q in range(6)
            for s in c.PLAN["pilot"]["seeds"]
        ]
        score = c.pilot_score(trials)
        self.assertEqual(score["oracleWithCorrectBranch"], 18)
        self.assertEqual(score["triggered"]["strictLost"], 18)
        self.assertIsNone(score["byCheckpoint"][128]["pairs"])
        self.assertEqual(score["withoutBest"], 15 * 63)
        self.assertEqual(score["savedReasoning"], 18 * 58)
        self.assertEqual(c.pilot_score(trials[::-1], "time"), score)
        self.assertIsNone(score["nativeSeconds"])
        self.assertFalse(score["eligible"])
        with self.assertRaises(ValueError):
            c.pilot_score(trials[:-1])
        trials[-1]["branches"][32]["cap"] = 8192
        with self.assertRaises(ValueError):
            c.pilot_score(trials)
        self.assertIsNone(c.pilot_score([]))
