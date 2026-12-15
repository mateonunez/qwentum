"""Budget pilot contract and guard fixtures. No model, VM or operator state required."""

import tempfile
import unittest
from contextlib import ExitStack
from copy import deepcopy
from pathlib import Path
from unittest.mock import Mock, patch

import ud_budget as b


class BudgetTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = Path(tmp.name).resolve()
        self.folder = self.directory / b.PIN
        self.job = b.budget_job(b.PLAN)

    def test_only_one_terminal_job_is_admitted(self):
        self.assertEqual(self.job, dict(index=0, variant="Original", cap=131072,
                                        id="coq-block-bound", suite="terminal"))
        self.assertEqual(b.PLAN["source"], b.c.tools_plan(["Original"])["digest"])
        self.assertEqual((b.PLAN["context"], b.PLAN["turnCap"]), (6144, 8192))
        for key, value in (("source", "0" * 64), ("context", 12288), ("turnCap", 16384),
                           ("variants", ["Original", "H37"]), ("lanes", b.c.PLAN["lanes"])):
            with self.assertRaises(ValueError):
                b.budget_job(dict(b.PLAN, **{key: value}))
        plan = deepcopy(b.PLAN)
        plan["lanes"][0]["caps"] = [262144]
        with self.assertRaises(ValueError):
            b.budget_job(plan)

    def test_read_only_and_deadline_bound(self):
        with patch.object(b, "FOLDER", self.folder), patch.object(b.time, "time", return_value=100), \
                patch.object(b.c, "release_id", return_value="release"), \
                patch.object(b, "reference", return_value={"source": "fixture"}), \
                patch.object(b.subprocess, "Popen") as start, patch.object(b.c, "queue") as queue:
            for deadline in (None, 100, 120):
                with self.assertRaises(ValueError):
                    b.inspect(deadline)
            receipt = b.inspect(200)
            self.assertNotEqual(b.inspect(201)["digest"], receipt["digest"])
            self.assertFalse(self.folder.exists())
            self.folder.mkdir()
            b.runner.save(self.folder / "live.json", {"state": "running"})
            with self.assertRaisesRegex(ValueError, "Review"):
                b.inspect(200)
            (self.folder / "0").mkdir()
            (self.folder / "0" / "result.json").touch()
            with self.assertRaisesRegex(ValueError, "graded"):
                b.inspect(200)
            start.assert_not_called()
            queue.assert_not_called()

    def test_wrong_approval_rejected_before_creating_a_run(self):
        lock = self.directory / "fixture-lock"
        lock.touch()
        with patch.object(b.runner, "LOCK", lock), patch.object(b, "inspect", return_value={"digest": "abc"}), \
                patch.object(b, "BudgetTrial") as launch:
            with self.assertRaisesRegex(ValueError, "approval"):
                b.run("other", 555)
            launch.assert_not_called()

    def test_deadline_pause_does_not_grade_or_queue_the_interrupted_trial(self):
        trial = object.__new__(b.BudgetTrial)
        trial.receipt = {"job": self.job, "digest": "test", "watchdog": 30500}
        trial.session, trial.folder, trial.deadline, trial.publish = "session", self.directory, 1, Mock()
        lock = Mock()
        proc = Mock()
        proc.poll.return_value = None
        with patch.object(b.runner, "images_for", return_value=["work", "grade"]), \
                patch.object(b.subprocess, "Popen", return_value=proc), patch.object(b.runner, "stop") as stop, \
                patch.object(b.c, "cleanup") as cleanup, patch.object(b.c, "queue") as queue:
            self.assertEqual(trial.execute_child(lock, self.job), "paused")
            stop.assert_called_once_with(proc)
            cleanup.assert_called_once()
            queue.assert_not_called()
            self.assertFalse((trial.folder / "0" / "result.json").exists())
            saved, = trial.folder.glob("interrupted-*.json")
            self.assertEqual(b.read(saved)["reason"], "paused")

    def test_mismatched_tasks_block_before_worker_creation(self):
        trial = object.__new__(b.BudgetTrial)
        trial.receipt = {"job": self.job}
        with patch.object(b.subprocess, "Popen") as launch:
            with self.assertRaisesRegex(ValueError, "Unexpected trial"):
                trial.execute_child(Mock(), dict(self.job, variant="H37"))
            launch.assert_not_called()

    def test_isolated_worker_round_trip_binds_one_grade_and_never_chains(self):
        # Exercise the parent and child protocol with a temporary lock and no external processes.
        lock = self.directory / "fixture-lock"
        lock.touch()

        def fake_child(cmd, **kwargs):
            if "--worker" in cmd:
                fd, = kwargs["pass_fds"]
                b.worker(fd, cmd[-1])
            proc = Mock(returncode=0)
            proc.poll.return_value = 0
            return proc

        def fake_probe(path, fd, tag):
            b.runner.save(path / "memory.json", {"tag": tag})

        def fake_task(path, job, tag, protocol, plan, images, tok, publish, capture, fd):
            self.assertEqual(job, self.job)
            self.assertEqual(plan, b.PLAN)
            turns = [{"emitted": 8192, "reasoning": 8192, "action": "limit"} for _ in range(8)]
            turns.append({"emitted": 4464, "reasoning": 4462, "action": "submit"})
            capture(turns)
            (path / "submission.bin").write_bytes(b"fixture")
            return dict(tag=tag, job=job, protocol=protocol, images=images,
                        end="submitted", generated=70000, reasoning=69998, turns=len(turns),
                        active=60, wall=80, reward=1, turnsHash=b.stamp(turns), artifact=b.sha(b"fixture"))

        mocks = (
            patch.object(b, "FOLDER", self.folder),
            patch.object(b.c, "ROOT", self.directory),
            patch.object(b.c, "materials", return_value={}),
            patch.object(b.c, "release_id", return_value="fixture"),
            patch.object(b.c, "inputs", return_value=(None, None)),
            patch.object(b, "reference", return_value={"source": "fixture"}),
            patch.object(b.runner, "LOCK", lock),
            patch.object(b.runner, "safety", return_value=(None, 100)),
            patch.object(b.runner, "awaiting_build", return_value=False),
            patch.object(b.runner, "verify_materials"),
            patch.object(b.runner, "images_for", return_value=["work", "grade"]),
            patch.object(b.runner, "environment", return_value={"isolation": "fixture"}),
            patch.object(b.live.sandbox, "smoke", return_value="fixture"),
            patch.object(b.live.signal, "signal"),
            patch.object(b.os, "getppid", return_value=b.os.getpid()),
            patch.object(b.subprocess, "Popen", side_effect=fake_child),
            patch.object(b.runner, "stop"),
            patch.object(b.c, "cleanup"),
            patch.object(b.c, "queue"),
            patch.object(b.c, "context_check", side_effect=fake_probe),
            patch.object(b.c, "tools_trial", side_effect=fake_task),
        )
        with ExitStack() as stack:
            *_, queue, probe, task = (stack.enter_context(mock) for mock in mocks)
            deadline = int(b.time.time()) + 600
            receipt = b.inspect(deadline)
            b.run(receipt["digest"], deadline)
            report = b.read(self.folder / "live.json")
            self.assertEqual((report["state"], report["current"]), ("complete", None))
            row, = report["rows"]
            self.assertEqual((row["cap"], row["generated"], row["reward"]), (131072, 70000, 1))
            with self.assertRaisesRegex(ValueError, "graded"):
                b.inspect(deadline)
            probe.assert_called_once()
            task.assert_called_once()
            queue.assert_not_called()
