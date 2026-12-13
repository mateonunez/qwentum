"""Simulate the complete post-Long handoff. No engines or writes to shared checkpoints."""

import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import temporal_gpqa as w
import temporal_schedule as scheduler
import unified as u


def fixture(batch):
    spec = u.load(w.manifest(batch))
    state = u.initial(spec)
    state.update(id=batch, shortSeal="short", profile=w.LIMITS)
    refs, tasks = [], []
    for lane in spec["lanes"]:
        keys = [0] * len(lane["ids"])
        tasks.append(([], keys))
        rows = [
            dict(
                choice=0,
                status="correct",
                reasoning=100,
                emitted=104,
                firstMs=2,
                ms=50,
                sequence=u.stamp(q),
                others=str(q),
                stopLogit=1.0,
                targetDuty=1,
                pauseMs=0,
            )
            for q in lane["ids"]
        ]
        refs.append({n: dict(name=n, rows=rows) for n in spec["controls"]})
    known = {n: dict(matrix="same", name=n, row=u.digest(b"original")) for n in spec["controls"]}
    for c in spec["configs"]:
        c["matrix"] = "same"
    state["plan"] = u.stamp(spec)
    seals = ["short", "long", "first", "second"][: 2 + list(scheduler.ALL_SEALS).index(batch)]
    return spec, state, tasks, [(c, None, None) for c in spec["configs"]], known, refs, seals


