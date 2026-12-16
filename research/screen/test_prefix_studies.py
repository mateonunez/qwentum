"""Offline checks. No system libraries, model, private receipts, or native workers required."""

import json
import unittest
from itertools import pairwise
from types import SimpleNamespace

import numpy as np

from . import closure_coupling as coupling
from . import continuation_option as option
from . import option_correspondence as content
from . import prefix_charts as charts
from . import prefix_motion as motion
from . import volume_bridge as volume
from .convergence_contract import HERE, output_plane
from .repair_direction import CLOCKS, PACKETS, STUDY


class Geometry(unittest.TestCase):
    def test_log_volume_and_path_are_independent_of_option_names(self):
        rng = np.random.default_rng(42)
        z = rng.normal(size=(32, 4))
        p = np.exp(z[0]) / np.exp(z[0]).sum()
        jacobian = np.diag(p) - np.outer(p, p)
        self.assertAlmostEqual(volume.log_volume(z[0]), np.log(np.linalg.eigvalsh(jacobian)[1:]).sum())
        w = np.eye(4)
        actual = volume.bridge(z, w)
        np.testing.assert_allclose(actual, volume.bridge(z[:, [1, 0, 3, 2]] + 12, w))
        reversed_path = volume.bridge(z[::-1], w)
        np.testing.assert_allclose(actual[:3], reversed_path[:3])
        self.assertAlmostEqual(reversed_path[3], volume.log_volume(z[:8].mean(axis=0)))
        self.assertNotAlmostEqual(actual[3], reversed_path[3])
        q = np.exp(z[-1]) / np.exp(z[-1]).sum()
        linear = np.linspace(z[0], z[-1], 32)
        linear[:8], linear[-8:] = z[0], z[-1]
        extra, distance, *_ = volume.bridge(linear, w)
        self.assertAlmostEqual(extra, 0)
        self.assertAlmostEqual(distance, np.square(np.sqrt(p) - np.sqrt(q)).sum() / 2)
        linear[12:20] = 0
        self.assertGreater(volume.bridge(linear, w)[0], 0)
        self.assertEqual(volume.bridge(linear, w)[1], distance)
        with self.assertRaises(ValueError):
            volume.bridge(z[1:], w)

    def test_disagreeing_controls_do_not_imply_a_difference_in_correctness(self):
        yes = {"status": "correct", "emitted": 180}
        no = {"status": "wrong", "emitted": 135}
        rows = [{"group": 0, "original": yes, "branches": {128: no}} for _ in range(2)]
        scores = {"bridge": [2, 1], "text": [1, 0], "letters": [0, 1]}
        result = volume.contrast(rows, scores)
        self.assertEqual(result["disagreements"], 1)
        self.assertIsNone(result["primary"]["rank"]["bridge"]["credit"])
        rows[1]["branches"][128] = yes
        result = volume.contrast(rows, scores)
        self.assertEqual(result["primary"]["rank"]["bridge"]["credit"], 1)
        self.assertEqual(result["primary"]["rank"]["letters"]["credit"], 0)
        self.assertIsNone(result["primary"]["minMacroLeadDroppingOne"]["letters"])
        self.assertEqual(volume.allocation_check(rows, np.array([[0, 1], [1, 0]])), (1, 2, 1, 1))
        self.assertEqual(volume.allocation_check(rows, np.array([[1, 1], [0, 0]])), (2, 2, 0, 0))
        with self.assertRaises(ValueError):
            volume.allocation_check(rows, np.ones((2, 2)))
        rows[1]["branches"][128] = {"status": None, "emitted": 135}
        with self.assertRaises(ValueError):
            volume.contrast(rows, scores)

    def test_width_has_length_units_and_uses_the_residual(self):
        points = np.linspace(-1, 1, 8)
        directions = np.random.default_rng(42).standard_normal((8192, 8))
        self.assertAlmostEqual(charts.mean_width(np.outer(points, points), directions), 2, delta=0.04)
        with self.assertRaises(ValueError):
            charts.mean_width(-np.eye(8), directions)
        w = np.eye(4, 6)
        probe = np.random.default_rng(17).normal(size=(32, 6))
        plane = output_plane(w)

        def feature(h):
            return charts.scores(h, plane, output_plane(w, True)[1], directions[:256])[0]

        a = feature(probe)
        b = feature(2 * probe)
        self.assertAlmostEqual(b["gap"], 2 * a["gap"])
        self.assertAlmostEqual(a["width3"], b["width3"])
        probe[:, 5] *= 10.0
        c = feature(probe)
        self.assertAlmostEqual(a["width3"], c["width3"])
        self.assertLess(c["full"], a["full"])
        self.assertEqual(feature(np.zeros_like(probe))["width3"], 0)

    def test_majority_is_less_sensitive_than_one_decisive_bit(self):
        m = charts.MASKS
        one = charts.influence(m[:, 0] == 1)
        many = charts.influence(m[:, :3].sum(axis=1) >= 2)
        self.assertEqual(one["vote"], many["vote"])
        self.assertEqual((one["robust"], many["robust"]), (0, 0.25))
        self.assertEqual(charts.perturb(np.zeros((8, 2, 4)), None)["vote"], 0)

    def test_informative_questions_have_equal_weight(self):
        values = [1, 0, 0, 0, 0]
        stats, _ = charts.performance([(0, 0, 1), (0, 0, 2), (1, 3, 4)], values)
        self.assertEqual((stats["macro"], stats["credit"]), (0.75, 2.5))
        self.assertIsNone(charts.performance([], [])[0]["macro"])
        self.assertEqual(charts.first_exit([1, 1, 0, 1, 0, 2, 2, 0]), [None, 64])

    def test_clairvoyance_cannot_separate_identical_histories(self):
        def row(status, n):
            return {"status": status, "emitted": n, "reasoning": n - 1}

        trajectories = [
            {
                "group": 0,
                "original": row("unfinished", 400),
                "prefixes": {t: "same" if t == 32 else str(i) for t in CLOCKS},
                "branches": {t: row("correct" if i == 0 and t == 32 else "wrong", t + 2) for t in CLOCKS},
            }
            for i in range(3)
        ]
        self.assertEqual(charts.oracle(trajectories, False)["grades"]["correct"], 1)
        self.assertEqual(charts.oracle(trajectories, True)["exits"], 0)

    def test_reflection_and_temporal_reversal(self):
        a, b = np.array([0.5, 0.3, 0.1, 0.1]), np.array([0.3, 0.4, 0.2, 0.1])
        direct = (2 * np.outer(np.sqrt(b), np.sqrt(b)) - np.eye(4)) @ np.sqrt(a)
        self.assertEqual(motion.reflect(np.log(a), np.log(b))["sphere"], int(np.argmax(direct**2)))
        self.assertIsNone(motion.reflect(np.log(a), np.zeros(4))["sphere"])
        w = np.eye(4, 8)
        h = np.random.default_rng(13).normal(size=(32, 8))
        result = motion.motion(h, output_plane(w))
        h[:24] = h[:24][::-1]
        np.testing.assert_allclose(motion.motion(h, output_plane(w))["residual"], result["reverse"])
        rank, mean = motion.preference(h, w)
        np.testing.assert_allclose(rank, -rank.T)
        np.testing.assert_allclose(mean, -mean.T)


