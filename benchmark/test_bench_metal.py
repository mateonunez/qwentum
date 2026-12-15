"""Model-free migration checks using synthetic streams and tiny private fixtures."""

import io
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import bench_contract as contract
import bench_metal as metal
from prepare_metal import PILOT, RESERVE, space_required
from transfer import sha


class MetalPilot(unittest.TestCase):
    def setUp(self):
        self.plan = contract.load(PILOT)
        self.spec = contract.registry(self.plan)

    def test_isolated_original(self):
        self.assertEqual(self.plan["digest"], "b47fba25aa7a2b2cbef75d929c40c24e3549bceb66ada8747b2cee18fcc4d9a1")
        self.assertEqual(contract.jobs(self.plan), contract.jobs(contract.seal(contract.default_plan()))[:1])
        self.assertNotEqual(self.spec["arms"]["Original"], contract.registry(contract.default_plan())["arms"]["Original"])
        draft = {k: v for k, v in self.plan.items() if k != "digest"}
        for change in (
            dict(variants=["Original", "H37"], mode="comparison"),
            dict(registry=contract.default_plan()["registry"]),
            dict(context=12288), dict(turnCap=16384), dict(version=3),
        ):
            with self.subTest(change=change), self.assertRaises(ValueError):
                contract.seal({**draft, **change})

    def test_token_stream_and_turn_budget(self):
        proc = SimpleNamespace(stdin=io.StringIO(), stdout=io.StringIO("T 9\n" * 128 + "T 248046\nDONE\n"))
        events = []
        ids, seconds, first = metal.exchange(proc, [101, 102], 256, 74112, lambda ids, s: events.append(len(ids)))
        self.assertEqual(proc.stdin.getvalue(), "2 256 74112 101 102\n")
        self.assertEqual(events, [128])
        self.assertEqual(ids, [9] * 128 + [248046])
        self.assertLessEqual(first, seconds)
        for response in ("", "T 7\nDONE\n", "T 248044\nT 7\nDONE\n",
                         "T -1\nDONE\n", "T 248320\nDONE\n", "T 1\nT 2\nT 3\nDONE\n"):
            proc.stdout = io.StringIO(response)
            with self.subTest(response=response), self.assertRaises(ValueError):
                metal.exchange(proc, [1], 2, 1, None)

    def test_no_model_read_during_inspection_and_no_silent_rebinding(self):
        spec = dict(self.spec, tokenizer=sha(b"tok"), shards=[dict(file="test.gguf", bytes=8, sha256=sha(b"12345678"))])
        with tempfile.TemporaryDirectory() as tmp, patch.object(metal, "HOME", Path(tmp).resolve()):
            root = metal.HOME
            lib = root / ("llama-" + spec["release"])
            lib.mkdir()
            (lib / "test.dylib").write_bytes(b"test")
            (root / "decode").write_bytes(b"bridge")
            (root / "decode").chmod(0o700)
            (root / "tokenizer.json").write_bytes(b"tok")
            weights = root / "test.gguf"
            weights.write_bytes(b"12345678")
            with self.assertRaises(ValueError):
                metal.identity(spec)
            (root / "receipt.json").write_text(json.dumps(metal.assets(spec)))
            with patch.object(metal, "digest", wraps=metal.digest) as reads:
                metal.identity(spec)
                self.assertNotIn(weights, [c.args[0] for c in reads.call_args_list])
            weights.write_bytes(b"unexpected change")
            with self.assertRaises(ValueError):
                metal.identity(spec)
            weights.write_bytes(b"12345679")
            with self.assertRaisesRegex(ValueError, "checksum"):
                metal.verify_weights(spec)

    def test_long_verification_honors_pause_before_loading_any_model(self):
        import bench_runner as runner

        def verify(folder, plan, heartbeat):
            run.interrupt()
            with patch.object(metal, "monotonic", side_effect=[0, 6]):
                metal.digest(PILOT, heartbeat)

        with tempfile.TemporaryDirectory() as tmp, patch.object(runner, "verify_materials", side_effect=verify), \
                patch.object(runner, "awaiting_build", return_value=False), \
                patch.object(runner, "safety", return_value=(None, 100)), \
                patch.object(runner.Run, "attempt", side_effect=AssertionError):
            folder = Path(tmp)
            run = runner.Run(self.plan, "fake", folder)
            run.supervise(None)
            self.assertEqual(runner.read(folder / "live.json")["state"], "paused")
            self.assertEqual(metal.digest(PILOT, lambda: None), metal.digest(PILOT))

    def test_disk_reservation_counts_only_outstanding_bytes(self):
        with tempfile.TemporaryDirectory() as tmp, patch("prepare_metal.HOME", Path(tmp)):
            expected = RESERVE + sum(p["bytes"] for p in self.spec["shards"])
            self.assertEqual(space_required(self.spec), expected)
            (Path(tmp) / (self.spec["shards"][0]["file"] + ".part")).write_bytes(b"partial")
            self.assertEqual(space_required(self.spec), expected - 7)


