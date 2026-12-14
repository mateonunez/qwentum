"""Portable fixtures for review, accounting and isolation. No model or Docker commands."""

import io
import json
import tarfile
import unittest
from types import SimpleNamespace

from transfer import PLAN
from transfer_agent import CLOSE, OPEN, action, solve
from transfer_guest import files_only
from transfer_night import guard
from transfer_nights import NIGHTS, ORDER, design, preview
from transfer_pilot import PILOT, trials

P = json.loads(PILOT.read_bytes())
N = json.loads(NIGHTS.read_bytes())
BANK = json.loads(PLAN.read_bytes())


class TransferNights(unittest.TestCase):
    def test_schedule(self):
        self.assertEqual(N, design(P, BANK))
        self.assertFalse(N["autoStart"])
        self.assertEqual(len(set(N["arms"].values())), 3)
        for suite, count in (("terminal", 2), ("deepswe", 28), ("nl2repo", 98)):
            blocks = [b for b in N["schedule"] if b["suite"] == suite]
            names = [name for block in blocks for name in block["tasks"]]
            self.assertEqual(len(names), count)
            self.assertEqual(len(set(names)), count)
            self.assertTrue(all(0 < len(b["tasks"]) <= 6 for b in blocks))
            seen = set(P["suites"][suite]["ids"])
            self.assertEqual(seen.intersection(names), seen if suite == "terminal" else set())
            self.assertEqual(set(names) | seen, {x["id"] for x in BANK["panels"][suite]["tasks"]})

    def test_budget_requires_all_scores_and_does_not_release(self):
        rows = [
            {"suite": suite, "id": name, "cap": cap, "end": "submitted", "variant": "Original", "reward": 1}
            for suite, name, cap in trials(P)
            if suite == "deepswe"
        ]
        decision = preview(N, P, "deepswe-01", rows)
        self.assertEqual(decision["budget"], 4096)
        self.assertFalse(decision["released"])
        self.assertIsNone(preview(N, P, "deepswe-01", rows[:-1])["budget"])
        self.assertIsNone(preview(N, P, "nl2repo-01", rows)["budget"])
        for j in range(3):
            column = [t["order"][j] for t in decision["trials"]]
            self.assertEqual(sorted(column), sorted(ORDER * 2))
        with self.assertRaises(ValueError):
            preview(N, P, "deepswe-01", rows + [rows[-1]])

    def test_power_and_pressure(self):
        self.assertIsNone(guard(True, 70, False, 1))
        self.assertIsNone(guard(True, 11, True, 2))
        self.assertEqual(guard(True, 69, False, 1), "power")
        self.assertEqual(guard(True, 10, True, 1), "power")
        self.assertEqual(guard(False, 90, True, 1), "power")
        self.assertEqual(guard(None, None, True, 1), "power")
        self.assertEqual(guard(True, 80, True, 4), "pressure")
        self.assertEqual(guard(True, 80, True, None), "pressure")

    def test_malformed_actions_and_partial_cutoff(self):
        self.assertEqual(action("<run>x</run><run>y</run>")[0], "invalid")
        tok = SimpleNamespace(encode=lambda _: SimpleNamespace(ids=[OPEN]), decode=lambda _: "<run>x</run>")

        def generate(_ids, remaining, _notify):
            return ([1, CLOSE, 3, 248046] if remaining == 6 else [CLOSE, 3]), 1.0, 0.1

        calls = []

        def tool(cmd):
            calls.append(cmd)
            return "OK"

        result = solve((tok, generate), "fixture", 6, tool, lambda **_: None)
        self.assertEqual(calls, ["x"])
        self.assertEqual((result["end"], result["generated"], result["turns"]), ("limit", 6, 2))
        self.assertEqual(result["reasoning"], 1)

    def test_no_absolute_paths_symlinks_or_private_test_replacement(self):
        def packed(path, kind):
            data = io.BytesIO()
            with tarfile.open(fileobj=data, mode="w") as archive:
                item = tarfile.TarInfo(path)
                item.type = kind
                archive.addfile(item)
            return data.getvalue()

        for path, kind in (("/tmp/x", tarfile.REGTYPE), ("../x", tarfile.REGTYPE), ("file", tarfile.SYMTYPE)):
            with self.assertRaises(ValueError):
                files_only(packed(path, kind))
        from pathlib import PurePosixPath

        result = files_only(packed("./tests/x", tarfile.REGTYPE), (PurePosixPath("tests"),))
        with tarfile.open(fileobj=io.BytesIO(result)) as archive:
            self.assertEqual(archive.getnames(), [])