class Semantics(unittest.TestCase):
    def test_tetrahedral_contrasts_preserve_option_gaps_including_ties(self):
        rng = np.random.default_rng(413)
        p = rng.normal(size=(4, 17))
        h = np.vstack([np.zeros((1, 17)), rng.normal(size=(48, 17))])
        for dim in (3, 2):
            rank, z, gap = content.tetrahedral(p, h)
            self.assertEqual(rank, dim)
            raw = h @ p.T
            np.testing.assert_allclose(z, raw - raw.mean(axis=1, keepdims=True), atol=1e-12)
            np.testing.assert_allclose(gap, option.gap(raw), atol=1e-12)
            _, _, same = content.tetrahedral(p + rng.normal(size=17), h)
            np.testing.assert_allclose(gap, same, atol=1e-12)
            p[3] = p[1] + p[2] - p[0]

    def test_body_parser_requires_four_positions_and_exact_round_trip(self):
        tok = SimpleNamespace(
            decode=lambda ids, **_: "".join(map(chr, ids)),
            encode=lambda text: SimpleNamespace(
                ids=list(map(ord, text)), offsets=[(i, i + 1) for i in range(len(text))]
            ),
        )
        prompt = "test\nA) one\nB) two\nC) three\nD) four\nReply with the letter only."
        options = content.bodies(tok, list(map(ord, prompt)))
        self.assertEqual(options[0], tuple(map(ord, " one")))
        with self.assertRaises(ValueError):
            content.bodies(tok, list(map(ord, prompt.replace("B)", "C)"))))
        scores = content.words([5, 7, 5], [[5, 7], [7, 8], [9], [10]])
        self.assertEqual(scores["last"].tolist(), [3, 0, 0, 0])
        self.assertEqual(scores["bigram"].tolist(), [1, 0, 0, 0])

    def test_assignment_cancels_fixed_letter_priors_and_keeps_missing_unknown(self):
        data = [{"group": 0, "clock": 64, "next": s} for s in (0, 1, None)]
        rows = [np.eye(4)[i] for i in range(3)]

        def rank(prior):
            scores = [content.answer_tables({"raw": z + prior}) for z in rows]
            return motion.pairing(data, scores)["rank"]["raw"]["credit"]

        self.assertEqual(rank(np.array([-2, 19, 24, 0])), 1)
        data[1]["next"] = 0
        self.assertIsNone(rank(0))

    def test_no_outcome_leakage_and_no_look_ahead(self):
        rng = np.random.default_rng(137)
        group = np.repeat(np.arange(6), 3)
        x = rng.normal(size=(18, 4))
        u = rng.normal(size=(18, 5))
        times = option.stop_times(x, u, group)
        step = option.stop_times(x, u, group, step=True)
        np.testing.assert_array_equal(times[:, -1], step[:, -1])
        q = group == 1
        u[q] = rng.normal(size=(3, 5)) * 1.0e6
        np.testing.assert_array_equal(times[q], option.stop_times(x, u, group)[q])
        x[q, 1:] *= -30
        np.testing.assert_array_equal(times[q, 0] == 0, option.stop_times(x, u, group)[q, 0] == 0)
        u[0, 0] = np.nan
        with self.assertRaises(ValueError):
            option.stop_times(x, u, group)

    def test_continuation_can_beat_the_next_fixed_payoff(self):
        x = np.zeros((12, 4))
        group = np.repeat(np.arange(6), 2)
        # 32 beats 64. 128 beats both. A constant forecast is enough.
        u = np.tile([0.5, 0.1, 0.9, 0.1, 0.3], (12, 1))
        self.assertTrue(np.all(option.stop_times(x, u, group)[:, 0] == 2))
        self.assertTrue(np.all(option.stop_times(x, u, group, step=True)[:, 0] == 0))
        self.assertTrue(np.all(option.stop_times(x, u * 0, group)[:, 0] == 4))

    def test_envelope_excludes_all_seeds_of_the_same_question(self):
        def answer(status):
            return {"status": status, "emitted": 100, "reasoning": 96}

        records = [
            {"group": g, "original": answer("wrong"), "branches": {t: answer("wrong") for t in CLOCKS}}
            for g in (0, 0, 1, 1)
        ]
        x = np.array([[3.0, 0, 0, 0], [4.0, 0, 0, 0], [1.0, 0, 0, 0], [2.0, 0, 0, 0]])
        actions, stats = option.envelope(records, x)
        self.assertEqual(actions, [32, 32, None, None])
        self.assertEqual(stats["groupsWithRisk"], 1)
        self.assertEqual(stats["pooled"]["exits"], 0)

    def test_mixed_policy_vs_reverse_and_uniform(self):
        yes = {"status": "correct", "emitted": 211}
        no = {"status": "wrong", "emitted": 130}
        rows = [{"group": 0, "branches": {128: no}, "original": item} for item in (yes, no)]
        comparison = option.allocation(rows, 128, [0, 1])
        self.assertEqual(comparison["difference"][0], 1)
        self.assertEqual(comparison["uniform"][0], 0.5)
        self.assertEqual(comparison["differenceSame"][0], 1)
        self.assertEqual(option.allocation(rows, 128, [1, 1])["difference"][0], 0)


