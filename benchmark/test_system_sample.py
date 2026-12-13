"""Offline tests for the five-second dashboard probe."""

import sys
import unittest
from unittest.mock import patch

import system_sample as probe


class SystemSample(unittest.TestCase):
    def setUp(self):
        self.sample = {
            "devicePct": 0,
            "pressureLevel": 2,
            "swapMiB": 0,
            "ramMiB": 16000,
            "battery": (37, False),
        }

    def test_native_values_including_zero_do_not_launch_commands(self):
        native = patch.object(probe, "read_metrics", return_value=self.sample)
        no_commands = patch.object(probe, "read", side_effect=AssertionError("unexpected command"))
        with native, no_commands, patch.object(probe, "time", return_value=123.5):
            self.assertEqual(
                probe.system_sample(),
                dict(
                    devicePct=0,
                    pressure="warning",
                    ramMiB=16000,
                    swapMiB=0,
                    batteryPct=37,
                    charging=False,
                    sampledAt=123500,
                ),
            )

    @unittest.skipUnless(sys.platform == "darwin", "Darwin kernel counters")
    def test_ram_uses_kernel_pages_even_with_a_translated_interpreter(self):
        import macos_metrics as mac

        def stats(host, flavor, data, words):
            self.assertEqual(flavor, 4)
            vm = mac.c.cast(data, mac.c.POINTER(mac.VMStats)).contents
            vm.internal_page_count = 64
            vm.wire_count = 128
            vm.compressor_page_count = 64
            vm.total_uncompressed_pages_in_compressor = 512
            return 0

        with patch.object(mac, "statistics", stats), patch.object(mac, "kernel_page_size", 16384):
            self.assertEqual(mac._ram_mib(), 4)

    def test_missing_gpu_preserves_critical_pressure(self):
        self.sample.update(devicePct=None, pressureLevel=4)
        with patch.object(probe, "read_metrics", return_value=self.sample), patch.object(
            probe, "read", return_value=""
        ) as read:
            data = probe.system_sample()
        self.assertEqual(data["pressure"], "critical")
        self.assertIsNone(data["devicePct"])
        self.assertEqual(read.call_count, 1)
        self.assertEqual(read.call_args.args[0], "/usr/sbin/ioreg")

    def test_pressure_probe_retries_unavailable_or_unknown_levels(self):
        for value in (None, 0, 7):
            self.sample["pressureLevel"] = value
            with patch.object(probe, "read_metrics", return_value=self.sample), patch.object(
                probe, "read", return_value="4\n"
            ) as read:
                self.assertEqual(probe.system_sample()["pressure"], "critical")
            read.assert_called_once_with("/usr/sbin/sysctl", "-n", "kern.memorystatus_vm_pressure_level")

    def test_command_fallback_preserves_units(self):
        readings = [
            "1",
            '"Device Utilization %"=94',
            "used = 1.50G",
            "37%; charging; (no estimate)",
            "page size of 16384 bytes\nAnonymous pages: 64.\nPages wired down: 128.\n"
            "Pages occupied by compressor: 64.",
        ]
        with patch.object(probe, "read_metrics", return_value={}), patch.object(
            probe, "read", side_effect=readings
        ):
            data = probe.system_sample()
        self.assertEqual(data["pressure"], "normal")
        self.assertEqual(data["devicePct"], 94)
        self.assertEqual(data["swapMiB"], 1536)
        self.assertEqual(data["ramMiB"], 4)
        self.assertEqual(data["batteryPct"], 37)
        self.assertTrue(data["charging"])


if __name__ == "__main__":
    unittest.main()
