"""Only deterministic in-memory fixtures. No engine, answers from the dataset or queue."""

import json
import struct
import unittest

import numpy as np

from . import convergence_contract as c
from . import native_receipts as r
from .native_review import schedule_sensitivity, unique_checks

END = r.EOS[0]


def draw(token, probability=1.0):
    return r.DRAW.pack(token, 1, token, *[0] * 19, probability, *[0.0] * 19)


def frame(body):
    return r.HEADER.pack(len(body), 1.5) + body


def calibration(other=b"c", ending=r.CLOSE):
    prefix = draw(12) * 80 + draw(12)
    control = prefix + b"c" * 32 + draw(r.CLOSE)
    branch = bytes(16) + draw(32) + draw(END)
    return frame(control + prefix + other * 32 + branch * 5 + draw(ending))


class ReceiptTests(unittest.TestCase):
    def test_exact_fork_attribution_stops_at_the_first_ambiguous_suffix(self):
        prefix = list(range(8)) + [0]
        self.assertIsNone(unique_checks(prefix, None))
        self.assertEqual(unique_checks(prefix, 9), {"checks": 1, "tieBeforeDifference": False, "batchOffset": 0})
        self.assertEqual(unique_checks(prefix + [1, 2, 3, 4], 13)["batchOffset"], 4)
        self.assertTrue(unique_checks([0, 7, 0, 3, 4, 5, 6, 8, 0], 9)["tieBeforeDifference"])
        self.assertFalse(unique_checks([1, 0, 3, 0, 4, 5, 6, 3, 0], 9)["tieBeforeDifference"])

    def test_schedule_sensitivity_keeps_the_frozen_target_and_missing_prefix(self):
        points = [
            {
                "point": (q, t),
                "reset": {"status": "correct"},
                "branches": {
                    a: {"status": "wrong" if q == 0 and t == 80 and a == r.ARMS[1] else "correct"}
                    for a in r.ARMS[1:]
                },
            }
            for q in range(6)
            for t in c.PLAN["r2"]["fixed"]
            if (q, t) != (2, 512)
        ]
        targets = {n: [80, None, 128, 128, 256, 384] for n in ("H16", "H31", "H37")}
        report = schedule_sensitivity(points, targets)
        self.assertEqual(report["sixCorrect"]["reset"], 5)
        self.assertEqual(report["sixCorrect"][r.ARMS[1]], 4)
        self.assertEqual(report["schedules"]["H16"]["agreement"], [0, 0, 0, 0, 1, 4])
        self.assertEqual(report["schedules"]["H16"]["outcomes"][r.ARMS[1]]["wrong"], 1)
        targets["H16"][2] = 512
        with self.assertRaises(ValueError):
            schedule_sensitivity(points, targets)

    def test_bad_output(self):
        for packet in [frame(b"") + b"extra", frame(draw(33, 0.6)), frame(draw(33))[:-1]]:
            with self.assertRaises(ValueError):
                r.Reader(packet).draw()

    def test_calibration_rejects_divergence(self):
        def read(blob):
            return r.calibration(
                blob,
                0,
                [12] * 81 + [r.CLOSE],
                {80: {"ids": [32, END], "status": "wrong"}},
                lambda ids: "wrong",
            )

        for blob in (calibration(b"d"), calibration(ending=END)):
            with self.assertRaises(ValueError):
                read(blob)
        record = read(calibration())
        self.assertEqual(record[0]["branches"]["after-draw-t"]["draw"], 81)
        self.assertEqual(record[0]["branches"]["74115"]["draw"], 0)
        self.assertEqual(c.restoration(record, {(0, 80)}), "matched")
        with self.assertRaises(ValueError):
            r.calibration_report(record, {(0, 80)})

    def test_shadow_only_uses_the_committed_prefix(self):
        x = np.zeros((32, 2048), dtype="<f4")
        x[:, 0] = 2
        x[16:, 12] = 2

        def read(letter):
            prefix = struct.pack("<32i", *[4] * 32)
            stream = prefix + struct.pack("<i", r.CLOSE) + bytes(32) + x.tobytes()
            branch = bytes(16) + draw(letter) + struct.pack("<i", END)
            reply = struct.pack("<2i", 32, END)
            return r.pilot(
                frame(stream + branch + reply),
                0,
                74112,
                "map",
                0,
                [c.output_plane(np.eye(4, 2048), flag) for flag in (False, True)],
                lambda ids: "correct" if ids[-2] == 32 else "wrong",
                lambda ids: ids[-2] - 32,
                lambda _: None,
            )

        good, bad = read(32), read(33)
        self.assertEqual(good["first"], 32)
        self.assertEqual(bad["reads"], good["reads"])
        self.assertNotEqual(bad["branches"][32]["status"], good["branches"][32]["status"])
        rows = [dict(bad, group=q, seed=s) for q in range(6) for s in c.PLAN["pilot"]["seeds"]]
        result = r.pilot_report(rows)
        self.assertEqual(json.loads(json.dumps(result, allow_nan=False)), result)
        self.assertEqual(result["perStep"]["32"]["missing"], 0)
        self.assertEqual(result["perStep"]["256"]["missing"], 18)
        self.assertEqual(result["reached"], 18)
        self.assertEqual(result["missing"], 54)
        self.assertEqual(result["policies"]["freeze"]["triggered"]["rescuedByContinuing"], 18)
        self.assertFalse(result["eligible"])
        self.assertIsNone(result["nativeSavings"])

    def test_exact_stream_checks_include_stop_and_rejected_proposals(self):
        packet = frame(struct.pack("<9i", 3, 6, 9, END, 1, 0, 0, 0, 0))
        tokens, info = r.exact(packet)
        self.assertEqual(tokens, [6, 9, END])
        self.assertEqual(info["histogram"], [1, 0, 0, 0, 0])
        for bad in (
            [3, 6, END, 9, 1, 0, 0, 0, 0],
            [3, 6, 9, END, 0, 0, 0, 0, 1],
            [3, 6, 9, 5, 0, 0, 0, 0, 0],
        ):
            with self.assertRaises(ValueError):
                r.exact(frame(struct.pack("<9i", *bad)))
