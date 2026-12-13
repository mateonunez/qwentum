"""Small macOS sample shared by the runner and the loopback dashboard."""

import json
import re
import subprocess
import sys
from pathlib import Path
from time import time

if __name__ == "__main__" and sys.flags.isolated:
    # Vite invokes this file with python -I, which excludes its own directory.
    sys.path.append(str(Path(__file__).resolve().parent))

try:
    from macos_metrics import read_metrics
except (ImportError, OSError, AttributeError, ValueError):
    # Keep the command probes available on hosts without the Darwin frameworks.
    read_metrics = dict

PRESSURE = {1: "normal", 2: "warning", 4: "critical"}


def read(*command):
    try:
        return subprocess.check_output(command, stderr=subprocess.DEVNULL, text=True, timeout=1)
    except (OSError, subprocess.SubprocessError):
        return ""


def memory_mib(stats):
    size = re.search(r"page size of (\d+) bytes", stats)
    pages = dict(re.findall(r"^([^:\n]+):\s+(\d+)\.", stats, re.MULTILINE))
    fields = ("Anonymous pages", "Pages wired down", "Pages occupied by compressor")
    if size and all(key in pages for key in fields):
        return round(sum(int(pages[key]) for key in fields) * int(size[1]) / 2**20)
    return None


def system_sample():
    sample = read_metrics()
    pressure = PRESSURE.get(sample.get("pressureLevel"))
    if pressure is None:
        level = read("/usr/sbin/sysctl", "-n", "kern.memorystatus_vm_pressure_level").strip()
        pressure = PRESSURE.get(int(level), "unknown") if level.isdecimal() else "unknown"
    gpu = sample.get("devicePct")
    if gpu is None:
        info = read("/usr/sbin/ioreg", "-r", "-c", "IOAccelerator", "-d", "1", "-l")
        util = re.search(r'"Device Utilization %"\s*=\s*(\d+)', info)
        gpu = int(util[1]) if util else None
    swap = sample.get("swapMiB")
    if swap is None:
        usage = read("/usr/sbin/sysctl", "-n", "vm.swapusage")
        used = re.search(r"used\s*=\s*([0-9.]+)([MG])", usage)
        swap = round(float(used[1]) * (1024 if used[2] == "G" else 1)) if used else None
    battery = sample.get("battery")
    if battery is None:
        charge = re.search(r"(\d+)%;\s*([^;\n]+)", read("/usr/bin/pmset", "-g", "batt"))
        battery = (int(charge[1]), charge[2] == "charging") if charge else (None, None)
    ram = sample.get("ramMiB")
    return {
        "devicePct": gpu,
        "pressure": pressure,
        "swapMiB": swap,
        "ramMiB": ram if ram is not None else memory_mib(read("/usr/bin/vm_stat")),
        "batteryPct": battery[0],
        "charging": battery[1],
        "sampledAt": round(time() * 1000),
    }


if __name__ == "__main__":
    print(json.dumps(system_sample()))
