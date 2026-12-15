"""Portable guard and receipt tests. No VM, model, or live queue access."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import ud_live_tasks as live


class LivePilotTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.run_state = object.__new__(live.LiveTasks)
        self.run_state.deadline = 400
        self.run_state.folder = Path(tmp.name)
        self.run_state.stopping = False
        self.run_state.publish = Mock()
        self.run_state.plan = live.c.tools_plan(["Original"])
        self.run_state.session = "live"

    def test_guest_blocked_before_launch_on_critical_or_unreadable_pressure(self):
        for pressure in (4, None):
            # The real module loads CoreFoundation on import. Stub the sensor
            # before safety() imports it so the same guard runs on Linux.
            sensor = Mock(spec=["_read"])
            sensor._read.return_value = pressure
            with self.subTest(pressure=pressure), patch("ud_live_tasks.time.time", return_value=200), \
                    patch("bench_runner.power", return_value=(True, 100)), \
                    patch.dict("sys.modules", macos_metrics=sensor), \
                    patch("transfer_sandbox_live.subprocess.run") as launch:
                with self.assertRaises(live.c.runner.PreparationStopped):
                    live.sandbox.boot(self.run_state.folder, 0, self.run_state.heartbeat)
                sensor._read.assert_called_once()
                self.run_state.publish.assert_called_with("pressure")
                launch.assert_not_called()

    def test_guard_rechecks_after_compression(self):
        (self.run_state.folder / "guest").write_bytes(b"")
        guard = Mock(side_effect=[None, live.c.runner.PreparationStopped])
        with patch("transfer_sandbox_live.subprocess.run") as launch:
            with self.assertRaises(live.c.runner.PreparationStopped):
                live.sandbox.boot(self.run_state.folder, 0, guard)
            self.assertEqual(guard.call_count, 2)
            launch.assert_not_called()

    def test_deadline_precedes_power_and_build_wait(self):
        with patch("ud_live_tasks.time.time", return_value=400 - live.STOP_LEAD), \
                patch("bench_runner.safety") as safety:
            self.assertEqual(self.run_state.guard(True), "paused")
            with self.assertRaises(live.c.runner.PreparationStopped):
                self.run_state.heartbeat()
            self.run_state.publish.assert_called_once_with("paused")
            safety.assert_not_called()
            with self.assertRaisesRegex(ValueError, "window closed"):
                live.inspect(400)

    def test_normal_live_guard_and_scoped_stop(self):
        with patch("ud_live_tasks.time.time", return_value=100), \
                patch("bench_runner.safety", return_value=(None, 90)) as safety:
            self.assertIsNone(self.run_state.guard(True))
            safety.assert_called_once_with(True)
            live.c.runner.save(self.run_state.folder / "stop.json",
                               dict(session="live", digest=self.run_state.plan["digest"]))
            self.assertEqual(self.run_state.guard(True), "paused")

    def test_reject_drift_active_attempts_or_review_after_work(self):
        plan = self.run_state.plan
        hand = dict(session="old", source=live.c.first.PIN, next=live.c.PIN, state="review")
        prev = dict(digest=plan["digest"], protocol=live.protocol("worker", plan, {}),
                    state="review", current=None, rows=[], holds=[])
        with patch("ud_live_tasks.read", return_value={"session": "old"}):
            live.verify_previous(plan, "worker", {}, hand, prev)
            for change in (dict(state="running"), dict(protocol="bad"), dict(holds=[1]),
                           dict(rows=[1]), dict(current={"phase": "starting"})):
                with self.assertRaises(ValueError):
                    live.verify_previous(plan, "worker", {}, hand, {**prev, **change})
            with self.assertRaises(ValueError):
                live.verify_previous(plan, "worker", {}, dict(hand, session="changed"), prev)

    def test_locked_or_unapproved_supervisor_cannot_resume(self):
        lock = self.run_state.folder / "lock"
        lock.touch()
        with patch("ud_live_tasks.c.runner.LOCK", lock), patch("ud_live_tasks.inspect") as inspect, \
                patch("ud_live_tasks.c.queue") as queue:
            with lock.open() as fd:
                live.fcntl.flock(fd, live.fcntl.LOCK_EX)
                with self.assertRaises(BlockingIOError):
                    live.run("approval", 400)
                inspect.assert_not_called()
            inspect.return_value = (dict(digest="new"), None, None, None, None)
            with self.assertRaises(ValueError):
                live.run("old", 400)
            queue.assert_not_called()
