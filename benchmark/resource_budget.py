"""Local request pacing and system-wide telemetry for the common panels only."""

import json
from pathlib import Path
from time import perf_counter, sleep

from run import execute as run_engine
from system_sample import system_sample

LIMITS = json.loads(Path(__file__).with_name("unified-budget.json").read_text())


class ResourceBudget:
    """Sleep after each completed request. Never change sampling, weights or global settings."""

    def __init__(self, duty=LIMITS["duty"], clock=perf_counter, wait=sleep, probe=system_sample):
        if not 0 < duty <= 1:
            raise ValueError("Duty must be in (0, 1]")
        self.duty = duty
        self.expert_cache = LIMITS["expertCache"]
        self.checkpoints = LIMITS["promptCheckpoints"]
        self.clock = clock
        self.wait = wait
        self.probe = probe
        self.busy = self.paused = self.telemetry = 0.0
        self.tokens = 0
        self.next_sample = 0.0
        self.last = {}
        self.observer = None

    def before(self):
        if self.clock() < self.next_sample:
            return
        start = self.clock()
        self.last = self.probe()
        self.next_sample = start + LIMITS["sampleSeconds"]
        if self.observer:
            self.observer(self.snapshot())
        self.telemetry += self.clock() - start
        if self.last.get("pressure") == "critical":
            raise MemoryError(
                "Critical memory pressure. Release the engine and resume from saved answers."
            )

    def settle(self, start, tokens=0):
        self.tokens += tokens
        end = self.clock()
        elapsed = max(0.0, end - start)
        self.busy += elapsed
        delay = elapsed * (1.0 / self.duty - 1)
        if delay > 0:
            self.wait(delay)
            self.paused += self.clock() - end

    def active_clock(self):
        return self.clock() - self.paused - self.telemetry

    def snapshot(self):
        elapsed = self.busy + self.paused
        return {
            **self.last,
            "workSeconds": round(self.busy, 3),
            "tokens": self.tokens,
            "tokensPerSecond": round(self.tokens / elapsed, 2) if elapsed else None,
            "pauseSeconds": round(self.paused, 3),
            "monitorSeconds": round(self.telemetry, 3),
            "targetDuty": self.duty,
            "observedDuty": round(self.busy / elapsed, 4) if elapsed else None,
        }


budget = ResourceBudget()


def execute(*args, **kwargs):
    if kwargs.get("context") != LIMITS["context"] or LIMITS["workers"] != 1:
        raise ValueError("Unexpected common-lane settings")
    budget.before()
    return run_engine(*args, **kwargs, pacer=budget)
