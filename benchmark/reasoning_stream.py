"""Lossy local display of selected output token IDs. Never wait for a reader."""

import json
import socket
import time
from pathlib import Path

SOCKET = Path(__file__).resolve().parents[1] / ".bench-cache" / "stream" / "out"


class Preview:
    """One connection per question. Reconnect with the full prefix if the viewer returns."""

    def __init__(self, lane, arm, question, limit):
        self.meta = [lane, arm, question, limit, time.time_ns() // 1_000_000]
        self.sock = None
        self.offset = 0
        self.retry = 1
        self.overhead_ns = 0

    def close(self):
        if self.sock is not None:
            try:
                self.sock.close()
            except OSError:
                pass
            self.sock = None
        self.offset = 0

    def update(self, seq, done=False):
        n = len(seq)
        if n < self.retry:
            return
        start = time.perf_counter_ns()
        try:
            if self.sock is None:
                self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
                self.sock.setblocking(False)
                self.sock.connect(str(SOCKET))
            # Cumulative work through the previous frame, including missed sends.
            msg = [self.meta, self.offset, seq[self.offset:], done, self.overhead_ns]
            packet = (json.dumps(msg, separators=(",", ":")) + "\n").encode()
            if self.sock.send(packet) != len(packet):
                self.close()
                self.retry = n + 12
            else:
                self.offset = n
        except (OSError, ValueError, TypeError):
            self.close()
            self.retry = n + 24
        finally:
            if done:
                self.close()
            self.overhead_ns += time.perf_counter_ns() - start