class TemporalTest(unittest.TestCase):
    def test_plans_and_checkpoint(self):
        for batch, seal in scheduler.ALL_SEALS.items():
            plan = u.load(w.manifest(batch))
            self.assertEqual(u.stamp(plan), seal)
            self.assertEqual(plan["generations"], 31 * len(plan["arms"]))
            self.assertEqual(plan["tokenCap"], 93184 * len(plan["arms"]))
            for name in plan["arms"]:
                self.assertEqual(len(plan["audit"][name]["minMargins"]), 21)
                self.assertGreater(min(plan["audit"][name]["minMargins"]), 0)
        self.assertEqual(u.load(w.manifest(w.FOLLOWUP))["after"], w.FIRST_SEAL)
        third = u.load(w.manifest(w.INTERFERENCE))
        self.assertEqual(third["after"], w.SECOND_SEAL)
        self.assertEqual(third["arms"], ["H38-C", "H38.1", "H38.2"])
        self.assertNotIn(w.INTERFERENCE, scheduler.SEALS)
        for a in third["audit"].values():
            self.assertEqual(a["constraints"], 1942)
            self.assertEqual(a["targets"], [128, 80, 192, 512, 512, None])
            self.assertLessEqual(a["norm"], 0.419861223)

    def test_resume_and_audit(self):
        for batch in scheduler.ALL_SEALS:
            spec, state, tasks, variants, known, refs, seals = args = fixture(batch)
            history, written = [], []

            def fake_measure(snapshot, panel, inputs, j, variant, projection, *, calibration):
                arm = panel["arms"][j]
                for i, q in enumerate(panel["ids"]):
                    if arm["rows"][i] is not None:
                        continue
                    history.append((panel["name"], arm["name"], q))
                    row = refs[0 if panel["name"] == "short" else 1]["Original"]["rows"][i]
                    arm["rows"][i] = dict(row, reasoning=75, emitted=79, ms=37)
                    if batch == w.INTERFERENCE and i:
                        arm["rows"][i]["stopLogit"] += [0.0, -0.5, 0.25][j]
                    if arm["name"] == "H31.4" and q == 44:
                        arm["rows"][i].update(status="wrong", choice=2)
                    calibration()
                    if len(history) == 16:
                        raise KeyboardInterrupt

            with (
                patch.object(u, "measure", side_effect=fake_measure),
                patch.object(u, "read_row", return_value=b"original"),
                patch.object(u, "save", side_effect=lambda path, value: written.append(path)),
                patch.object(w.budget, "duty", 1.0),
            ):
                with self.assertRaises(KeyboardInterrupt):
                    w.execute(*args)
                self.assertEqual(state["status"], "interrupted")
                with self.assertRaises(ValueError):
                    w.execute(*args[:-1], ["drift", *seals[1:]])
                w.execute(*args)
                w.execute(*args)
                self.assertEqual(set(written), {w.report(batch)})
            self.assertEqual(
                history, [(l["name"], a, q) for l in spec["lanes"] for a in spec["arms"] for q in l["ids"]]
            )
            self.assertEqual(state["status"], "complete")
            audit = state["panels"][1]["audit"]
            self.assertTrue(audit[spec["arms"][0]]["Original"]["passed"])
            if batch == w.FOLLOWUP:
                self.assertFalse(audit["H31.4"]["Original"]["passed"])
                self.assertEqual(audit["H31.4"]["H31"]["earlierWrong"], [44])
                self.assertIn("H16.4", audit["H31.4"])
                self.assertIn("H31.2", audit["H31.3"])
            if batch == w.INTERFERENCE:
                self.assertIn("H38-C", audit["H38.1"])
                self.assertIn("H38.2", audit["H38.1"])
                self.assertIn("H7-3D", audit["H38.1"])
                contrast = state["panels"][1]["initialContrast"]
                self.assertEqual(contrast["opposed"], 19)
                self.assertEqual(contrast["shifts"][1]["plus"], -0.5)
                self.assertEqual(contrast["shifts"][1]["minus"], 0.25)
                self.assertFalse(contrast["shifts"][0]["opposed"])
            state["panels"][1]["arms"][0]["rows"][1]["sequence"] = "changed"
            with self.assertRaises(ValueError):
                w.execute(*args)

    def test_scheduler_requires_every_supplement_and_a_clean_exit(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with patch.multiple(
                scheduler,
                REPORT=root / "primary.json",
                STATUS=root / "charge.json",
                CACHE=root,
                OWNER=root / "first.lock",
            ):
                self.assertFalse(scheduler.gate(w.ID))
                scheduler.STATUS.write_text('{"state":"complete"}')
                complete = {"status": "complete"}
                scheduler.REPORT.write_text(
                    json.dumps(dict(stage="selection", status="paused", panels=[complete] * 2))
                )
                for name in ["long-extension-v1", "h33-v1", "gpqa-final-v1"]:
                    path = scheduler.output(name)
                    path.write_text('{"status":"running"}')
                    self.assertFalse(scheduler.gate(w.ID))
                    path.write_text(json.dumps(dict(status="complete", panels=[complete])))
                self.assertTrue(scheduler.gate(w.ID))
                path = scheduler.output(w.ID)
                path.write_text(json.dumps(dict(id=w.ID, plan=w.FIRST_SEAL, status="complete")))
                with self.assertRaises(RuntimeError):
                    scheduler.gate(w.FOLLOWUP)
                scheduler.receipt(w.ID).write_text(
                    json.dumps(dict(exit=0, sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
                )
                self.assertTrue(scheduler.gate(w.FOLLOWUP))
                second = scheduler.output(w.FOLLOWUP)
                second.write_text(json.dumps(dict(id=w.FOLLOWUP, plan=w.SECOND_SEAL, status="complete")))
                self.assertFalse(scheduler.gate(w.INTERFERENCE))
                scheduler.receipt(w.FOLLOWUP).write_text(
                    json.dumps(dict(exit=0, sha256=hashlib.sha256(second.read_bytes()).hexdigest()))
                )
                with scheduler.acquire(scheduler.OWNER):
                    self.assertFalse(scheduler.gate(w.INTERFERENCE))
                self.assertTrue(scheduler.gate(w.INTERFERENCE))
                path.write_text(path.read_text() + " ")
                with self.assertRaises(RuntimeError):
                    scheduler.gate(w.FOLLOWUP)
                with self.assertRaises(RuntimeError):
                    scheduler.gate(w.INTERFERENCE)
                second.write_text(second.read_text() + " ")
                with self.assertRaises(RuntimeError):
                    scheduler.gate(w.INTERFERENCE)


if __name__ == "__main__":
    unittest.main()
