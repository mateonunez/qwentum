"""Synthetic identities only. No private cache, network, Arrow, or model required."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import fresh_pool as pool


def fixture(stem):
    return {"question": stem, "choices": ["1", "2", "3", "4"], "error_type": "ok"}


def sources(n=25):
    return {
        name: [fixture(pool.sha(f"synthetic-{name}-{i}".encode())) for i in range(n)]
        for name in pool.SOURCES
    }


class ReplicationPool(unittest.TestCase):
    def test_strata_and_selection_ignore_order_options_and_labels(self):
        data = sources()
        registered = pool.select(data, ["old-one", "old-two"])
        for rows in data.values():
            rows.reverse()
            for row in rows:
                row["choices"].reverse()
                row["answer"] = object()  # Must never be read or serialized.
        self.assertEqual(registered, pool.select(data, ["old-two", "old-one"]))
        groups = {r["group"] for r in registered["exposed"]}
        for phase in ("validation", "repeat"):
            part = registered[phase]
            self.assertEqual(len(part), 20)
            for name in pool.SOURCES:
                self.assertEqual(sum(registered["strata"][r["id"]] == name for r in part), 10)
            for r in part:
                self.assertEqual(set(r), {"group", "id"})
                self.assertNotIn(r["group"], groups)
                groups.add(r["group"])
        self.assertNotIn(b"old-one", pool.canonical(registered))
        ledger = {k: registered[k] for k in ("exposed", "validation", "repeat")}
        self.assertEqual(registered["selection"], pool.sha(pool.canonical(ledger)))

    def test_conflicts_discard_both_rows_even_across_subjects_and_annotations(self):
        data = sources()
        left, right = data.values()
        left[0]["question"] = "PrIoR   ＳＴＥＭ"
        right[0]["question"] = "alias"
        left[1]["question"] = "ALIAS"
        left[1]["error_type"] = "unclear"
        right[1]["question"] = left[2]["question"] + "!"
        result = pool.select(data, ["prior stem"])
        self.assertEqual(list(result["eligible"].values()), [22, 23])
        with self.assertRaisesRegex(ValueError, "Insufficient"):
            pool.select(sources(19), ["archive"])
        with self.assertRaisesRegex(ValueError, "archive"):
            pool.select(data, ["old", " OLD "])

    def test_only_clean_text_and_four_distinct_options(self):
        item = fixture("x < 7")
        self.assertTrue(pool.eligible(item))
        for override in [
            {"question": "See figure below"}, {"question": None}, {"question": "  "},
            {"choices": ["1", "2", "3"]}, {"choices": ["1", "2", "3", " １ "]},
            {"choices": ["1", "2", "3", None]}, {"choices": ["a", "b", "c", "…"]},
            {"choices": ["a", "b", "c", "N/A"]}, {"error_type": "wrong_groundtruth"},
        ]:
            self.assertFalse(pool.eligible({**item, **override}))

    def test_private_reservation_never_replaces_an_existing_pool(self):
        with TemporaryDirectory() as d:
            path = Path(d) / "reserved"
            original = {"selection": "first"}
            pool.store(original, path)
            pool.store(original, path)
            with self.assertRaisesRegex(ValueError, "differs"):
                pool.store({"selection": "different"}, path)
            target = path / "pool.json"
            self.assertEqual(json.loads(target.read_bytes()), original)
            self.assertEqual(path.stat().st_mode & 0o077, 0)
            self.assertEqual(target.stat().st_mode & 0o077, 0)
            target.unlink()
            target.symlink_to(path / "other.json")
            with self.assertRaisesRegex(ValueError, "unsafe"):
                pool.store(original, path)
            self.assertFalse((path / "other.json").exists())
