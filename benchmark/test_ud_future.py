"""Portable GPQA Future checks. Fixtures only, no worker, model or private inputs."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import MagicMock, patch

import ud_future as f
import ud_future_screen as screen


class FutureTests(unittest.TestCase):
    def test_two_complete_rotated_panels(self):
        jobs = f.schedule(f.PLAN)
        self.assertEqual(len(jobs), 217)
        self.assertEqual([j["index"] for j in jobs], list(range(217)))
        self.assertEqual([j["variant"] for j in jobs[:7]], f.PLAN["variants"])
        self.assertEqual([(jobs[n]["id"], jobs[n]["variant"]) for n in (0, 7, 77)],
                         [("E27", "Original"), ("E28", "H37"), ("E32", "H37")])
        self.assertTrue(all(j["cap"] == 1024 for j in jobs[:77]))
        self.assertTrue(all(j["cap"] == 4096 for j in jobs[77:]))
        self.assertTrue(set(j["id"] for j in jobs[:77]).isdisjoint(j["id"] for j in jobs[77:]))
        for arm in f.PLAN["variants"]:
            self.assertEqual(len({j["id"] for j in jobs if j["variant"] == arm}), 31)
            self.assertEqual(f.PLAN["closeRows"][arm], f.PLAN["closeRows"][f.parent(arm)])
        self.assertFalse(f.PLAN["screen"]["autoTransfer"])
        self.assertEqual(f.parent("H39.1"), "H29")
        self.assertEqual(f.parent("H37-M"), "H37")
        with self.assertRaises(ValueError):
            f.parent("unknown")

    def test_changed_rules_and_resealing_fail(self):
        for field in ("policy", "afterClose", "lanes", "seed", "sourceReceipt", "screen"):
            changed = deepcopy(f.PLAN)
            changed[field] = None
            changed["digest"] = f.stamp({k: v for k, v in changed.items() if k != "digest"})
            with self.assertRaises(ValueError):
                f.schedule(changed)

    def test_keep_requires_full_parity_mask_forbids_repeating(self):
        old = [42, f.CLOSE, 42, f.CLOSE]
        bound = (f.stamp(f.prefix(old)), f.stamp(old))
        f.match("H37", old, bound)
        f.match("H39", old, bound)
        f.match("H37-M", [42, f.CLOSE, 32], bound)
        for arm, tokens in (("H37", old[:2]), ("H37-M", old), ("H39", [43, f.CLOSE]),
                            ("H39", [42]), ("H39.1", [42, 42, f.CLOSE])):
            with self.assertRaises(ValueError):
                f.match(arm, tokens, bound)
        unfinished = [3, 5]
        for arm in f.PLAN["variants"]:
            with self.assertRaises(ValueError):
                f.match(arm, [3, 4], (f.stamp(unfinished),) * 2)

    def test_observer_counts_pair_coverage_only_after_direct_valid_letter(self):
        tokens = [42, f.CLOSE, 32, 248046]
        self.assertEqual(f.passive(tokens, "wrong", 3, [1, 0, 1, 2]),
                         dict(terminal=False, history=False, fourth=True))
        self.assertEqual(f.passive(tokens, "wrong", 1, [1, 0, 1, 1]),
                         dict(terminal=True, history=True, fourth=True))
        self.assertIsNone(f.passive(tokens, "invalid", 3, [1, 0, 1, 2]))
        self.assertIsNone(f.passive([42], "unfinished", 0, [1, -1, -1, -1]))
        self.assertIsNone(f.passive([f.CLOSE, 32], "correct", 0, [0, 0, 1, -1]))
        for observation in ([2, 0, 1, 2], [1, 0, 0, 2], [1, 2, 1, 0]):
            with self.assertRaises(ValueError):
                f.passive(tokens, "wrong", 1, observation)

    def test_missing_checkpoint_cannot_form_consecutive_evidence(self):
        correct = {"status": "correct", "truncated": False}
        points = [dict(point=("D1", i), reset=correct, branches={"seed": correct}) for i in [32, 128]]
        reads = {i: {"quiet": True} for i in (32, 128)}
        result = screen.sensitivity(points, [32, 64, 128], [{"reads": reads, "group": "D1"}], [32, 64, 128])
        self.assertEqual(result["adjacentPairs"], 0)
        self.assertEqual(result["consecutiveQuietExits"], 0)

    def test_synthetic_stream_writes_private_receipt_and_resumes_without_new_trials(self):
        # Exercise the actual line protocol, scorer, trace checks and reload, using only in-memory pipes.
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp).resolve()
            tok = MagicMock()
            tok.decode.side_effect = lambda ids, **_: "A" if ids == [32] else ""
            bank = {"E27": dict(ids=[f.bench_baseline.OPEN], expected=0, cap=1024)}
            protocol = "e" * 64
            tokens = [42, f.CLOSE, 32, 248046]
            anchors = {("Original", "E27"): (f.stamp(f.prefix(tokens)), f.stamp(tokens))}
            args = (dict(approval=protocol), anchors, {"Original": b"fixture"}, 9999999999)
            job = f.schedule(f.PLAN)[0]
            process = MagicMock()
            process.stdin = io.StringIO()
            process.stdout = io.StringIO("READY\n" + "".join(f"T {i}\n" for i in tokens) + "DONE\n1 0 1 2\n")
            process.wait.return_value = 0
            with (patch.object(f, "FOLDER", path), patch.object(f.c, "inputs", return_value=(tok, bank)),
                  patch.object(f, "release", return_value=protocol),
                  patch.object(f.c, "model", return_value=contextlib.nullcontext("fixture")),
                  patch.object(f.subprocess, "Popen", return_value=process) as bridge,
                  patch.object(f.runner, "stop"), patch.object(f.FutureRound, "guard", return_value=None)):
                trial = f.FutureRound(*args)
                self.assertIsNone(trial.trial(job, MagicMock()))
                saved = f.read(path / "0/result.json")
                self.assertTrue(saved["coverage"]["fourth"])
                self.assertEqual(saved["closes"], 1)
                resumed = f.FutureRound(*args)
                self.assertEqual(resumed.rows, trial.rows)
                self.assertEqual(resumed.rows[0]["gpqaStatus"], "correct")
                self.assertNotIn("observation", resumed.rows[0])
                self.assertTrue(resumed.done(job))
                bridge.assert_called_once()
                saved["closes"] = 2
                saved["seal"] = f.stamp({k: v for k, v in saved.items() if k != "seal"})
                f.runner.save(path / "0/result.json", saved)
                with self.assertRaisesRegex(ValueError, "CLOSE count drift"):
                    f.FutureRound(*args)

    @patch.object(f.os, "umask")
    @patch.object(f, "prepare", return_value=({"approval": "fixture", "launched": False}, {}, {}))
    @patch.object(f, "release", return_value="fixture")
    @patch.object(f, "FutureRound")
    @patch.object(f.fcntl, "flock")
    def test_preflight_and_invalid_approvals_do_not_acquire_lock(self, lock, run, *_):
        out = io.StringIO()
        with patch.object(sys, "argv", ["preflight"]), contextlib.redirect_stdout(out):
            f.main()
        self.assertFalse(json.loads(out.getvalue())["launched"])
        for args in (["fixture"], ["fixture", "--deadline", "1"], ["wrong", "--deadline", "9999999999"]):
            with patch.object(sys, "argv", ["run", "--approve", *args]), self.assertRaises(ValueError):
                f.main()
        lock.assert_not_called()
        run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