class Coupling(unittest.TestCase):
    def test_one_extra_ordinary_token_can_amplify_disagreement(self):
        bounds = [r - r * (r - 1) / (38 * (20 - r)) for r in range(1, 19)]
        self.assertAlmostEqual(max(bounds), 833 / 57)
        # A strict ordering approaching the bound. CLOSE enters top-k but stays outside the nucleus.
        tail = 1 / 57 + 1e-10 * np.arange(18, 0, -1)
        z = np.log(np.r_[1 - tail[:16].sum(), tail, 1 / 114])
        p = coupling.filtered(z, np.log(1 / 228))
        q = coupling.filtered(z, np.log((tail[-1] + tail[-2]) / 2))
        eps, ordinary, factor = coupling.absent_close(p, q)
        self.assertEqual(np.count_nonzero(p), 17)
        self.assertAlmostEqual(ordinary / eps, factor)
        self.assertAlmostEqual(factor, max(bounds), places=6)
        self.assertLess(factor, max(bounds))
        with self.assertRaises(ValueError):
            coupling.absent_close(p, p)

    def test_marginals_do_not_determine_routed_rewards(self):
        p, q = np.array([0.5, 0.3, 0.2]), np.array([0.4, 0.24, 0.36])
        shared, maximal = coupling.coupled(p, q)
        for j in (shared, maximal):
            np.testing.assert_allclose(j.sum(axis=1), p)
            np.testing.assert_allclose(j.sum(axis=0), q)
        self.assertAlmostEqual(1 - maximal.trace(), np.abs(p - q).sum() / 2)
        mask = np.array([1, 1, 0])
        np.testing.assert_allclose(coupling.route(shared, mask)[0], [0.4, 0.04, 0.56])
        np.testing.assert_allclose(coupling.route(maximal, mask)[0], q)
        np.testing.assert_allclose(coupling.route(shared, np.array([1, 0, 0]))[0], [0.4, 0.3, 0.3])

    def test_condition_on_observed_original_and_preserve_censoring(self):
        events = [(0.5, 0.2, 0.1), (0.4, 0.1, 0.2)]
        np.testing.assert_allclose(coupling.survival(events, False), [0.4, 0.5, 0.1, 1.4])
        np.testing.assert_allclose(coupling.survival(events, True), [0.6, 0, 0.4, 1.8], atol=1.0e-14)
        with self.assertRaises(ValueError):
            coupling.survival([(0.3, 0.2, 0.2)], True)

    def test_only_the_first_mismatch_is_charged(self):
        rows = [(1, 0.5, 0), (1, 0, 0.25), (1, 0, 1)]
        change = coupling.displaced(rows, [False, True, True], False)
        np.testing.assert_allclose(change, [[0.5, 0.875], [0.375, 0.375]])
        for end in (False, True):
            change = coupling.displaced(rows[:1], [False], end)
            np.testing.assert_allclose(change, [[0.0, 0.5 * end], [0.0, 0.0]])

    def test_two_intervals_match_the_explicit_sampler(self):
        rng = np.random.default_rng(517350)
        checked = 0
        for k in (1, 2, 4, 8, 20):
            for z in range(160):
                r = rng.normal(size=k + 2) * (1 + z % 4)
                other = -np.sort(-r[:k])
                c, d = r[-2:]
                p, q = coupling.filtered(other, c), coupling.filtered(other, d)
                grid = np.unique(np.r_[0.0, np.cumsum(np.sort(p)[::-1]), np.cumsum(np.sort(q)[::-1]), 1.0])
                for a, b in pairwise(grid):
                    if b - a <= 1.0e-10:
                        continue
                    u = (a + b) / 2
                    x, y = coupling.draw(p, u), coupling.draw(q, u)
                    target = (
                        "original" if x == k else "shared" if x == y else "edit" if y == k else "original"
                    )
                    self.assertEqual(coupling.route_from_prefix(other, d, x, u), target)
                    checked += 1
        self.assertEqual(checked, 4761)
        self.assertEqual(coupling.draw(np.array([0.75, 0.25]), 0.75), 0)
        with self.assertRaises(ValueError):
            coupling.route_from_prefix(np.array([2.0, 2.0]), 1.0, 0, 0.5)