class OriginalCheck(unittest.TestCase):
    def setUp(self):
        import bench_baseline
        self.baseline = bench_baseline
        self.plan = contract.load(PILOT.with_name("bench-baseline-plan.json"))

    def test_only_the_frozen_bank_is_allowed(self):
        self.assertEqual(self.plan["digest"], "b833a88d8490297c8498bbc3c6066c92c65e5badac99a2effc3743bcedda3927")
        spec = json.loads(PILOT.with_name("bench-baseline-v1.json").read_bytes())
        self.assertEqual(list(self.baseline.bank(spec)), [row["id"] for row in contract.jobs(self.plan)])
        draft = {k: v for k, v in self.plan.items() if k != "digest"}
        for change in (dict(turnCap=8192), dict(variants=["Original", "H37"]),
                       dict(lanes=self.plan["lanes"] + contract.default_plan()["lanes"][:1])):
            with self.assertRaises(ValueError):
                contract.seal({**draft, **change})

    def test_strict_outcomes_and_repeat_counts(self):
        check = self.baseline.classify
        tok = SimpleNamespace(decode=lambda ids, **kwargs: "".join(map(chr, ids)))
        stop, eos = metal.CLOSE, metal.EOS[0]
        self.assertEqual(check(tok, [stop, 65, eos], "A"), ("submitted", 1))
        self.assertEqual(check(tok, [stop, 66, eos], "A"), ("submitted", 0))
        self.assertEqual(check(tok, [stop, 65, 66, eos], "A"), ("invalid", 0))
        self.assertEqual(check(tok, [stop, stop, 65, eos], "A"), ("invalid", 0))
        self.assertEqual(check(tok, [stop, 65], "A"), ("limit", 0))
        self.assertEqual(self.baseline.longest_repeat([1, 2, 3] * 7), 0)
        self.assertEqual(self.baseline.longest_repeat([9] + [1, 2, 3] * 24 + [5]), 72)

    def test_synthetic_session_no_guest_or_verifier(self):
        import bench_runner as runner
        from contextlib import nullcontext

        jobs = contract.jobs(self.plan)
        self.assertEqual(len(jobs), 12)
        self.assertEqual(sum(j["cap"] for j in jobs), 12288)
        tok = SimpleNamespace(
            encode=lambda text: SimpleNamespace(ids=[1, 248068]), decode=lambda ids, **kwargs: "".join(map(chr, ids))
        )

        def generate(ids, cap, progress):
            self.assertEqual(ids, [1, 248068])
            self.assertEqual(cap, 1024)
            progress([72] * 128, 0.00001)
            return [72] * 128 + [metal.CLOSE, 65, metal.EOS[0]], 0.00002, 0.00001

        with tempfile.TemporaryDirectory() as tmp, patch.object(runner, "identity", return_value="fake"), \
                patch.object(metal, "engine", return_value=nullcontext((tok, generate))), \
                patch.object(runner, "resolve", side_effect=AssertionError), \
                patch.object(runner, "guest", side_effect=AssertionError):
            folder = Path(tmp)
            bindings = {folder / f"images-baseline-{j['id']}.json": [] for j in jobs}
            for p, value in bindings.items():
                runner.save(p, value)
            protocol = runner.protocol_hash("fake", bindings)
            runner.worker(folder, self.plan, protocol, jobs[0], "fixture", [])
            result = runner.read(folder / "0/result.json")
            row = runner.validate_result(result, jobs[0], protocol)
            self.assertEqual(row["repeatTokens"], 128)
            self.assertEqual(row["reasoning"], 128)
            self.assertEqual(row["generated"], 131)
            self.assertNotIn("text", row)
            self.assertNotIn("expected", row)
