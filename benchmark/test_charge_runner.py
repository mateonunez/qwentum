"""No inference, system calls or writes to the live report."""

import hashlib
import json
import signal
import subprocess
import unittest
from unittest.mock import Mock, call, patch

import charge_runner as runner


class ChargeTest(unittest.TestCase):
    def test_start_request_must_be_fresh_and_match_saved_results(self):
        digest = hashlib.sha256(b"saved").hexdigest()
        for at, checksum, accepted in ((99, digest, True), (40, digest, False), (99, "old", False)):
            with (
                patch.object(runner, "START_ONCE") as request,
                patch.object(runner, "REPORT") as report,
                patch.object(runner.time, "time", return_value=100),
            ):
                report.read_bytes.return_value = b"saved"
                request.read_bytes.return_value = json.dumps({"at": at, "checkpoint": checksum}).encode()
                self.assertEqual(runner.consume_start_request(), accepted)
                request.unlink.assert_called_once()

    def test_requires_real_battery_and_known_source(self):
        for source, ac in (("Battery", False), ("AC", True)):
            output = f"Now drawing from '{source} Power'\n -InternalBattery-0 (id=123)\t50%; charging;"
            self.assertEqual(runner.parse_power(output), (ac, 50))
        self.assertEqual(runner.parse_power(""), (None, None))
        self.assertEqual(runner.parse_power("Now drawing from 'AC Power'\n99%;"), (None, None))

    def monitor(self, samples, children, *, start_once=False):
        with (
            patch.object(runner, "power", side_effect=samples),
            patch.object(runner, "start", side_effect=children) as start,
            patch.object(runner, "publish") as publish,
            patch.object(runner.time, "sleep"),
        ):
            return runner.supervise(start_once=start_once), start.call_count, publish.call_args_list

    def test_manual_start_keeps_stop_and_subsequent_charge_threshold(self):
        first, second = Mock(), Mock()
        first.wait.side_effect = [subprocess.TimeoutExpired("test", 15), -signal.SIGINT]
        second.wait.return_value = 0
        samples = [(True, 67), (True, 10), (True, 67), (True, 70)]
        code, starts, events = self.monitor(samples, [first, second], start_once=True)
        first.send_signal.assert_called_once_with(signal.SIGINT)
        self.assertEqual((code, starts), (0, 2))
        self.assertEqual(events, [call("running", True, 67), call("waiting", True, 10),
                                  call("waiting", True, 67), call("running", True, 70)])

    def test_manual_start_expires_on_unsafe_first_reading(self):
        for sample in ((False, 67), (None, None), (True, 10)):
            child = Mock()
            child.wait.return_value = 0
            _, starts, events = self.monitor([sample, (True, 67), (True, 70)], [child], start_once=True)
            self.assertEqual(starts, 1)
            self.assertEqual(events, [call("waiting", *sample), call("waiting", True, 67),
                                      call("running", True, 70)])

    def test_starts_once_at_threshold_and_never_retries_failures(self):
        child = Mock()
        child.wait.return_value = 1
        readings = [(True, 50), (True, 69), (False, 74), (None, None), (True, 70)]
        code, starts, events = self.monitor(readings, [child])
        self.assertEqual((code, starts), (1, 1))
        self.assertEqual(
            events, [call("waiting", *r) for r in readings[:-1]] + [call("running", True, 70)]
        )
        child.send_signal.assert_not_called()

    def test_unplug_then_resume_only_after_new_ac_threshold(self):
        first, second = Mock(), Mock()
        first.wait.side_effect = [subprocess.TimeoutExpired("test", 15), -signal.SIGINT]
        second.wait.return_value = 0
        readings = [(True, 72), (False, 72), (True, 69), (True, 71)]
        code, starts, events = self.monitor(readings, [first, second])
        first.send_signal.assert_called_once_with(signal.SIGINT)
        self.assertEqual((code, starts), (0, 2))
        self.assertEqual(events[-2:], [call("waiting", True, 69), call("running", True, 71)])

    def test_weak_charger_stops_at_ten_and_rearms_at_seventy(self):
        first, second = Mock(), Mock()
        timeout = subprocess.TimeoutExpired("test", 15)
        first.wait.side_effect = [timeout, timeout, -signal.SIGINT]
        second.wait.return_value = 0
        readings = [(True, 70), (True, 11), (True, 10), (True, 69), (True, 70)]
        code, starts, events = self.monitor(readings, [first, second])
        first.send_signal.assert_called_once_with(signal.SIGINT)
        self.assertEqual((code, starts), (0, 2))
        self.assertEqual(
            events[-3:], [call("waiting", True, 10), call("waiting", True, 69), call("running", True, 70)]
        )


if __name__ == "__main__":
    unittest.main()
