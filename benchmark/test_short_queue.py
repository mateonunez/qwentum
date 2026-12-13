"""Model-free admission, resume, and Short-to-Long boundary tests."""

import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
import short_queue as q
import unified as u
from efficiency import encode
from resource_budget import budget
from short_h16 import HASHES, TARGETS
from short_h253 import HASHES as REACH
from short_h253 import alternatives
from short_margins import HASHES as MARGINS
from short_margins import robust_edit
from short_protected import ROW_HASH, select


class ShortQueue(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.registered = q.read(q.ROSTER)
        override = patch.multiple(
            q,
            CACHE=root,
            REPORT=root / "report.json",
            PARENT=root / "parent.json",
            SEALED=root / "closed.json",
            ROSTER=root / "registry.json",
        )
        override.start()
        self.addCleanup(override.stop)
        self.plan = u.load(u.PLAN)
        self.frozen = u.load(u.FREEZE)
        self.inputs = ([[1], [2]], [0, 0])
        self.cfg = self.frozen["configs"][0]
        self.matrix = b"original"
        self.cfg["matrix"] = u.digest(self.matrix)
        self.src = {
            "parent": u.stamp(self.plan),
            "weights": "weights",
            "profile": self.frozen["profile"],
            "ids": [27, 28],
            "budget": 1024,
            "prompts": u.stamp(self.inputs[0]),
            "targets": u.digest(bytes(self.inputs[1])),
        }
        self.parent = u.initial(self.plan)
        self.parent.update(profile=self.src["profile"], weights="weights", status="running")
        self.short = self.parent["panels"][0]
        self.short.update(status="complete", ids=self.src["ids"])
        self.row = {
            "status": "correct",
            "choice": 0,
            "ms": 10,
            "firstMs": 2,
            "emitted": 10,
            "reasoning": 7,
            "others": "same",
        }
        for arm in self.short["arms"]:
            arm["rows"] = [dict(self.row), dict(self.row)]
        q.PARENT.write_text(json.dumps(self.parent))
        fake = patch.object(
            q,
            "sources",
            return_value=(self.src, {"H16": self.short["arms"][0]}, [self.cfg, dict(self.cfg, name="H16")]),
        )
        fake.start()
        self.addCleanup(fake.stop)

    def register(self, name="H16.3", scale=1):
        info = {name: {"title": ["Titolo", "Title"], "help": ["Spiegazione", "Explanation"]}}
        q.register("H16", {name: encode(np.full((64, 32), scale))}, info, {})

    def drain(self, measure):
        with (
            patch.object(u, "measure", side_effect=measure),
            patch.object(u, "read_row", return_value=b"source"),
        ):
            q.drain(
                self.plan,
                self.parent,
                self.inputs,
                (dict(self.cfg, row=u.digest(b"source")), self.matrix, b"source"),
            )

    def test_registered_refinements(self):
        batch = self.registered[0]
        self.assertEqual(q.stamp(batch["spec"]), batch["id"])
        spec = batch["spec"]
        self.assertEqual(spec["baseline"], "H16")
        self.assertEqual(spec["generations"], 33)
        self.assertEqual(spec["audit"]["targets"], TARGETS)
        self.assertEqual([(c["name"], c["row"]) for c in spec["configs"]], list(HASHES.items()))
        self.assertTrue(
            all(
                v["constraints"] == 2054 and v["minMargin"] > 0 for v in spec["audit"]["development"].values()
            )
        )

    def test_registered_reachability(self):
        batch = self.registered[1]
        self.assertEqual(q.stamp(batch["spec"]), batch["id"])
        spec = batch["spec"]
        self.assertEqual(spec["previous"], self.registered[0]["id"])
        self.assertEqual(spec["generations"], 22)
        self.assertEqual([(c["name"], c["row"]) for c in spec["configs"]], list(REACH.items()))
        self.assertEqual(spec["audit"]["passed"], {"H25.3-E": 3, "H25.3-L": 5})
        for result in spec["audit"]["development"].values():
            self.assertEqual(sum(a != b for a, b in zip(TARGETS, result["targets"])), 1)
            self.assertGreater(min(result["minMargins"]), 0)
        labels = [
            {"question": i, "t": t, "status": s}
            for i, t, s in [
                (1, 80, "correct"),
                (1, 80, "correct"),
                (1, 256, "correct"),
                (1, 128, "wrong"),
                (1, 64, "correct"),
                (2, 192, "correct"),
                (5, 80, "correct"),
            ]
        ]
        self.assertEqual(
            list(alternatives(labels, [80, 128, 192, 256])), [("H25.3-E", 1, 80), ("H25.3-L", 2, 192)]
        )

    def test_new_invalid_blocks_a_pass_even_with_token_and_time_savings(self):
        control = {"name": "H16", "rows": [dict(self.row), dict(self.row, status="unfinished")]}
        trial = {"name": "trial", "rows": [dict(r, emitted=5, ms=5) for r in control["rows"]]}
        trial["rows"][1]["status"] = "invalid"
        result = q.paired_audit(self.plan, self.short, control, [trial])[1]
        self.assertEqual(result["newInvalid"], [28])
        self.assertFalse(result["qualityPreserved"])
        self.assertFalse(result["passed"])

    def test_registered_margin_and_cost_rows(self):
        batch = self.registered[2]
        self.assertEqual(q.stamp(batch["spec"]), batch["id"])
        spec = batch["spec"]
        self.assertEqual(spec["previous"], self.registered[1]["id"])
        self.assertEqual(spec["baseline"], "H16")
        self.assertEqual(spec["generations"], 22)
        self.assertEqual([(c["name"], c["row"]) for c in spec["configs"]], list(MARGINS.items()))
        audit = spec["audit"]
        self.assertEqual(audit["comparisons"], {"H16.3": HASHES["H16.3"]})
        self.assertEqual(spec["excluded"], [30, 41])
        self.assertEqual(audit["extraExclusions"], [[92]])
        search = audit["search"]
        self.assertEqual(
            [search[k] for k in ("tested", "withinCap", "endpointStable", "tied")], [72, 37, 21, 2]
        )
        self.assertEqual(search["baselineSteps"] - search["steps"], 112)
        self.assertEqual(search["stoppable"], 5)
        robust, cost = (audit["development"][name] for name in MARGINS)
        self.assertEqual(robust["norm"], search["cap"])
        self.assertLessEqual(cost["norm"], search["cap"])
        self.assertGreater(cost["norm"], search["previousCap"])
        self.assertEqual(robust["targets"], TARGETS)
        self.assertEqual(cost["targets"], [128, 80, 192, 512, 512, None])
        self.assertGreater(min(robust["minMargins"]), audit["controlMinMargin"])
        for result in (robust, cost):
            self.assertEqual(len(result["minMargins"]), 21)
            self.assertGreater(min(result["minMargins"]), 0)

    def test_raw_robust_constraints_include_both_signs_and_both_endpoints(self):
        h = np.eye(4).reshape(1, 4, 4)
        gaps = np.array([[-2.0, 3.0, 2.0, -3.0]])
        mask = np.array([[1, 1, -1, -1]])
        delta = robust_edit(h, gaps, mask, np.array([0.0, -5.0, 0.0, 5.0]))
        np.testing.assert_allclose(delta, [3 / 0.95, -2 / 1.05, -3 / 0.95, 2 / 1.05])

    def test_protected_schedule_is_one_paired_arm_after_v5(self):
        prior, batch = self.registered[2:4]
        spec = batch["spec"]
        self.assertEqual(q.stamp(spec), batch["id"])
        self.assertEqual(spec["previous"], prior["id"])
        self.assertEqual(spec["generations"], 11)
        self.assertEqual([(c["name"], c["row"]) for c in spec["configs"]], [("H31.1", ROW_HASH)])
        self.assertEqual(spec["baseline"], "H16")
        audit = spec["audit"]
        self.assertEqual(audit["direct"], "H31")
        self.assertEqual(audit["comparisons"]["H31"], MARGINS["H31"])
        original = prior["spec"]["audit"]["development"]["H31"]
        protected = audit["development"]["H31.1"]
        for key in ["targets", "scales", "constraints"]:
            self.assertEqual(protected[key], original[key])
        self.assertEqual(protected["rho"], 0.55)
        self.assertLessEqual(protected["norm"], audit["cap"])
        self.assertGreater(min(protected["minMargins"]), min(original["minMargins"]))

    def test_protection_backs_off_in_order_and_rejects_an_empty_search(self):
        with (
            patch("short_protected.protect", side_effect=lambda *args: args[-1]),
            patch("short_protected.quantize", side_effect=lambda c, rho: (b"", np.array([rho]))),
            patch("short_protected.certificate", return_value=(b"candidate", {})),
        ):
            args = (None, np.zeros((1, 2)), None, [1], None)
            self.assertEqual(select(*args, 0.3)[1]["rho"], 0.275)
            with self.assertRaisesRegex(ValueError, "No protected candidate"):
                select(*args, 0.01)

    def test_append_during_execution_and_seal(self):
        self.register()
        self.register()
        before = copy.deepcopy(self.parent)
        visited = []

        def grade(state, panel, inputs, i, variant, projection, *, calibration):
            if not visited:
                self.register("H27", 2)
            visited.append(variant[0]["name"])
            panel["arms"][i]["rows"] = [dict(self.row), dict(self.row)]
            calibration()

        self.drain(grade)
        self.assertEqual(visited, ["H16.3", "H27"])
        self.assertEqual(self.parent, before)
        self.assertEqual(q.read(q.REPORT)["status"], "complete")
        self.assertEqual(len(q.read(q.SEALED)["accepted"]), 2)
        with self.assertRaisesRegex(ValueError, "Long"):
            self.register("H28", 3)
        self.drain(lambda *a, **k: self.fail("completed measurements must not be repeated"))

    def test_long_resumes_only_after_saved_short_then_stops_before_math(self):
        import long_extension as extension
        state = self.parent
        original = b"original close"
        variants = [({"name": name, "row": u.digest(original)}, b"", original) for name in self.plan["arms"]]
        state.update(weights=u.stamp([v[0] for v in variants]))
        events = []
        job = ({"batches": ["saved"]},)
        before = u.stamp(state["panels"][0])

        def measure(_, panel, inputs, i, variant, projection):
            events.append((panel["name"], variant[0]["name"]))

        def boundary(plan, parent, inputs, first, *, expected):
            self.assertEqual(parent["panels"][0]["status"], "complete")
            self.assertEqual(parent["panels"][1]["status"], "queued")
            self.assertIs(first, variants[0])
            self.assertEqual(expected, ["saved"])
            events.append(("seal", None))

        def extra(plan, parent, inputs, prepared):
            self.assertEqual(parent["panels"][1]["status"], "complete")
            self.assertIs(prepared, job)
            events.append(("supplement", None))
            if events.count(("supplement", None)) == 1:
                raise MemoryError()

        with (
            patch.object(u, "REPORT", q.PARENT),
            patch.object(u, "read_row", return_value=original),
            patch.object(u, "validate"),
            patch.object(u, "judge_panel", return_value=[]),
            patch.object(u, "measure", side_effect=measure),
            patch.object(q, "drain", side_effect=boundary),
            patch.object(extension, "run", side_effect=extra),
        ):
            with self.assertRaises(MemoryError):
                u.score(self.plan, state, [self.inputs] * 4, variants, None, job)
            u.score(self.plan, state, [self.inputs] * 4, variants, None, job)
        expected = [("long", self.plan["arms"][i]) for i in self.plan["lanes"][1]["order"]]
        self.assertEqual(events, [("seal", None), *expected, ("supplement", None), ("supplement", None)])
        self.assertEqual(u.stamp(state["panels"][0]), before)
        self.assertEqual((state["status"], state["stage"]), ("paused", "selection"))
        self.assertTrue(all(p["status"] == "queued" for p in state["panels"][2:]))

    def test_resume_retains_first_answer_and_restores_observer(self):
        self.register()
        observer = budget.observer

        def stop(state, panel, *a, **kw):
            panel["arms"][0]["rows"][0] = dict(self.row)
            raise MemoryError()

        with self.assertRaises(MemoryError):
            self.drain(stop)
        self.assertIs(budget.observer, observer)
        self.assertFalse(q.SEALED.exists())

        def resume(state, panel, *a, **kw):
            rows = panel["arms"][0]["rows"]
            self.assertEqual(rows, [self.row, None])
            rows[1] = dict(self.row)

        self.drain(resume)
        self.assertEqual(q.read(q.REPORT)["status"], "complete")

    def test_reject_duplicate_and_tampered_weights(self):
        self.register()
        with self.assertRaisesRegex(ValueError, "already tested"):
            self.register("H27")
        with self.assertRaisesRegex(ValueError, "already tested"):
            self.register("H16.3", 3)
        next(q.CACHE.glob("*.q8")).write_bytes(b"bad")
        with self.assertRaisesRegex(ValueError, "weights changed"):
            self.drain(lambda *a, **k: self.fail("cannot measure altered weights"))

    def test_keep_non_stop_logits_and_input_order_fixed(self):
        self.register()

        def bad(state, panel, *args, **kwargs):
            panel["arms"][0]["rows"] = [dict(self.row, others="different"), dict(self.row)]

        with self.assertRaises(AssertionError):
            self.drain(bad)
        self.inputs[0].reverse()
        with self.assertRaisesRegex(ValueError, "inputs changed"):
            self.drain(bad)
        self.assertFalse(q.SEALED.exists())
