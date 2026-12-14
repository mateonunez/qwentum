"""Synthetic CLOSE rows only. Never read or modify the operator's cache."""

import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

import bench_row_material as material


class BenchRowMaterialTests(unittest.TestCase):
    def setUp(self):
        self.row = material._encode(np.full(2048, 127.0))
        self.sha = hashlib.sha256(self.row).hexdigest()

    def test_public_manifest_binds_matrix_and_row(self):
        benchmark = material.ROOT / "benchmark"
        spec = json.loads((benchmark / "gpqa-temporal-v2.json").read_bytes())
        registry = json.loads((benchmark / "bench-registry-v1.json").read_bytes())
        self.assertEqual(material._stamp(spec), material.PLAN_SHA)
        config = next(c for c in spec["configs"] if c["name"] == "H31.4")
        self.assertEqual(config["matrix"], registry["matrix"])
        self.assertEqual(registry["arms"]["H31.4"], material.ROW_SHA)
        self.assertEqual(config["row"], material.ROW_SHA)
        self.assertEqual(spec["audit"]["H31.4"]["hash"], material.ROW_SHA)
        self.assertEqual(len(self.row), 2176)

    def test_signed_prefix_certificate_rejects_mismatched_scale(self):
        h = np.ones((1, 2, 2048))
        gaps = np.array([[-1.0, 1.0]])
        audit = dict(targets=[1], constraints=2, hash=self.sha, norm=0, minMargins=[1.0] * 21)
        self.assertEqual(material._fit(h, gaps, self.row, audit), self.row)
        audit["minMargins"][-1] = 0.1
        with self.assertRaisesRegex(ValueError, "certificate"):
            material._fit(h, gaps, self.row, audit)

    def test_wrong_bytes_fail_before_creation_and_existing_bytes_are_never_replaced(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(material, "ROW_SHA", self.sha):
            cache = Path(tmp).resolve()
            target = cache / "bench-registry-v1" / "rows" / (self.sha + ".q8")
            with self.assertRaises(ValueError):
                material.stage(cache, bytes(material.SIZE))
            self.assertFalse(target.parent.exists())
            material.stage(cache, self.row)
            self.assertEqual(target.read_bytes(), self.row)
            self.assertEqual(target.stat().st_mode & 0o777, 0o600)
            before = target.stat().st_mtime_ns
            material.stage(cache, self.row)
            self.assertEqual(target.stat().st_mtime_ns, before)
            target.write_bytes(bytes(material.SIZE))
            with self.assertRaises(ValueError):
                material.stage(cache, self.row)
            self.assertEqual(target.read_bytes(), bytes(material.SIZE))

    def test_rejects_symlinked_directory_and_row(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(material, "ROW_SHA", self.sha):
            cache = Path(tmp).resolve()
            folder = cache / "bench-registry-v1"
            folder.symlink_to(cache)
            with self.assertRaisesRegex(ValueError, "Unsafe"):
                material.stage(cache, self.row)
            folder.unlink()
            (folder / "rows").mkdir(parents=True)
            source = cache / "source"
            source.write_bytes(self.row)
            (folder / "rows" / (self.sha + ".q8")).symlink_to(source)
            with self.assertRaisesRegex(ValueError, "Unsafe"):
                material.stage(cache, self.row)


if __name__ == "__main__":
    unittest.main()
