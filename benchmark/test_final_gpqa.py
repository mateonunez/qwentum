"""Offline behavior checks for held GPQA and the last paired policies."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import final_gpqa as f
import final_methods as m
import numpy as np
import unified as u
from phases import tok


class FinalGPQA(unittest.TestCase):
    def test_only_empty_first_interrupt_can_release_hold(self):
        state = u.initial(u.load(u.PLAN))
        state.update(error="KeyboardInterrupt", stage="score", weights="test")
        state["panels"][0]["status"] = "complete"
        long = state["panels"][1]
        long.update(status="interrupted", item=0)
        with tempfile.TemporaryDirectory() as folder, patch.object(u, "LONG_HOLD", Path(folder) / "hold"):
            u.save(u.LONG_HOLD, dict(plan=state["plan"], weights="test", before="long"))
            long["arms"][0]["rows"][0] = {"status": "wrong"}
            with self.assertRaises(ValueError):
                u.check_long_hold(state, True)
            long["arms"][0]["rows"][0] = None
            self.assertTrue(u.LONG_HOLD.exists())
            u.check_long_hold(state, True)
            self.assertFalse(u.LONG_HOLD.exists())

    def test_rotation_moves_text_and_reverses_indices(self):
        prompt = tok.encode(
            "Question\nA) one\nB) two\nC) three\nD) four\nReply with the letter only.\n<think>"
        ).ids
        self.assertEqual(m.rotate(prompt, 0), prompt)
        self.assertIn("A) two\nB) three\nC) four\nD) one", tok.decode(m.rotate(prompt, 1)))
        logits = [np.roll([0.0, 0.0, 5.0, 0.0], -s) for s in range(4)]
        self.assertEqual(m.consensus(logits, range(4), 1)[0], 2)
        self.assertEqual(m.consensus(logits, [0] * 4, 1)[0], 1)
        self.assertEqual(m.consensus(logits[:3], range(4), 1)[0], 1)

    def test_repeat_detector_requires_three_signals(self):
        rule = u.load(f.PLAN)["H36"]
        rng = np.random.default_rng(42)
        values = m.signals(
            np.tile(rng.normal(size=(32, 64)), (2, 1)), np.zeros((64, 4)), list(range(32)) * 2
        )
        self.assertTrue(m.triggered(values, rule))
        for v in [(0.0, 1, 0.0), (1.0, 0, 0.0), (1.0, 1, 10.0)]:
            self.assertFalse(m.triggered(v, rule))

    def test_eligibility_budget_and_form(self):
        rows = [
            dict(
                status="wrong",
                choice=0,
                reasoning=1,
                ms=4,
                firstMs=2,
                emitted=n,
                sequence="fixture",
                others="identity",
                wallMs=8,
                pauseMs=4,
                monitorMs=0,
            )
            for n in (100, 1021)
        ]
        rows.append(dict(rows[0], status="invalid", choice=None))
        panel = dict(
            name="short", ids=[1, 2, 3], budget=1024, arms=[dict(rows=[None] * 3) for _ in f.NAMES]
        )
        calls = []

        def engine(path, requests, tag, warm, **kwargs):
            for query in requests:
                calls.append(query)
                z = np.zeros(1024)
                z[m.ids[(-query[0] + 2) % 4]] = 5
                kwargs["on_sample"](0, z, dict(emitted=1, inputTokens=len(query)))

        with (
            patch.object(u, "patched"),
            patch.object(u, "patch_head"),
            patch.object(u, "read_row", return_value=b"x"),
            patch.object(u, "execute", engine),
        ):
            f.rotate_panel(
                panel, rows, ({}, None, b"x"), [[[i] for i in range(4)]] * 3, [2, 0, 0], lambda **_: None
            )
        self.assertEqual(len(calls), 8)
        out = panel["arms"][0]["rows"]
        self.assertEqual([r["choice"] for r in out], [2, 0, None])
        self.assertEqual([r["extraTokens"] for r in out], [4, 0, 0])
        self.assertEqual(out[2]["status"], "invalid")

    def test_fixed_manifest(self):
        spec = u.load(f.PLAN)
        self.assertEqual(spec["pending"], ["H20.1", "H35"])
        self.assertEqual(spec["h33"], u.stamp(u.load(f.memory.PLAN)))
        self.assertEqual(len(spec["H37"]["minMargins"]), 21)
        self.assertGreater(min(spec["H37"]["minMargins"]), 0)
        self.assertLessEqual(spec["H37"]["norm"], spec["H37"]["bound"])
        self.assertEqual(spec["H37"]["stable"], [1, 2])
        self.assertEqual(spec["H37"]["cost"], 1312)
        self.assertEqual(spec["stopBefore"], "math")
