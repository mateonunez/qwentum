"""Model-free checks for sealed variant, projection, safety and pairing boundaries."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

import ud_series as study
from transfer import stamp
from ud_rows import STRIDE, scale_only


class Tests(unittest.TestCase):
    def test_schedule(self):
        items = study.jobs(study.PLAN)
        self.assertEqual(len(items), 124)
        self.assertEqual([j["index"] for j in items], list(range(124)))
        self.assertEqual(len({(j["id"], j["variant"]) for j in items}), 124)
        self.assertEqual([j["variant"] for j in items[:5]], ["Original", "H1", "H2", "H3", "H1"])
        self.assertTrue(all(j["cap"] == (1024 if j["index"] < 44 else 4096) for j in items))
        for change in (dict(source="f" * 64), dict(variants=["H1"]), dict(closeRows={})):
            with self.assertRaises(ValueError):
                study.jobs({**study.PLAN, **change})

    def test_scales_leave_all_codes_intact(self):
        block = bytes(range(208)) + np.float16(-1.25).tobytes()
        expected = bytes(range(208)) + np.float16(-2.5).tobytes()
        self.assertEqual(scale_only(block * 8, 2), expected * 8)

    def test_bad_rows_do_not_touch_files(self):
        for name in ("Original", "H1", "H2", "H3"):
            with self.assertRaises(ValueError), study.edited_file(None, name, bytes(STRIDE)):
                self.fail("Opened a model")

    def test_deadline_precedes_power_and_inference(self):
        state = study.Study.__new__(study.Study)
        state.deadline = 1
        with patch.object(study.runner, "safety", side_effect=AssertionError):
            self.assertEqual(state.guard(True), "paused")

    def test_still_running_parent_is_rejected(self):
        with patch.object(study.runner, "inspect_plan", return_value={"ready": True, "protocol": "p"}), \
                patch.object(study, "read", return_value=dict(digest=study.PARENT["digest"],
                                                              protocol="p", state="running")):
            with self.assertRaisesRegex(ValueError, "not complete"):
                study.parent_rows({}, None)

    def test_immutable_reference_checks_hash_and_scoring(self):
        job = study.runner.contract.jobs(study.PARENT)[0]
        question = dict(ids=[5, 6], expected=0, cap=1024)
        ids = [12] * 1024
        turns = [dict(tokenIds=ids, promptHash=stamp(question["ids"]), sequenceHash=stamp(ids),
                      reasoning=1024)]
        record = dict(tag="t", job=job, protocol="p", wall=4, generated=1024, active=2, reasoning=1024,
                      repeatTokens=1024, end="limit", reward=0, gpqaStatus="unfinished", naturalEnd=False,
                      turnsHash=stamp(turns))
        record["seal"] = stamp(record)
        trace = dict(digest=study.PARENT["digest"], tag="t", index=0, protocol="p", turns=turns)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            study.runner.save(root / "result.json", record)
            study.runner.save(root / "reasoning.json", trace)
            row, _, seal, loop = study.validated_trace(root, study.PARENT, job, "p", question, None)
            self.assertEqual((row["end"], seal, loop["length"]), ("limit", record["seal"], 1024))
            with self.assertRaises(ValueError):
                study.validated_trace(root, study.PARENT, job, "p", dict(question, ids=[6]), None)
            ids[0] = 2
            study.runner.save(root / "reasoning.json", trace)
            with self.assertRaises(ValueError):
                study.validated_trace(root, study.PARENT, job, "p", question, None)
