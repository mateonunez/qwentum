"""Fixture-only tests of the isolated official profile and wire contract."""

import io
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import ud_official_context as official
import ud_calibration as calibration


class Context(unittest.TestCase):
    def test_exact_input_output_and_first_group(self):
        plan = official.PLAN
        agent, jobs = official.prepare(plan)
        self.assertEqual(agent["context"], 122880)
        self.assertEqual(agent["context"] + agent["turnCap"], plan["modelContext"])
        self.assertEqual([(j["suite"], j["variant"], j["cap"]) for j in jobs],
                         [(s, "Original", 131072) for s in ("terminal", "deepswe", "nl2repo")])
        for change in (dict(inputLimit=6144), dict(modelContext=16384), dict(reference="H1"),
                       dict(autoStart=True), dict(lanes=plan["lanes"][:-1])):
            with self.assertRaises(ValueError):
                official.prepare(dict(plan, **change))

    def test_bridge_is_a_new_build_without_changing_original(self):
        cpp = official.source()
        self.assertIn("cp.n_ctx = 131072;", cpp)
        self.assertIn("n <= 122880", cpp)
        self.assertIn("n + cap <= 131072", cpp)
        self.assertIn("mp.n_gpu_layers = 31;", cpp)
        self.assertIn("cp.n_ubatch = 128;", cpp)
        self.assertNotIn("--gpqa-31", cpp)
        self.assertIn("gpqa ? 6144 : 16384", official.tools_source())
        with patch.object(official, "tools_source", return_value="unknown"):
            with self.assertRaises(ValueError):
                official.source()

    def test_exact_boundaries_and_token_stream(self):
        eos = next(iter(official.metal.EOS))
        proc = SimpleNamespace(stdin=io.StringIO(), stdout=io.StringIO(f"T {eos}\nDONE\n"))
        inputs = [0] * 122880
        result, _, _ = official.exchange(proc, inputs, 8192, 1, None)
        self.assertEqual(result, [eos])
        self.assertTrue(proc.stdin.getvalue().startswith("122880 8192 1 "))
        for ids, cap in [([],1), (inputs+[0],8192), ([0],8193), ([0],0), ([-1],1), ([False],1)]:
            proc.stdin = io.StringIO()
            with self.assertRaises(ValueError):
                official.exchange(proc, ids, cap, 1, None)
            self.assertEqual(proc.stdin.getvalue(), "")
        for response in ("T 17\nDONE\n", f"T {eos}\nT 17\nDONE\n", "T -1\n", "T 248320\n"):
            proc.stdout = io.StringIO(response)
            with self.assertRaises(ValueError):
                official.exchange(proc,[0],2,1,None)

    def test_task_loop_can_reach_128k_with_full_input_without_running_any_tools(self):
        agent = official.campaign.bench_agent
        plan, jobs = official.prepare(official.PLAN)
        inputs = [1] * (plan["context"] - 1) + [agent.OPEN]
        tok = SimpleNamespace(encode=lambda _: SimpleNamespace(ids=inputs), decode=lambda _: "text")
        calls = []
        turns = []
        output = "".join(f"T {i}\n" for i in range(8192)) + "DONE\n"

        def generate(ids, cap, progress):
            calls.append((len(ids), cap))
            proc = SimpleNamespace(stdin=io.StringIO(), stdout=io.StringIO(output))
            return official.exchange(proc, ids, cap, 74112 + len(calls) - 1, progress)

        def capture(entries):
            turns[:] = entries

        result = agent.solve((tok, generate), "fixture", jobs[0]["cap"], self.fail,
                             lambda *args, **kwargs: None, capture, plan)
        self.assertEqual(calls, [(122880, 8192)] * 16)
        self.assertEqual(result["end"], "limit")
        self.assertEqual(result["inputs"], 16 * 122880)
        self.assertEqual(result["generated"], 131072)
        self.assertEqual(sum(turn["emitted"] for turn in turns), 131072)
        self.assertTrue(all(turn["action"] == "limit" for turn in turns))

    def test_inspection_is_offline(self):
        with patch("sys.argv", ["ud_official_context.py"]), patch.object(official, "build") as build, \
                patch("builtins.print") as show:
            official.main()
            build.assert_not_called()
            self.assertIn('"launched": false', show.call_args.args[0])

    def test_matched_calibration_keeps_the_window_and_holds_escalation(self):
        packet = calibration.preview()
        self.assertTrue(packet["previewOnly"])
        self.assertFalse(packet["launched"])
        plans = packet["profiles"]
        self.assertEqual(len({p["digest"] for p in plans}), 3)
        self.assertIn("verified-progress", plans[2]["requires"])
        self.assertIn("n <= 114688 && cap > 0 && cap <= 16384 && n + cap <= 131072", calibration.source())
        self.assertIn("cap <= 8192", official.source())
        for plan, turn, total in zip(plans, [8192, 16384, 16384], [131072, 131072, 262144], strict=True):
            self.assertFalse(plan["autoStart"])
            self.assertEqual((plan["gpuLayers"], plan["context"], plan["modelContext"]), (31, 114688, 131072))
            self.assertEqual(plan["turnCap"], turn)
            self.assertEqual(plan["bridgeSource"], official.sha(calibration.source().encode()))
            self.assertEqual([(j["suite"], j["variant"], j["cap"]) for j in official.campaign.jobs(plan)],
                             [(s, "Original", total) for s in ("terminal", "deepswe", "nl2repo")])
            self.assertEqual(plan["maxSeconds"], dict(terminal=30500, deepswe=13000, nl2repo=13000))

    def test_home_displays_the_same_original_only_profiles(self):
        plans = calibration.preview()["profiles"]
        view = official.read(official.HERE.parent / "src/home/officialCalibration.json")
        for item, plan in zip(view["profiles"], plans, strict=True):
            self.assertEqual((view["source"], view["inputLimit"], view["modelContext"], view["gpuLayers"]),
                             (plan["source"], plan["context"], plan["modelContext"], plan["gpuLayers"]))
            self.assertEqual(item, dict(id=plan["id"], digest=plan["digest"], turnCap=plan["turnCap"],
                                        outputCap=plan["lanes"][0]["caps"][0]))

    def test_calibration_exhausts_cumulative_output_in_bounded_turns(self):
        agent = official.campaign.bench_agent
        tok = SimpleNamespace(encode=lambda _: SimpleNamespace(ids=[agent.OPEN]), decode=lambda _: "text")
        for plan in calibration.preview()["profiles"]:
            calls = []

            def generate(ids, cap, progress):
                calls.append(cap)
                return [1] * cap, 1, 0

            total = plan["lanes"][0]["caps"][0]
            result = agent.solve((tok, generate), "fixture", total, self.fail, lambda *a, **k: None,
                                 lambda _: None, plan)
            self.assertEqual((result["end"], result["generated"]), ("limit", total))
            self.assertEqual(calls, [plan["turnCap"]] * (total // plan["turnCap"]))


if __name__ == "__main__":
    unittest.main()
