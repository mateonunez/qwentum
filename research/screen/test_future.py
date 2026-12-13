"""Synthetic invariants and consistency checks on the saved development aggregates."""

import json
import unittest
from pathlib import Path

import numpy as np

from research.screen.anticipation import forecast, matched_pairs, simplex
from research.screen.blocks import offers, simulate
from research.screen.regret import regret
from research.screen.sky import atlas, ring, unit
from research.screen.stop import measure, partition
from research.screen.transport import policies

HERE = Path(__file__).parent


class FutureTest(unittest.TestCase):
    def test_ring_centers(self):
        for n in (1, 2, 4):
            points = []
            for r in range(1, 4 * n):
                k = min(r, 4 * n - r)
                if k < n:
                    size = 4 * k
                    z = np.sign(2 * n - r) * (1 - k * k / (3 * n * n))
                    shift = 0.5
                else:
                    size = 4 * n
                    z = (2 * n - r) * 2 / (3 * n)
                    shift = 0.5 if (r + n) % 2 == 0 else 0
                for j in range(size):
                    phi = (j + shift) * 2 * np.pi / size
                    radius = np.sqrt(1 - z * z)
                    points.append([radius * np.cos(phi), radius * np.sin(phi), z])
            np.testing.assert_array_equal(
                ring(np.array(points), n), np.arange(12 * n * n)
            )

    def test_atlas_keeps_largest_with_stable_ties(self):
        points = np.outer([2.0, 4.0, 1.0, 3.0, 2.0], [1.0, 0.0, 0.0])
        a = atlas(points)
        np.testing.assert_array_equal(a[ring(points)[0]], [1, 3, 0, 4])
        self.assertEqual(int((a >= 0).sum()), 4)

    def test_regret_crossing_is_worse_than_either_endpoint(self):
        scores = np.array([[-1.0, 1, 0.6, -1], [1.0, -1, 0.6, -1]])
        self.assertEqual(regret(scores, (0, 1), False), 0)
        self.assertAlmostEqual(regret(scores, (0, 1)), 0.6)

    def test_mixture_has_unreachable_middle(self):
        path = np.array([[-1.0, -1.0], [-1.0, -1.0], [-3.0, 1.0], [1.0, -3.0]])
        r = measure(path)
        self.assertEqual(r["steps"], [3, None, 2])
        self.assertEqual(r["survivors"], 0.5)
        self.assertEqual(r["persistence"], [0, 0, 0.5])
        self.assertEqual(partition((0.1, 0.4), [0, 0])[0], (0.1, 0.4))

    def test_disjoint_matches_share_their_suffix_and_have_distinct_targets(self):
        x = np.array([0, 1, 2, 0, 1, 2, 0, 1, 3, 0, 1, 2, 0, 1, 4])
        pairs = matched_pairs(x[None], x, 2)
        self.assertGreater(len(pairs), 0)
        self.assertEqual(len(np.unique(pairs)), pairs.size)
        for i, j in pairs:
            np.testing.assert_array_equal(x[i - 1 : i + 1], x[j - 1 : j + 1])
            self.assertNotEqual(x[i + 1], x[j + 1])

    def test_unseen_suffix_cannot_change_predictions(self):
        rng = np.random.default_rng(42)
        x = np.array([0, 1, 0, 2, 0, 3, 0, 4, 0, 2, 0, 5])
        h = unit(rng.normal(size=(len(x), 64)))
        w = rng.normal(size=(9, 64))
        y = x.copy()
        y[9:] = 8
        z = h.copy()
        z[9:] *= -1
        arguments = (x[None], h[None, :-1])
        p, q = (forecast(*arguments, a, b)[1] for a, b in [(x, h), (y, z)])
        for name in p:
            np.testing.assert_allclose(p[name][:9], q[name][:9])
        for fn in (
            lambda a, b: policies(a, b, w),
            lambda a, b: (
                (t, key, c, draft.tolist()) for key, t, c, draft in offers(a, b)
            ),
        ):
            a, b = ([r for r in fn(s, f) if r[0] <= 8] for s, f in [(x, h), (y, z)])
            self.assertTrue(a)
            self.assertEqual(a, b)
        self.assertTrue(all(len(draft) <= min(4, t) for _, t, _, draft in offers(x, h)))

    def test_probabilities_and_skipped_windows(self):
        p = simplex(np.array([[2.0, -3.0, 1.0], [1.0, 1.0, 1.0]]))
        np.testing.assert_allclose(p.sum(axis=1), 1)
        self.assertGreaterEqual(p.min(), 0)
        r = simulate([(2, 1, 4, 3), (5, 1, 4, 4), (6, 0.2, 2, 2), (7, 1, 3, 0)], 0.5)
        self.assertEqual(r, {"attempts": 2, "proposed": 7, "accepted": 3})

    def test_aggregate_alignment(self):
        def load(name):
            return json.loads((HERE / (name + ".json")).read_text())

        archive = load("ceilings")
        for k in ("sky", "regret", "stop", "anticipation", "transport", "blocks"):
            self.assertEqual(load(k + "-result")["archive"], archive["sha256"])
        for r, t in zip(
            load("regret-result")["perTrace"],
            load("transport-result")["perTrace"],
            strict=True,
        ):
            self.assertEqual(t["decisions"], r["informative"])
            self.assertEqual(t["midpoint"], r["activeMidpoint"])
            self.assertEqual(t["robust"], r["activeRobust"])
            self.assertEqual(
                t["state"] - t["suffix"], t["winVsSuffix"] - t["lossVsSuffix"]
            )
        for q in load("stop-result")["perTrace"]:
            self.assertAlmostEqual(
                q["survivors"]
                + sum(e["to"] - e["from"] for e in q["firstCloseIntervals"]),
                1,
            )
        for method in load("blocks-result")["policies"].values():
            total = method["total"]
            for key in ("attempts", "proposed", "accepted"):
                self.assertEqual(total[key], sum(q[key] for q in method["perTrace"]))
            self.assertAlmostEqual(
                total["scenarioPercent"],
                100 * (total["accepted"] - total["attempts"]) / archive["tokens"],
            )
