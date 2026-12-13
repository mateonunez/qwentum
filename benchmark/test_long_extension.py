"""Offline-only checks for the Long boundary and the independent H33 screen."""

import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import h33
import long_extension as ext
import short_queue as queue
import unified as u
from repetition import longest_repeat, verified_observations
from resource_budget import budget


class Memory(unittest.TestCase):
    def test_reconstruct_archived_coverage_and_sensitivity(self):
        screen = h33.audit()
        self.assertEqual(screen, json.loads(h33.OUT.read_text()))
        self.assertEqual(screen["coverage"], [20, 25, 29])
        self.assertEqual(screen["without85"], [20, 25, 25])
        self.assertEqual(screen["phase100"][1:], [6, 6])
        self.assertEqual(screen["probes"], 147)

    def test_terminal_excluded_and_fallback(self):
        self.assertEqual(h33.candidates([[0, 3, 0, 0], [30, 0, 25, 1]]), (0, 2, 1))
        self.assertEqual(h33.candidates([[30, 0, 25, 1]]), (0, 2, 2))
        with self.assertRaises(ValueError):
            h33.candidates([[0, 1, 2, float("nan")]])

    def test_reverse_semantics_and_require_two_strict_wins(self):
        self.assertEqual(h33.verify(0, 3, [0, 3], [1, 0]), dict(answer=3, common=2, order=1))
        for reverse in ([0, 0], [0, 1]):
            self.assertEqual(h33.verify(0, 3, [0, 3], reverse)["answer"], 0)


class Promotion(unittest.TestCase):
    def test_preview_coverage_excludes_missing_misaligned_or_impossible_runs(self):
        baseline = {"ids": [32, 33, 39, 44, 47], "arms": [{"rows": [
            {"reasoning": 256, "sequence": "hash"} for _ in range(5)
        ]}]}
        good = dict(sequence="hash", repeat=dict(start=5, length=200, period=40, copies=5))
        clean = dict(sequence="hash", repeat=None)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "preview.json"
            self.assertEqual(verified_observations(path, baseline), {})
            path.write_text(json.dumps({32: good, 33: clean, 39: dict(good, sequence="changed"),
                                        44: dict(good, repeat=dict(good["repeat"], start=190))}))
            self.assertEqual(verified_observations(path, baseline), {"32": good, "33": clean})

    def test_exact_token_runs_include_partial_periods_and_ignore_unrelated_prefixes(self):
        run = list(range(99)) * 41 + list(range(8))
        self.assertEqual(longest_repeat([999] * 29 + run), dict(start=29, period=99, length=4067, copies=41))
        self.assertEqual(longest_repeat([0] + [1, 2] * 64 + [3]), dict(start=1, period=2, length=128, copies=64))
        self.assertIsNone(longest_repeat(list(range(78)) * 2))
        self.assertIsNone(longest_repeat([1] * 127))
        self.assertIsNone(longest_repeat([]))

    def test_early_rows_resume_without_duplicate_evaluations_or_new_roster_slots(self):
        plan, frozen, spec = map(u.load, (u.PLAN, u.FREEZE, ext.PLAN))
        parent = u.initial(plan)
        parent.update(profile=spec["profile"], weights=spec["weights"], stage="score")
        short, panel, math, coding = parent["panels"]
        short["status"] = "complete"
        panel["status"] = "running"
        row = next(r for r in u.load(u.REPORT)["panels"][0]["arms"][0]["rows"] if r["status"] == "correct")
        inputs = [None, ([[]]*20, [row["choice"]]*20), None, None]
        main = [(c, None, None) for c in frozen["configs"]]
        variants = [(c, None, None) for c in spec["configs"]]
        state = u.initial(dict(arms=[c["name"] for c in spec["configs"]], lanes=[plan["lanes"][1]]))
        state["extension"] = u.stamp(spec)
        order = plan["lanes"][1]["order"]
        for j in order[:3]:
            panel["arms"][j]["rows"] = [dict(row) for _ in range(20)]
        checkpoint = u.stamp([panel["arms"][j] for j in order[:3]])
        u.long_order(plan, parent, dict(plan=parent["plan"], weights=parent["weights"],
                                      completed=checkpoint, after="H12", next="Original", before="H11"))
        request = dict(u.load(ext.PROMOTION), boundary=checkpoint)
        with self.assertRaises(ValueError):
            ext.register(parent, spec, state, dict(request, shortRows="mismatch"))
        ext.register(parent, spec, state, request)
        with self.assertRaisesRegex(ValueError, "incomplete"):
            ext.check_promotion(parent, spec, state)
        calls, visits = set(), []

        def fake(state, target, data, i, variant, projection, *, calibration=None, finished=None):
            arm = target["arms"][i]
            self.assertEqual(arm["name"], variant[0]["name"])
            if all(arm["rows"]):
                return
            visits.append(arm["name"])
            for k, item in enumerate(arm["rows"]):
                if item:
                    continue
                key = arm["name"], k
                self.assertNotIn(key, calls)
                calls.add(key)
                arm["rows"][k] = dict(row, selected=1, targetDuty=1.0, pauseMs=0)
                if finished:
                    finished(arm["name"], target["ids"][k], [1, 2] * 70, row["sequence"])
                if key == ("H31", 5):
                    raise MemoryError("synthetic interrupt")

        old = budget.observer
        with (
            tempfile.TemporaryDirectory() as folder,
            patch.object(budget, "duty", 1.0),
            patch.object(u, "REPORT", Path(folder) / "main.json"),
            patch.object(ext, "REPORT", Path(folder) / "supplement.json"),
            patch.object(u, "execute", side_effect=AssertionError("No generation")),
            patch.object(u, "measure", side_effect=fake),
        ):
            with self.assertRaises(MemoryError):
                u.score(plan, parent, inputs, main, None, (spec, state, variants))
            self.assertIs(budget.observer, old)
            saved = u.load(ext.REPORT)
            self.assertEqual(saved["status"], "interrupted")
            self.assertEqual(len(calls), 46)
            self.assertFalse(any(panel["arms"][27]["rows"]))
            parent = u.load(u.REPORT)
            self.assertEqual(parent["stage"], "long-priority")
            u.score(plan, parent, inputs, main, None, (spec, saved, variants))
            self.assertEqual(visits[:6], ["Original", "H16.1", "H31", "H31", "H31.1", "H11"])
            self.assertEqual(len(calls), 940)
            self.assertEqual(len(set(visits)), 47)
            self.assertIs(budget.observer, old)
            self.assertEqual(saved["status"], "complete")
            extra = saved["panels"][0]
            self.assertEqual(len(extra["audit"]), 50)
            self.assertEqual(len(extra["repeatChecks"]["H31"]), 20)
            self.assertEqual(parent["stage"], "selection")
            self.assertTrue(all(p["status"] == "queued" for p in parent["panels"][2:]))
            extra["arms"][12]["rows"][1]["reasoning"] += 1
            with self.assertRaisesRegex(ValueError, "Changed promoted answers"):
                ext.check_promotion(parent, spec, saved)


