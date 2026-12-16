"""Synthetic checks only. No Docker, inference or scheduler writes."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import ud_night128 as night


class NightTests(unittest.TestCase):
    def test_only_original_and_deadline(self):
        self.assertEqual(night.c.jobs(night.PLAN), night.JOBS)
        self.assertEqual(night.PLAN["context"] + night.PLAN["turnCap"], 131072)
        self.assertEqual([j["variant"] for j in night.JOBS], ["Original"] * 3)
        with patch.object(night, "bridge"):
            with self.assertRaises(ValueError):
                night.receipt(0, "a" * 32, dict(scope="offline", transfer=[]))
            with self.assertRaises(ValueError):
                night.receipt(2**32, "a" * 32, dict(scope="offline", transfer=["H16.3"]))
        run = object.__new__(night.Night)
        run.deadline = 100
        with patch.object(night.time, "time", return_value=40):
            self.assertEqual(run.guard(True), "paused")

    def test_synthetic_supervisor(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(night.c, "ROOT", Path(tmp).resolve()), \
                patch.object(night, "ROOT", Path(tmp).resolve() / night.PLAN["digest"]), \
                patch.object(night.c, "inputs", return_value=(None, None)), \
                patch.object(night.c, "materials", return_value={}), \
                patch.object(night.c, "release_id", return_value="release"):
            run = night.Night(dict(release="release", deadline=100), {}, dict(digest="receipt"))
            self.assertEqual(run.jobs, night.JOBS)
            self.assertFalse(run.gpqa)
            self.assertEqual(night.read(run.folder / "plan.json"), night.PLAN)

    def test_completion_is_not_correction(self):
        rows, streams = [], {}
        for i, q in enumerate(night.c.PLAN["lanes"][0]["ids"]):
            for name in ("Original", "H16.3"):
                status = ("unfinished" if name == "Original" else "wrong") if i == 0 else "correct"
                rows.append(dict(variant=name, id=q, reward=int(status == "correct"), gpqaStatus=status,
                                 active=1, reasoning=2, generated=3, repeatTokens=0))
                streams[name, q] = [1, night.c.CLOSE if name == "H16.3" else 7, 3]
        stats = night.review.paired(rows, streams, "H16.3", "gpqa-short")
        self.assertEqual(stats["transitions"]["unfinished>wrong"], 1)
        self.assertEqual(stats["net"], 0)
        self.assertIn("newWrong", stats["failed"])
        self.assertEqual(stats["closeOnlyReplay"], stats["outcomes"])
        with self.assertRaises(ValueError):
            night.review.paired(rows[:-1], streams, "H16.3", "gpqa-short")