class PublicAggregates(unittest.TestCase):
    def test_receipts_and_denominators(self):
        def report(name):
            r = json.loads((HERE / f"{name}-v1.json").read_bytes())
            self.assertTrue(r["development"])
            self.assertEqual(r["study"], STUDY)
            return r

        width = report("answer-width")
        b = report("reflection-veto")
        c = report("option-correspondence")
        d = report("continuation-option")
        f = report("volume-bridge")
        for r in width, b, c, d, f:
            self.assertEqual(r["packets"], PACKETS)
        self.assertEqual(f["rows"], d["rows"])
        for k in ("letters", "text"):
            self.assertEqual(f["vsReverse"][k], d["allocation"]["vsReverse"][k]["128"])
        self.assertLessEqual(f["primary"]["informative"], f["disagreements"])
        self.assertLessEqual(f["all"]["informative"], f["pairs"])
        self.assertEqual(c["rows"], d["rows"])
        self.assertEqual(c["correctPairs"], d["controls"]["pairs"])
        self.assertEqual(c["confidence"]["text"], d["controls"]["rank"]["raw"])
        self.assertEqual(c["confidence"]["letter"], width["comparison"]["scores"]["gap"])
        for row in d["policies"].values():
            if isinstance(row, dict):
                self.assertEqual(sum(row["grades"].values()), 18)
                self.assertEqual(sum(row["stops"]), 18)
                self.assertEqual(sum(row["stops"][:-1]), row["exits"])
        e = report("closure-coupling")
        self.assertEqual(e["packets"], coupling.ARCHIVE)
        for obs in e["offsets"].values():
            r = obs["reconstructed"]
            self.assertEqual(r["lockReads"], obs["shared"]["reads"])
            self.assertEqual(r["parity"], obs["all"]["reads"])
            np.testing.assert_allclose(np.sum(np.array(obs["conditional"])[..., :3], axis=-1), 6, atol=2.0e-7)
            self.assertEqual(r["groups"], r["deferEdit"] + r["deferCensored"] + r.get("deferOriginalEnd", 0))
