"""Small macOS sample shared by the runner and the loopback dashboard."""

import json
import re
import subprocess
from time import time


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
    gpu = read("/usr/sbin/ioreg", "-r", "-c", "IOAccelerator", "-d", "1", "-l")
    pressure = read("/usr/sbin/sysctl", "-n", "kern.memorystatus_vm_pressure_level").strip()
    swap = read("/usr/sbin/sysctl", "-n", "vm.swapusage")
    battery = read("/usr/bin/pmset", "-g", "batt")
    util = re.search(r'"Device Utilization %"\s*=\s*(\d+)', gpu)
    used = re.search(r"used\s*=\s*([0-9.]+)([MG])", swap)
    charge = re.search(r"(\d+)%;\s*([^;\n]+)", battery)
    return {
        "devicePct": int(util[1]) if util else None,
        "pressure": {"1": "normal", "2": "warning", "4": "critical"}.get(pressure, "unknown"),
        "swapMiB": round(float(used[1]) * (1024 if used[2] == "G" else 1)) if used else None,
        "ramMiB": memory_mib(read("/usr/bin/vm_stat")),
        "batteryPct": int(charge[1]) if charge else None,
        "charging": charge[2] == "charging" if charge else None,
        "sampledAt": round(time() * 1000),
    }


if __name__ == "__main__":
    print(json.dumps(system_sample()))
