"""Synthetic fixtures only. No private inputs, guests, models, verifiers or worker processes."""

import fcntl
import json
import tempfile
import unittest
from contextlib import nullcontext
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

import bench_agent as agent
import bench_contract as contract
import bench_runner as runner


class Tokenizer:
    def __init__(self):
        self.prompts = []

    def encode(self, text):
        self.prompts.append(text)
        return SimpleNamespace(ids=[1] * (len(text) // 10) + [agent.OPEN])

    def decode(self, tokens):
        return "".join(map(chr, tokens))


def output(command):
    return [ord("x"), agent.CLOSE, *map(ord, command), agent.EOS[0]]


class AgentTests(unittest.TestCase):
    def simulate(self, answers, capture=True, turn=128, cap=32768):
        self.tok, self.calls, self.events, self.traces = Tokenizer(), [], [], []
        self.tool = Mock(return_value="OK")
        queue = iter(answers)

        def generate(ids, left, progress):
            self.calls.append(left)
            tokens = next(queue)
            progress(tokens[:1], 0.1)
            return tokens, 0.2, 0.1

        def publish(phase, **data):
            self.events.append((phase, data))

        return agent.solve(
            (self.tok, generate),
            "Make a fixture",
            cap,
            self.tool,
            publish,
            self.traces.append,
            {"context": 6144, "turnCap": turn, "capture": capture},
        )

    def test_explicit_action_and_private_trace(self):
        result = self.simulate([output("<run>test only</run>"), output("<submit/>")])
        self.assertEqual(self.calls, [128, 128])
        self.tool.assert_called_once_with("test only")
        self.assertIn("Tool output:\nOK", self.tok.prompts[-1])
        self.assertEqual((result["end"], result["reasoning"]), ("submitted", 2))
        self.assertEqual([e["text"] for e in self.traces[-1]], ["x", "x"])
        self.assertNotIn("test only", json.dumps(self.traces))
        for (_, live), trace in zip(self.events, self.traces, strict=True):
            self.assertEqual(live["generated"], sum(t["emitted"] for t in trace))
            self.assertEqual(live["reasoning"], sum(t["reasoning"] for t in trace))

    def test_turn_cutoff_never_executes_partial_actions(self):
        partial = output("<run>ignored</run>")[:-1]
        result = self.simulate([partial, output("<submit/>")], False, turn=len(partial))
        self.assertEqual(result["end"], "submitted")
        self.assertFalse(any("text" in t for trace in self.traces for t in trace))
        self.assertIn("No command executed", self.tok.prompts[-1])
        self.tool.assert_not_called()

    def test_malformed_limit_and_guards_are_distinct(self):
        self.assertEqual(self.simulate([output("?")] * 3)["end"], "invalid")
        result = self.simulate([[1] * 26, [2] * 9], cap=35, turn=26)
        self.assertEqual(self.calls, [26, 9])
        self.assertEqual(result["end"], "limit")
        with patch.object(agent, "TURN_LIMIT", 1):
            self.assertEqual(self.simulate([[1] * 32], turn=32)["end"], "turns")
        with patch.object(agent, "PREFILL_RATIO", 1):
            self.assertEqual(self.simulate([[1] * 32], turn=32, cap=120)["end"], "prefill")
        with self.assertRaisesRegex(ValueError, "exceeded"):
            self.simulate([[1] * 33], turn=32)

    def test_latest_observation_survives_oversized_history(self):
        tok = Tokenizer()
        ids, omitted, clipped = agent.prompt(
            tok, "TASK", ["first", "a" * 9999 + "END"], 500, {"context": 200, "turnCap": 500}
        )
        self.assertLessEqual(len(ids), 200)
        self.assertEqual((omitted, clipped), (1, True))
        self.assertIn("TASK", tok.prompts[-1])
        self.assertIn("END", tok.prompts[-1])
        with self.assertRaisesRegex(ValueError, "Task exceeds context"):
            agent.prompt(tok, "b" * 9000, [], 500, {"context": 200, "turnCap": 500})


class RunnerTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.temp = Path(tmp.name)
        self.lock = self.temp / "synthetic.lock"
        self.lock.touch()
        self.plan = contract.seal(contract.default_plan())
        self.job = contract.jobs(self.plan)[0]
        self.folder = self.temp / self.plan["digest"]
        self.folder.mkdir()
        self.images = ["a", "b"]
        self.protocol = "a" * 64
        self.enterContext(
            patch.multiple(
                runner,
                BASE=self.temp,
                LOCK=self.lock,
                resolve=Mock(return_value=self.images),
                identity=Mock(return_value=self.protocol),
                engine=Mock(side_effect=AssertionError),
                guest=Mock(side_effect=AssertionError),
                assess=Mock(side_effect=AssertionError),
                verify_materials=Mock(side_effect=AssertionError),
            )
        )

    def test_preflight_has_no_side_effects_and_reports_image_failures(self):
        before = list(self.temp.rglob("*"))
        self.assertTrue(runner.inspect_plan(self.plan)["ready"])
        runner.resolve.side_effect = RuntimeError
        self.assertFalse(runner.inspect_plan(self.plan)["ready"])
        self.assertEqual(list(self.temp.rglob("*")), before)

    def test_binds_revision_and_rejects_protocol_changes(self):
        runner.bind(self.folder / "plan.json", self.plan)
        runner.bind(self.folder / "protocol.json", {"digest": self.protocol})
        other = contract.seal(dict(contract.default_plan(), capture=not self.plan["capture"]))
        self.assertEqual(runner.inspect_plan(other)["holds"], [{"reason": "revision"}])
        runner.identity.return_value = "b" * 64
        self.assertEqual(runner.inspect_plan(self.plan)["holds"], [{"reason": "runtime"}])

    def test_approval_and_exclusive_lock_before_writing(self):
        with self.assertRaisesRegex(ValueError, "approval"):
            runner.release(self.plan, "wrong")
        with self.lock.open() as lock:
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            with self.assertRaises(BlockingIOError):
                runner.release(self.plan, self.plan["digest"])
        self.assertEqual(list(self.folder.iterdir()), [])

    def test_stale_stop_does_not_cancel_next_session(self):
        run = runner.Run(self.plan, self.protocol, self.folder)
        runner.save(self.folder / "stop.json", {"digest": self.plan["digest"], "session": run.session})
        run.supervise(None)
        self.assertEqual(runner.read(self.folder / "live.json")["state"], "paused")
        with patch.object(runner, "safety", return_value=(None, 99)):
            self.assertIsNone(runner.Run(self.plan, self.protocol, self.folder).guard(False))

    def test_checkpoint_recovery_reuses_only_verified_identical_artifact(self):
        runner.guest.side_effect = lambda *args: nullcontext(object())
        runner.engine.side_effect = lambda *args: nullcontext(object())
        runner.assess.side_effect = [RuntimeError("Interrupted synthetic grade"), {"reward": 1}]

        def fake_solve(session, task, cap, tool, publish, capture, plan):
            capture([{"emitted": 7, "reasoning": 4, "action": "submit", "text": "test"}])
            return {
                "end": "submitted",
                "generated": 7,
                "reasoning": 4,
                "active": 1e-10,
                "inputs": 20,
                "toolSeconds": 0,
                "turns": 1,
            }

        def simulate(tag):
            runner.worker(self.folder, self.plan, self.protocol, self.job, tag, self.images)

        with patch.multiple(
            runner,
            solve=fake_solve,
            setup=Mock(return_value=("cwd", "fixture")),
            collect=Mock(return_value=b"synthetic"),
        ):
            with self.assertRaisesRegex(RuntimeError, "synthetic"):
                simulate("first")
            slot = self.folder / "0"
            self.assertFalse((slot / "result.json").exists())
            (slot / "submission.bin").write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "Submission drift"):
                simulate("second")
            (slot / "submission.bin").write_bytes(b"synthetic")
            simulate("third")
            with self.assertRaisesRegex(ValueError, "already graded"):
                simulate("fourth")
            self.assertEqual(runner.engine.call_count, 1)
            self.assertEqual(runner.assess.call_count, 2)
            run = runner.Run(self.plan, self.protocol, self.folder)
            run.publish("paused")
            report = runner.read(self.folder / "live.json")
            self.assertNotIn("text", json.dumps(report))
            self.assertEqual(report["rows"][0]["tag"], "third")
            self.assertEqual(runner.read(slot / "reasoning.json")["tag"], "third")
            data = runner.read(slot / "result.json")
            data["reward"] = 0
            runner.save(slot / "result.json", data)
            with self.assertRaisesRegex(ValueError, "Result drift"):
                runner.Run(self.plan, self.protocol, self.folder)


if __name__ == "__main__":
    unittest.main()
