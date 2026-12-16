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


class DayZero(unittest.TestCase):
    def test_matched_rotation_and_specializations(self):
        import ud_metal37 as metal
        short, long = group.day_zero()
        self.assertEqual(long["requiresShort"], dict(revision=2, digest=short["digest"]))
        self.assertEqual(short["variants"], long["variants"])
        self.assertEqual(short["closeRows"], long["closeRows"])
        for plan, cap, count in [(short, 1024, 165), (long, 4096, 300)]:
            self.assertEqual(plan["execution"], dict(group.SHORT["execution"], gpuLayers=37))
            self.assertFalse(plan["autoStart"] or plan["autoTransfer"] or plan["qualified"])
            jobs = group.native.c.jobs(plan)
            self.assertEqual(len(jobs), len({(j["variant"], j["id"]) for j in jobs}))
            self.assertEqual((len(jobs), {j["cap"] for j in jobs}), (count, {cap}))
            self.assertEqual(jobs[15]["variant"], "P119")
            for arm in plan["variants"]:
                command = metal.command(plan, arm, "model")
                if arm == "P119":
                    self.assertEqual(command, [metal.BUILD / plan["stage"], metal.future.ORIGINAL, "model"])
                else:
                    mode = "restore" if arm.startswith("H39") else "mask" if arm.endswith("-M") else "keep"
                    self.assertEqual(command, [metal.BUILD / "standard", "model", metal.future.ORIGINAL, mode])
        for code in metal.sources().values():
            self.assertEqual(code.count(b"mp.n_gpu_layers = 37;"), 1)
            self.assertNotIn(b"mp.n_gpu_layers = 31;", code)
        self.assertIn(b"cap == 1024", metal.sources()["short"])
        self.assertIn(b"cap == 4096", metal.sources()["long"])
        gate = group.reviewed("short", 3, ["P119"], [], "a" * 64, version=12)
        self.assertEqual(gate["variants"], ["Original", "P119", "H16.3"])
        with self.assertRaises(Exception):
            group.reviewed("long", 3, ["P119"], [], "a" * 64, version=12)

    def test_private_preparation_has_no_launch_and_never_replaces_a_packet(self):
        import ud_metal37 as metal
        with TemporaryDirectory() as temp, patch.object(group, "GROUPS", Path(temp).resolve()/"groups"), \
                patch.object(metal, "prepare"), patch.object(metal, "Round") as worker:
            self.assertEqual(group.install_day_zero(), group.day_zero())
            before = {p.name: p.stat().st_ino for p in group.GROUPS.iterdir()}
            self.assertEqual(group.install_day_zero(), group.day_zero())
            self.assertEqual(before, {p.name: p.stat().st_ino for p in group.GROUPS.iterdir()})
            path = group.GROUPS / "short-2.json"
            path.write_text("{}")
            with self.assertRaises(Exception):
                group.install_day_zero()
            self.assertEqual(path.read_text(), "{}")
            worker.assert_not_called()

    def test_long_requires_its_exact_completed_short(self):
        import ud_metal37 as metal
        short, long = group.day_zero()
        bank = {q: dict(cap=4096, ids=[1]) for q in long["lanes"][0]["ids"]}
        with TemporaryDirectory() as temp, patch.object(metal, "release", return_value="protocol"), \
                patch.object(group.native.c, "ROOT", Path(temp).resolve()), \
                patch.object(group.native.c, "inputs", return_value=(None, bank)), \
                patch.object(group.native, "weights", return_value={k:b"row" for k in long["closeRows"]}), \
                patch.object(metal, "sha", return_value="fake"):
            plan = dict(long, closeRows={k:"fake" for k in long["closeRows"]})
            self.assertIsNone(metal.prepare(plan, short)[1])
            for bad in [dict(short, version=11), dict(short, digest="f"*64), dict(short, stage="long")]:
                with self.assertRaises(Exception):
                    metal.prepare(plan, bad)
            folder = group.native.c.ROOT / short["digest"]
            folder.mkdir()
            (folder/"live.json").write_text('{"state":"complete"}')
            with self.assertRaises(Exception):
                metal.prepare(plan, short)

    def test_in_panel_parity_uses_observed_peers(self):
        import ud_metal37 as metal
        close = group.native.CLOSE
        streams = {"P119":[5,close,7], "Original":[5,6,9], "H16.3":[5,close,7],
                   "H39":[1,close,3], "H37":[1,close,4], "H37-M":[1,close,5]}
        observation = [1,6,close,1]
        metal.parity(streams, observation)
        for arm, bad in [("P119",[5,close,8]), ("H37-M",[1,close,close]), ("H37",[1,2,close])]:
            with self.assertRaises(Exception):
                metal.parity({**streams,arm:bad}, observation)
