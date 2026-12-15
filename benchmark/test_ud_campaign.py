"""Portable checks of the supplementary cohort. No model or task runtime required."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import ud_campaign as c


def grades():
    return {
        (j["variant"], j["id"]): {
            "gpqaStatus": "correct",
            "reasoning": n,
            "generated": n + 5,
            "active": n,
            "loop": None,
            "repeatTokens": 0,
        }
        for j in c.jobs(c.PLAN)
        for n in [100 if j["variant"] == "Original" else 75]
    }


class CampaignTests(unittest.TestCase):
    def test_exact_rotation_and_disjoint_evidence(self):
        c.validate()
        jobs = c.jobs(c.PLAN)
        self.assertEqual(len(jobs), 248)
        self.assertEqual(jobs[:124], c.first.jobs(c.first.PLAN))
        self.assertEqual([j["index"] for j in jobs], list(range(248)))
        self.assertEqual(len(grades()), 248)
        self.assertEqual([jobs[i]["variant"] for i in [124, 128, 132, 136]], ["H16.3", "H37", "H16.2", "H29"])
        self.assertTrue(all(j["cap"] == 1024 for j in jobs[124:168]))
        self.assertTrue(all(j["cap"] == 4096 for j in jobs[168:]))
        self.assertEqual(jobs[168]["id"], "E32")
        self.assertEqual(jobs[168]["variant"], "H37")

    def test_whole_panels_and_both_resource_gates(self):
        items = grades()
        self.assertEqual(c.decide(items)[0], c.PLAN["variants"])
        items["H37", "E27"]["gpqaStatus"] = "wrong"
        items["H16.2", "E32"]["gpqaStatus"] = "invalid"
        items["H29", "E32"]["active"] = 10000
        items["H1", "E28"]["reasoning"] = 10000
        self.assertEqual(c.decide(items)[0], ["Original", "H2", "H3", "H16.3"])
        items["H16.3", "E52"]["loop"] = {"length": 128}
        with self.assertRaises(ValueError):
            c.decide(items)
        del items["H16.3", "E52"]
        with self.assertRaises(ValueError):
            c.decide(items)

    def test_tools_are_a_separate_pilot(self):
        plan = c.tools_plan(["Original", "H16.3"])
        self.assertEqual([j["cap"] for j in c.jobs(plan)], [65536] * 4 + [131072] * 2)
        self.assertEqual(plan["source"], c.PIN)
        self.assertEqual(plan["policy"], c.transfer.PIN)
        self.assertEqual(c.tools_template()["lanes"], plan["lanes"])
        with self.assertRaises(ValueError):
            c.tools_plan(["Original", "H10"])
        self.assertEqual(
            c.tools_plan(["Original"])["digest"],
            "fb89da682e98c06a44f82d1f524a382195ab11ebd35ffa3b779574b8fa9a471e",
        )

    def test_paused_or_replaced_session_cannot_continue(self):
        for state, session in [("paused", "first"), ("review", "first"), ("complete", "other")]:
            data = {"state": state, "session": session, "digest": c.first.PIN, "updated": 0}
            with (
                patch.object(c, "read", return_value=data),
                patch.object(c, "queue"),
                self.assertRaises(ValueError),
            ):
                c.await_parent("first")

    def test_missing_or_changed_parent_cannot_close(self):
        rows = c.first.jobs(c.first.PLAN)
        live = {"state": "complete", "digest": c.first.PIN, "rows": rows, "current": None, "holds": []}
        c.assert_closed(live, c.first.PLAN, rows)
        with self.assertRaises(ValueError):
            c.assert_closed(live, c.first.PLAN, rows[:-1])
        with self.assertRaises(ValueError):
            c.assert_closed(dict(live, current=rows[-1]), c.first.PLAN, rows)

    def test_project_one_copy_of_each_grade_and_keep_trace_references(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            parent = root / "parent"
            parent.mkdir()
            receipts, rows = {}, []
            c.runner.save(parent / "protocol.json", {"digest": "parent-protocol"})
            for job in c.jobs(c.PLAN)[:124]:
                index = job["index"]
                row = dict(job, tag=str(index), repeatTokens=0)
                rows.append(row)
                turns = [{"sequenceHash": c.stamp([index])}]
                folder = parent / str(index)
                folder.mkdir()
                c.runner.save(folder / "reasoning.json", dict(
                    protocol="parent-protocol", index=index, digest=c.first.PIN, tag=str(index), turns=turns
                ))
                if job["variant"] == "Original":
                    source = root / c.first.PARENT["digest"] / str(index + 300)
                    source.mkdir(parents=True)
                    c.runner.save(source / "reasoning.json", {"turns": turns})
                    row = dict(row, index=index + 300)
                receipts[job["variant"], job["id"]] = dict(row, loop=None)
            c.runner.save(parent / "live.json", dict(
                protocol="parent-protocol", digest=c.first.PIN, state="complete", current=None, holds=[], rows=rows
            ))
            with (
                patch.object(c.runner, "BASE", root),
                patch.object(c.first, "DIRECTORY", parent),
                patch.object(c.transfer, "verified_rows", return_value=receipts),
                patch.object(c, "ROOT", root),
                patch.object(c, "materials", return_value={}),
                patch.object(c, "release_id", return_value="simulation"),
                patch.object(c, "inputs", return_value=(None, {})),
            ):
                records = c.prior()
                study = c.Campaign(c.PLAN, "simulation", {})
                study.project(records)
                self.assertEqual(study.rows, rows)
                self.assertFalse(any(study.folder.glob("*/result.json")))
                self.assertEqual([j["index"] for j in study.jobs if not study.done(j)], list(range(124, 248)))
                self.assertEqual(c.read(study.folder / "0/reasoning.json")["reference"]["source"], c.first.PIN)
                rows[0]["tag"] = "changed"
                c.runner.save(parent / "live.json", dict(
                    protocol="parent-protocol", digest=c.first.PIN, state="complete", current=None, holds=[], rows=rows
                ))
                with self.assertRaises(ValueError):
                    c.prior()
