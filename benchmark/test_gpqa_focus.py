"""Exercise the shortened schedule on isolated in-memory results, without inference."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import gpqa_focus as f
import temporal_schedule as scheduler
import temporal_gpqa as w
import unified as u


class FocusTest(unittest.TestCase):
    def test_schedule(self):
        spec = u.load(f.PLAN)
        self.assertEqual(u.stamp(spec), scheduler.FOCUS_HASH)
        self.assertEqual(spec["history"], f.history())
        self.assertEqual(spec["partial"], {"H4-D": [32, 33]})
        self.assertEqual(len(spec["prior"]), 22)
        self.assertEqual(len(spec["arms"]), 13)
        self.assertEqual(len(set(spec["deferred"] + spec["roster"])), 59)
        self.assertEqual(set(spec["roster"]), set(spec["prior"] + spec["arms"]))
        self.assertTrue(set(w.REFERENCES + w.H38_CONTROLS) <= set(spec["roster"]))
        self.assertNotIn("H34.1", spec["arms"])

    def test_approval_and_resume(self):
        spec = u.load(f.PLAN)
        state = u.initial(spec)
        state.update(id=f.ID, profile=f.LIMITS, stage="score")
        original = u.load(u.REPORT)["panels"][1]["arms"][0]
        history = []
        known = f.with_h37(f.configs())
        tasks = w.inputs(u.load(u.PLAN))
        planned, prior = f.design(u.load(u.REPORT), u.load(f.ext.REPORT), tasks, f.configs())
        self.assertEqual(planned, spec)
        variants = {n: None for n in f.STATIC}
        args = (spec, state, prior, known, tasks[1], variants, None, None)

        def fake_measure(snapshot, panel, inputs, j, variant, projection, *, calibration, **kw):
            a = panel["arms"][j]
            for i, r in enumerate(a["rows"]):
                if r:
                    continue
                history.append((a["name"], i))
                a["rows"][i] = dict(original["rows"][i])
                calibration()
                if len(history) == 23:
                    raise KeyboardInterrupt

        def fake_decoder(snapshot, panel, baseline, variant, inputs, *, on_update):
            for i, r in enumerate(baseline):
                for a in panel["arms"]:
                    history.append((a["name"], i))
                    a["rows"][i] = f.memory.decision(r, r["choice"], [])
                panel.update(phase="verify", item=i, active=0)
                on_update(panel)

        def fake_cycle(panel, baseline, variant, inputs, matched, projection, rule, publish):
            for i, r in enumerate(baseline):
                history.append(("H36", i))
                panel["arms"][2]["rows"][i] = f.memory.decision(
                    r, r["choice"], [], trigger=False, detectorMs=0
                )
                publish(item=i, phase="cycle")

        with (
            tempfile.TemporaryDirectory() as tmp,
            patch.object(f, "REPORT", Path(tmp) / "focus.json"),
            patch.object(u, "measure", side_effect=fake_measure),
            patch.object(f.memory, "run_panel", side_effect=fake_decoder),
            patch.object(f.final, "cycles", side_effect=fake_cycle),
            patch.object(f.budget, "duty", 1),
        ):
            with self.assertRaises(KeyboardInterrupt):
                f.execute(*args)
            self.assertEqual(u.load(f.REPORT)["status"], "interrupted")
            f.check(spec, state, prior, known, tasks[1][1])
            f.execute(*args)
            f.execute(*args)
            self.assertEqual(len(set(history)), 260)
            self.assertEqual(len(history), 260)
            self.assertEqual(len(state["panels"][0]["audit"]), 35)
            self.assertEqual(state["stage"], "selection")
            self.assertEqual(f.history(), spec["history"])
            with patch.object(scheduler, "focus_complete", return_value=True):
                refs, seals = w.controls(u.load(w.manifest(w.ID)), tasks, f.configs(), ready=True)
                self.assertEqual(len(seals), 2)
                self.assertEqual(set(refs[1]), set(w.REFERENCES))
            state["panels"][0]["arms"][0]["rows"][0]["sequence"] = "changed"
            with self.assertRaises(ValueError):
                f.check(spec, state, prior, known, tasks[1][1])

    def test_clean_exit_gate(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = {"status": "complete", "stage": "selection", "panels": [{"status": "complete"}]}
            with (
                patch.multiple(
                    scheduler, CACHE=root, REPORT=root / "parent.json", STATUS=root / "power.json"
                ),
                patch.object(scheduler, "focus_state", return_value=data),
            ):
                out = scheduler.output(f.ID)
                out.write_text(json.dumps(data))
                scheduler.STATUS.write_text('{"state":"complete"}')
                self.assertFalse(scheduler.gate(w.ID))
                scheduler.record_focus_exit()
                self.assertTrue(scheduler.gate(w.ID))
                self.assertFalse(scheduler.gate(w.INTERFERENCE))
                out.write_text("changed")
                with self.assertRaises(RuntimeError):
                    scheduler.gate(w.ID)
