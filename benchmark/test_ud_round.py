"""Fixture-only tests. No model, operator directory or private corpus required."""

import unittest
from copy import deepcopy
from types import SimpleNamespace
from unittest.mock import patch

import ud_round as r


def panel(arm):
    return [dict(id=q, suite="gpqa-short", cap=1024, variant=a,
                 gpqaStatus="correct" if i < 4 or (i == 6 and a == arm) else "wrong")
            for i, q in enumerate(r.SHORT["lanes"][0]["ids"]) for a in ("Original", arm)]


class RoundTests(unittest.TestCase):
    def test_schedule(self):
        plan = r.SHORT
        self.assertEqual(r.PIN, r.stamp({k: v for k, v in plan.items() if k != "digest"}))
        jobs = r.c.jobs(plan)
        self.assertEqual(len(jobs), 33)
        self.assertEqual({j["suite"] for j in jobs}, {"gpqa-short"})
        self.assertEqual([j["variant"] for j in jobs[:4]], ["Original", "H16.1", "H16.5", "H16.1"])
        self.assertFalse(plan["autoStart"] or plan["autoTransfer"])
        self.assertEqual(plan["lanes"], r.c.PLAN["lanes"][:1])

    def test_paired_release(self):
        base = panel("H2")
        self.assertTrue(r.passed(base, "H2"))
        for index, state in [(1, "wrong"), (11, "invalid"), (13, "wrong")]:
            rows = deepcopy(base)
            rows[index]["gpqaStatus"] = state
            self.assertFalse(r.passed(rows, "H2"))
        rows = deepcopy(base)
        rows[10]["gpqaStatus"] = "unfinished"
        self.assertFalse(r.passed(rows, "H2"))
        for rows in [base[:-1], base + base[:1]]:
            with self.assertRaises(Exception):
                r.passed(rows, "H2")

    def test_custom_arms_and_controls(self):
        arms = [a for a in r.SHORT["longOrder"][1:] if not a.endswith("-M")]
        panels = {a: panel(a) for a in arms}
        for a in arms[1:]:
            panels[a][13]["gpqaStatus"] = "wrong"
        choices = dict(round=r.PIN, include=["H16.2", "H39"], exclude=[])
        plan = r.long_plan(panels, choices)
        self.assertEqual(plan["winners"], ["P119"])
        self.assertEqual(plan["variants"], ["Original", "P119", "H16.2", "H37", "H39", "H37-M"])
        self.assertEqual(len(r.c.jobs(plan)), 120)
        self.assertTrue(all(j["cap"] == 4096 for j in r.c.jobs(plan)))
        self.assertEqual(plan["lanes"], r.c.PLAN["lanes"][1:])
        self.assertFalse(plan["autoTransfer"] or plan["autoStart"])
        for bad in [dict(include=["P106"]), dict(exclude=["H39"]), dict(round="other"),
                    dict(include=["H2","H2"]), dict(include=[], exclude=["P119"])]:
            with self.assertRaises(Exception):
                r.long_plan(panels, {**choices, **bad})

    def test_probe_only_reached_unambiguous_answers(self):
        tok = SimpleNamespace(encode=lambda s: SimpleNamespace(ids=[1, 2]), decode=lambda ids, **kw: "A")
        seq = [18, r.CLOSE, 32, next(iter(r.bench_baseline.EOS))]
        inputs = r.paired_requests(tok, [1], seq, [1, 0, 1, 2], 1024)
        self.assertEqual(inputs[:3], (0, 3, 1))
        reads = [dict(seconds=0.1, digest=r.stamp(q), slots=slots) for q, slots in
                 zip(inputs[-1], [[0, 1], [1, 0], [1, 0], [1, 0]], strict=True)]
        result = r.grade_probe(inputs, reads, 3)
        self.assertTrue(result["fourth"]["correct"])
        self.assertFalse(result["terminal"]["changed"])
        self.assertEqual(result["fourth"]["inputs"], result["terminal"]["inputs"])
        self.assertEqual(len(seq), 4)
        for out in [seq[:-1], [r.CLOSE] + seq, [1] * 1019 + seq]:
            self.assertIsNone(r.paired_requests(tok, [1], out, [1, 0, 1, 2], 1024))
        self.assertIsNone(r.paired_requests(tok, [1], seq, [0, 0, -1, -1], 1024))
        self.assertEqual(r.grade_probe(None, [], 2), {"eligible": False})
        with self.assertRaises(Exception):
            r.grade_probe(inputs, reads[:3], 3)

    def test_default_is_offline(self):
        with patch.object(r, "prepare", return_value=(r.SHORT,"digest",{},{})), \
                patch.object(r.route, "execute") as execute, patch("sys.argv", ["ud_round.py"]):
            r.main()
            execute.assert_not_called()
