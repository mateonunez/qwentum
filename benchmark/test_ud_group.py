"""Shared web/worker fixtures. No weights, inference, or operator state required."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import ud_group as group


class EditableGroups(unittest.TestCase):
    def test_browser_parity(self):
        for stage, digest, width in [
                ("short", "678dae7c3a848624c115ca3237578a2483dca80745f47a616b9c26db6ea70383", 11),
                ("long", "a2e84f778438b71847e2d62bd30ec1ca2193d5a1fd28879d7938bdbbbe673c3c", 20)]:
            plan = group.reviewed(stage, 2, ["P119", "H16.1", "H39"],
                                  [] if stage == "short" else ["P119"], "a" * 64)
            self.assertEqual(plan["digest"], digest)
            self.assertEqual(plan["variants"], ["Original", "P119", "H16.1", "H37", "H39", "H37-M"])
            jobs = group.native.c.jobs(plan)
            self.assertEqual(len(jobs), width * 6)
            self.assertEqual(jobs[6]["variant"], "P119")
            self.assertEqual(len(set((j["variant"], j["id"]) for j in jobs)), width * 6)
            self.assertFalse(plan["autoStart"] or plan["autoTransfer"])

    def test_input_rejection(self):
        for stage, rev, picked, qualified in [
                ("official", 2, ["H1"], []), ("short", 1, ["H1"], []), ("long", 2, ["P106"], []),
                ("short", 2, ["H39"], ["H39"]), ("long", 2, ["H29"], ["H1"]), ("short", 2, [], []),
                ("long", 2, ["H1", "H1"], []), ("short", 2, ["H37-M"], [])]:
            with self.assertRaises(Exception):
                group.reviewed(stage, rev, picked, qualified, "b" * 64)

    def test_only_exact_private_packets(self):
        with TemporaryDirectory() as temp, patch.object(group, "GROUPS", Path(temp).resolve()):
            path = group.GROUPS / "short-2.json"
            data = group.reviewed("short", 2, ["H39.1"], [], "a" * 64)
            path.write_text(json.dumps(data))
            path.chmod(0o600)
            self.assertEqual(group.read_group("short", 2), data)
            for change in ({"turnCap": 1}, {"autoStart": True}, {"variants": ["Original"]}, {"closeRows": {}}):
                path.write_text(json.dumps(dict(data, **change)))
                with self.assertRaises(Exception):
                    group.read_group("short", 2)
            path.write_text(json.dumps(data))
            path.chmod(0o644)
            with self.assertRaises(Exception):
                group.read_group("short", 2)

    def test_approval_is_bound_to_adapter_and_protocol(self):
        plan = group.reviewed("short", 2, ["H1"], [], "a" * 64)
        self.assertNotEqual(group.approval(plan, "a"), group.approval(plan, "b"))
        with patch.object(group.native, "Round") as worker:
            with self.assertRaises(Exception):
                group.prepare("short", 1)
            worker.assert_not_called()
