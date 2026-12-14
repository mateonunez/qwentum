"""Offline v2 contract fixtures. No worker, guest, verifier or private task data."""

import json
import tempfile
import unittest
from pathlib import Path

import bench_contract as contract

HERE = Path(__file__).parent


class BenchContract(unittest.TestCase):
    def test_default_and_seal(self):
        plan = contract.load(HERE / "bench-tonight-v2.json")
        draft = contract.default_plan()
        frozen = contract.seal(draft)
        draft["lanes"][0]["caps"][0] = 32768
        self.assertEqual(frozen, plan)
        self.assertEqual(contract.seal(dict(reversed(list(contract.default_plan().items())))), plan)
        self.assertEqual(plan["digest"], "80bb574c27f086682ebe9d366bd6f76875f141d9e8092199aaa8a74912a75558")
        self.assertEqual([row["cap"] for row in contract.jobs(plan)], [65536, 65536, 131072])
        with self.assertRaisesRegex(ValueError, "digest mismatch"):
            contract.seal(dict(plan, revision=2))
        with self.assertRaisesRegex(ValueError, "digest mismatch"):
            contract.jobs(draft)

    def test_duplicate_keys_in_file(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "plan.json"
            path.write_text('{"capture":false,' + json.dumps(contract.seal(contract.default_plan()))[1:])
            with self.assertRaisesRegex(ValueError, "Duplicate JSON field"):
                contract.load(path)

    def test_browser_parity(self):
        draft = dict(
            contract.default_plan(), mode="comparison", variants=["Original", "H16.3", "H37"], revision=2
        )
        draft["lanes"][1]["caps"] = [32768, 262144]
        plan = contract.seal(draft)
        self.assertEqual(plan["digest"], "164d5755bde50002783da5010949f6594a85988f2bd4b000e67f36e701c777ac")
        rows = contract.jobs(plan)
        self.assertEqual(
            [row["variant"] for row in rows],
            [
                "Original",
                "H16.3",
                "H37",
                "H16.3",
                "H37",
                "Original",
                "H37",
                "Original",
                "H16.3",
                "H37",
                "Original",
                "H16.3",
            ],
        )
        self.assertEqual(
            rows[9],
            {
                "index": 9,
                "suite": "deepswe",
                "id": "fastapi-implicit-head-options",
                "cap": 262144,
                "variant": "H37",
            },
        )

    def test_full_selection(self):
        suites = json.loads((HERE / "transfer-pilot-v1.json").read_text())["suites"]
        lanes = [
            {
                "suite": suite,
                "ids": [task for task in bank["ids"] if not contract.held_task(suite, task)],
                "caps": [32768, 65536, 131072, 262144],
            }
            for suite, bank in suites.items()
        ]
        plan = dict(
            contract.default_plan(), mode="comparison", lanes=lanes, variants=["Original", "H16.3", "H37"]
        )
        rows = contract.jobs(contract.seal(plan))
        self.assertEqual(len(rows), 13 * 4 * 3)
        self.assertEqual(len({(r["suite"], r["id"], r["cap"], r["variant"]) for r in rows}), len(rows))
        self.assertEqual(contract.held_task("terminal", "takens-embedding-lean"), "capacity")

    def test_invalid_contracts(self):
        plan = contract.default_plan()
        first = plan["lanes"][0]
        bad_lanes = [
            {"suite": "__proto__"},
            {"ids": ["retrying"]},
            {"ids": []},
            {"ids": ["takens-embedding-lean"]},
            {"ids": first["ids"] * 2},
            {"caps": []},
            {"caps": [8192]},
            {"caps": [65536, 65536]},
            {"ids": ["extra"]},
            {"variants": ["H37"]},
        ]
        for patch in [
            {"autoStart": True},
            {"registry": "x"},
            {"version": 1},
            {"id": "../bad"},
            {"id": "ends\n"},
            {"revision": 0},
            {"revision": True},
            {"revision": 1.5},
            {"capture": 1},
            {"context": 16384},
            {"turnCap": 1},
            {"variants": []},
            {"variants": ["H37"]},
            {"mode": "comparison"},
            {"mode": "comparison", "variants": ["Original", "H37", "H37"]},
            {"mode": "comparison", "variants": ["Original", "P38"]},
            {"lanes": []},
            {"lanes": [first, first]},
            *({"lanes": [dict(first, **fields)]} for fields in bad_lanes),
        ]:
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                contract.seal(dict(plan, **patch))


if __name__ == "__main__":
    unittest.main()