class LongOnly(unittest.TestCase):
    def test_complete_real_shape_without_inference_or_writes_to_results(self):
        plan = u.load(u.PLAN)
        spec = u.load(ext.PLAN)
        frozen = u.load(u.FREEZE)
        parent = u.initial(plan)
        parent.update(profile=spec["profile"], weights=spec["weights"])
        short, long, math, python = parent["panels"]
        short["status"] = "complete"
        short_before = u.stamp(short)
        job = u.initial(dict(arms=[c["name"] for c in spec["configs"]], lanes=[plan["lanes"][1]]))
        original = u.read_row(u.GGUF, u.CLOSE)
        primary = [(c, None, None) for c in frozen["configs"]]
        extra = [(c, None, None) for c in spec["configs"]]
        self.assertEqual(len(primary + extra), len({v[0]["name"] for v in primary + extra}))
        self.assertEqual(len(primary + extra), 50)
        self.assertTrue(set(short["ids"]).isdisjoint(long["ids"]))
        self.assertEqual(long["ids"], spec["ids"])
        self.assertEqual(spec["budget"], 4096)
        self.assertEqual(spec["prompts"], plan["lanes"][1]["prompts"])
        self.assertEqual(spec["targets"], plan["lanes"][1]["targets"])
        self.assertEqual(spec["shortRows"], u.stamp([a for path in
            (u.REPORT, queue.FIRST, ext.coupling.REPORT, queue.REPORT)
            for a in u.load(path)["panels"][0]["arms"]]))
        visited = []
        calls = set()
        rows = u.load(u.REPORT)["panels"][0]["arms"][0]["rows"]
        # The test repeats measured fixtures as synthetic Long data only inside a temporary directory.
        example = next(r for r in rows if r["status"] == "correct")
        inputs = [None, ([[]]*20, [example["choice"]]*20), None, None]
        obs = budget.observer

        def measure(state, panel, data, i, variant, projection, *, calibration=None):
            self.assertIs(data, inputs[1])
            self.assertEqual(panel["name"], "long")
            arm = panel["arms"][i]
            visited.append(arm["name"])
            self.assertEqual(arm["name"], variant[0]["name"])
            for index in range(len(arm["rows"])):
                if arm["rows"][index] is not None:
                    continue
                key = arm["name"], index
                self.assertNotIn(key, calls)
                calls.add(key)
                arm["rows"][index] = dict(example, selected=1)
                if key == ("H24-A", 6):
                    calibration()
                    raise MemoryError()

        with (
            tempfile.TemporaryDirectory() as folder,
            patch.object(u, "REPORT", Path(folder) / "main.json"),
            patch.object(ext, "REPORT", Path(folder) / "extension.json"),
            patch.object(u, "execute", side_effect=AssertionError("No generation")),
            patch.object(queue, "drain") as seal,
            patch.object(u, "measure", side_effect=measure),
        ):
            with self.assertRaises(MemoryError):
                u.score(plan, parent, inputs, primary, None, (spec, job, extra))
            self.assertIs(budget.observer, obs)
            saved = u.load(ext.REPORT)
            self.assertEqual(saved["status"], "interrupted")
            self.assertEqual(long["status"], "complete")
            u.score(plan, parent, inputs, primary, None, (spec, saved, extra))
            seal.assert_called_once()
            self.assertEqual(u.load(ext.REPORT)["status"], "complete")
            self.assertEqual(len(saved["panels"][0]["audit"]), 50)
            self.assertEqual(len(calls), 1000)
            self.assertEqual(visited[:31], plan["arms"][::-1])
            self.assertEqual(visited[-1], "H31.1")
            self.assertIs(budget.observer, obs)
            self.assertEqual(parent["stage"], "selection")
            self.assertEqual(short_before, u.stamp(short))
            for panel in [math, python]:
                self.assertEqual(panel["status"], "queued")
                self.assertFalse(any(any(a["rows"]) for a in panel["arms"]))
            tampered = copy.deepcopy(parent)
            tampered["panels"][1]["arms"][0]["rows"][0]["ms"] += 1
            with self.assertRaisesRegex(ValueError, "Changed primary Long"):
                ext.run(plan, tampered, inputs[1], (spec, saved, extra))
