"""Only synthetic tokens, prompts and Q8 blocks. No engine, weights or worker."""

import tempfile
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

import home_gpqa as g
import numpy as np

MIX = "Mix-H37-75"
ENTRY = {"id": MIX, "control": "H37", "reference": "Original", "strength": 75, "revision": None}


def plan(**change):
    p = {
        "schema": g.SCHEMA,
        "registry": g.REGISTRY["registry"],
        "goal": "quality",
        "run": "12345678-0000-4000-8000-012345678901",
        "entries": [{**ENTRY, **change}],
    }
    return dict(p, digest=g.stamp(p))


def fake_row(arm, frozen):
    return g._encode(np.full(2048, 1.0 if arm == "Original" else 2.0))


def grade():
    return {
        "status": "wrong",
        "reasoning": 12,
        "emitted": 15,
        "ms": 50,
        "firstMs": 4,
        "wallMs": 55,
        "ended": True,
        "sequence": "a" * 64,
    }


class HomeGPQA(TestCase):
    def setUp(self):
        self.plan = g.validate(plan())
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        rows, elapsed = g.material(self.plan, fake_row)
        self.prepared = {
            "rows": rows,
            "elapsed": elapsed,
            "protocol": "c" * 64,
            "hashes": {k: g.sha(v) for k, v in rows.items()},
        }
        g.bind(self.folder / "plan.json", self.plan)
        g.bind(self.folder / "protocol.json", {"digest": "c" * 64, "hashes": self.prepared["hashes"]})
        safe = patch.object(g, "safety", return_value=(None, 95))
        self.safety = safe.start()
        self.addCleanup(safe.stop)

    def test_contract(self):
        self.assertEqual(
            self.plan["digest"], "fb775df2549473b17d3f63b7b5057ebf6d9f414c1264bd2ac2589f4bdf2bccf9"
        )
        cases = [
            {"id": "H37"},
            {"id": "H29"},
            {"id": "P-local-aabb22ee.v1"},
            {"id": "H33.1"},
            {"control": "x"},
            {"strength": True},
            {"strength": 0},
            {"reference": "H37"},
            {"path": "untrusted"},
        ]
        for changes in cases:
            with self.assertRaises(ValueError):
                g.validate(plan(**changes))
        g.validate(plan(id="P-local-aabb22ee.v1", revision="e" * 64))
        g.validate(plan(id="H29", strength=100))
        with self.assertRaises(ValueError):
            g.validate(dict(self.plan, goal="speed"))
        tasks = g.jobs(self.plan)
        self.assertEqual((len(tasks), tasks[0]["question"], tasks[33]["arm"]), (93, "E27", MIX))

    def test_interpolation(self):
        data = self.prepared["rows"][MIX]
        self.assertEqual(len(data), 2176)
        np.testing.assert_allclose(g._decode(data), 1.75, atol=0.002)
        with self.assertRaises(ValueError):
            g.material(self.plan, lambda *_: fake_row("Original", None))

    def session(self, until="long"):
        return g.Session(self.plan, self.folder, self.prepared, until)

    @staticmethod
    def fill(session, pending):
        for job in pending:
            session.current = job
            session.finish(grade())

    def test_new_formula_and_paired_control(self):
        name = "P-local-123456ab.v1"
        spec = {
            "id": name, "control": "Shuffle-" + name, "reference": "Original",
            "revision": "a" * 64, "formula": {"tokens": ["O", "E", "-", "C", "perp"], "milliNorm": 120},
        }
        def payload(**change):
            obj = {**plan(), "schema": g.FORMULA_SCHEMA, "entries": [{**spec, **change}], "goal": "speed"}
            obj.pop("digest")
            return dict(obj, digest=g.stamp(obj))

        test = g.validate(payload())
        self.assertEqual(test["digest"], "277869ba1c579ac554d31e546f881b519b9de30a755e7c533ac533ab1f89172a")
        for bad in [{"strength": 1}, {"control": "H37"}, {"reference": "H29"}, {"revision": None}]:
            with self.assertRaises((ValueError, TypeError)):
                g.validate(payload(**bad))
        rng = np.random.default_rng(42)
        axes = {k: rng.normal(0, .02, 2048) for k in "COE"}
        original = g._encode(axes["C"])
        axes["C"] = g._decode(original)
        delta = g.home_formula.direction(spec["formula"], axes)
        self.assertAlmostEqual(float(np.linalg.norm(delta)), 0.120)
        self.assertAlmostEqual(float(delta @ axes["C"]), 0)
        with patch.object(g.home_formula, "original_axes", return_value=axes):
            rows, _ = g.material(test, lambda *_: original)
        self.assertEqual(rows["Original"], original)
        self.assertEqual(rows[name], g._encode(axes["C"] + delta))
        shuffled = np.random.default_rng(74112).permutation(delta)
        self.assertEqual(rows[spec["control"]], g._encode(axes["C"] + shuffled))
        self.assertEqual(len(set(rows.values())), 3)
        info = g.home_formula.diagnostics(test, rows)
        self.assertEqual(set(info), {name, spec["control"]})
        self.assertEqual(info[name]["changed"], int(np.count_nonzero(g._decode(rows[name]) - axes["C"])))
        self.assertAlmostEqual(info[name]["norm"], 0.12, delta=0.005)
        self.assertEqual(len(g.jobs(test)), 93)
        self.assertEqual(g.jobs(test)[33]["arm"], name)

    def test_formula_interpreter_rejects_unsafe_degenerate_and_untyped_programs(self):
        for tokens in [[], ["C", "O"], ["E", "C", "exec"], ["C", "C", "-"], ["0", "unit"],
                       ["C", "1", "+"], ["C", "C", "perp"], ["O"] * 32, ["1", "C", "reflect"]]:
            with self.assertRaises(ValueError):
                g.home_formula.direction({"tokens": tokens, "milliNorm": 80}, {"C": np.ones(2048), "O": np.ones(2048), "E": np.ones(2048)})
        for dose in [0, -42, 421, 0.2, True]:
            with self.assertRaises(ValueError):
                g.home_formula.direction({"tokens": ["E"], "milliNorm": dose})

    def test_short_then_long_restore_and_complete(self):
        short = self.session("short")
        short.execute(self.fill)
        self.assertEqual(len(short.rows), 33)
        self.assertEqual(g.contract._read(self.folder / "live.json")["state"], "short")
        both = self.session()
        both.execute(self.fill)
        self.assertEqual(len(both.rows), 93)
        self.assertEqual(both.rows[:33], short.rows)
        self.session().execute(lambda *_: self.fail("completed plan was restarted"))
        self.prepared["protocol"] = "d" * 64
        with self.assertRaises(ValueError):
            self.session()

    def test_error_discards_partial_progress_but_retains_grades(self):
        def fail(session, pending):
            self.fill(session, pending[:1])
            session.current = pending[1]
            session.generated = 22
            raise RuntimeError("interrupted")

        with self.assertRaises(RuntimeError):
            self.session().execute(fail)
        report = g.contract._read(self.folder / "live.json")
        self.assertEqual((report["state"], report["current"], report["generated"]), ("error", None, 0))
        self.assertEqual(len(self.session().rows), 1)

    def test_pause_resume_and_damage(self):
        def pause(session, pending):
            self.fill(session, pending[:1])
            g.save(self.folder / "stop.json", {"session": session.session, "digest": self.plan["digest"]})
            session.guard()

        self.session().execute(pause)
        state = g.contract._read(self.folder / "live.json")
        self.assertEqual(state["state"], "paused")
        self.assertEqual(len(self.session().rows), 1)
        self.session().guard()  # A previous session's stop request cannot pause a new one.
        state["rows"][0]["question"] = "E00"
        g.save(self.folder / "live.json", state)
        with self.assertRaises(ValueError):
            self.session()

    def test_safety_and_output_limits(self):
        self.safety.return_value = ("power", 9)
        self.session().execute(lambda *_: self.fail("power hold ignored"))
        self.assertEqual(g.contract._read(self.folder / "live.json")["state"], "power")
        run = self.session()
        run.current = run.all[0]
        for change in ({"emitted": 1025}, {"ended": False}, {"ms": -1}, {"status": "pending"}):
            with self.assertRaises(ValueError):
                run.finish({**grade(), **change})
        self.assertFalse(run.rows)
