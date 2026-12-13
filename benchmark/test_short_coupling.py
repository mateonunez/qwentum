"""Model-free checks of the isolated Short v2 handback. Never touch the live queue."""

import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import short_coupling as job


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def write(path, data):
    path.write_text(json.dumps(data))


class ShortCouplingTests(unittest.TestCase):
    def setUp(self):
        self.spec = job.read(job.PLAN)
        self.v1 = job.read(job.LIB / "short-extension-v1.json")

    def prior_report(self):
        panel = dict(name="short-extension-v1", ids=self.v1["ids"], budget=1024, status="complete",
                     arms=[dict(name=c["name"], rows=[None] * 11) for c in self.v1["configs"]])
        return dict(extension=job.stamp(self.v1), parent=self.v1["parent"], weights=self.v1["weights"],
                    profile=self.v1["profile"], status="complete", panels=[panel])

    def test_signed_factorial(self):
        spec = self.spec
        self.assertEqual(job.stamp(self.v1), spec["prior"])
        self.assertEqual(spec["generations"], 33)
        self.assertEqual(spec["ids"], self.v1["ids"])
        self.assertEqual(spec["after"], "H23")
        self.assertEqual(spec["before"], "H11")
        self.assertEqual(spec["replay"]["n"], 11)
        cells = [*spec["configs"], spec["reused"]]
        self.assertEqual([(c["sign38"], c["sign39"]) for c in cells],
                         [(1, 1), (1, -1), (-1, 1), (-1, -1)])
        self.assertEqual({c["row"] for c in cells}, {self.v1["configs"][0]["row"]})
        self.assertEqual(spec["reused"], {**self.v1["configs"][-1], "sign39": -1})

    def test_reject_partial_prior_and_reordered_inputs(self):
        prior = self.prior_report()
        with self.assertRaisesRegex(ValueError, "completion"):
            job.references(self.spec, prior)
        prior["panels"][0]["ids"] = prior["panels"][0]["ids"][::-1]
        with self.assertRaisesRegex(ValueError, "Invalid panel"):
            job.references(self.spec, prior)

    def test_build_reuses_the_row_and_requires_both_negative_hashes(self):
        close = b"frozen closing row"
        def layer(sign):
            return bytes([sign + 1])

        def patch38(path, sign):
            self.assertEqual(path.read_bytes(), bytes(32) + b"source")
            return digest(b"38" + layer(sign))

        reuse = dict(self.spec["reused"], row=digest(close), matrix=digest(layer(-1)),
                     layer38=digest(b"38" + layer(-1)))
        spec = dict(self.spec, reused=reuse, configs=[dict(c, row=digest(close)) for c in self.spec["configs"]])
        negative = {k: v for k, v in reuse.items() if k != "sign39"}
        old = [({"name": "H7.3"}, b"unchanged", close), (negative, layer(-1), close)]
        audit = {"audit": {"H8": {"38": {"hash": reuse["layer38"]}}}}
        modules = {"unified": Mock(digest=digest), "unified_fit": Mock(
            layer38=lambda: (32, b"source"), patch38=patch38, layer39=layer)}
        with tempfile.TemporaryDirectory() as d, patch.object(job, "CACHE", Path(d)), patch.dict(sys.modules, modules):
            variants = job.build_variants(spec, audit, old)
            self.assertEqual({row for _, _, row in variants}, {close})
            self.assertEqual(len({(v["matrix"], v["layer38"]) for v, _, _ in variants + old[1:]}), 4)
            audit["audit"]["H8"]["38"]["hash"] = "changed"
            with self.assertRaisesRegex(ValueError, "polarities"):
                job.build_variants(spec, audit, old)

    def test_resume_only_missing_rows_and_consume_ticket_once(self):
        protocol, parent, inputs = {"key": "test"}, {"n": 297}, ([[123]] * 11, [2] * 11)
        spec = dict(self.spec, parent=job.stamp(protocol), checkpoint=job.stamp(parent),
                    prompts=job.stamp(inputs[0]), targets=digest(bytes(inputs[1])))
        prior = self.prior_report()
        for arm in prior["panels"][0]["arms"]:
            arm["rows"] = [{"test": True}] * 11
        previous = [(c, b"", b"") for c in self.v1["configs"]]
        variants = [(c, b"", b"") for c in spec["configs"]]
        measured = []

        def measure(state, panel, inputs, i, variant, projection, calibration):
            for j, row in enumerate(panel["arms"][i]["rows"]):
                if row is not None:
                    continue
                panel["arms"][i]["rows"][j] = {"test": True}
                measured.append((i, j))
                calibration("gate", j, 8)
                if len(measured) == 12:
                    raise MemoryError()

        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            main = Mock(FREEZE=root / "weights", stamp=job.stamp, digest=digest, save=write,
                        measure=measure, now=lambda: "test")
            main.read_row.return_value = b"base"
            main.judge_panel.return_value = []
            resources = Mock()
            resources.budget.snapshot.return_value = {}
            modules = {"unified": main, "resource_budget": resources,
                       "short_candidates": Mock(candidates=lambda *_: (previous, {})),
                       "short_extension": Mock()}
            paths = dict(LIB=root, PLAN=root / "plan", PARENT=root / "parent", REPORT=root / "report",
                         QUEUE=root / "ticket", FIRST=root / "first")
            with patch.dict(sys.modules, modules), patch.multiple(job, **paths), \
                    patch.object(job, "contract", return_value=spec), \
                    patch.object(job, "build_variants", return_value=variants), \
                    patch.object(job.os, "execv") as handback:
                write(job.PLAN, spec)
                write(job.PARENT, parent)
                write(job.FIRST, prior)
                write(job.REPORT, job.initial(spec))
                write(job.QUEUE, {"extension": job.stamp(spec)})
                write(main.FREEZE, {"configs": [{"row": digest(b"base")}]})
                write(root / "short-extension-v1.json", self.v1)
                with self.assertRaises(MemoryError):
                    job.run_pending(protocol, parent, inputs)
                handback.assert_not_called()
                self.assertTrue(job.QUEUE.exists())
                self.assertEqual(job.read(job.REPORT)["status"], "interrupted")
                job.run_pending(protocol, parent, inputs)
                handback.assert_called_once_with(sys.executable,
                    [sys.executable, "-u", "benchmark/unified.py", "--run"])
                self.assertEqual(measured, [(i, j) for i in range(3) for j in range(11)])
                self.assertFalse(job.QUEUE.exists())
                self.assertTrue((root / "short-extension-v2.done.json").exists())
                self.assertEqual(job.read(job.REPORT)["status"], "complete")
                self.assertEqual(job.read(job.PARENT), parent)
                self.assertEqual(job.read(job.FIRST), prior)
                self.assertEqual(main.judge_panel.call_args.args[1]["arms"][0]["name"], "H7.3")


if __name__ == "__main__":
    unittest.main()
