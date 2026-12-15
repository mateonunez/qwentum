"""P119 Short fixtures. No model, private traces, launch agent or live scheduler required."""

import contextlib
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import ud_divergence as d


class FirstDivergenceTests(unittest.TestCase):
    def test_only_the_short_panel_in_the_original_order(self):
        jobs = d.schedule()
        self.assertEqual(len(jobs), 11)
        original = [job for job in d.future.schedule(d.future.PLAN)
                    if job["suite"] == "gpqa-short" and job["variant"] == "Original"]
        self.assertEqual(jobs, [dict(j, index=i, variant="P119") for i, j in enumerate(original)])
        self.assertFalse(d.PLAN["autoTransfer"])
        with patch.dict(d.PLAN, seed=1), self.assertRaises(ValueError):
            d.schedule()

    def test_choose_an_earlier_close_only_at_first_split(self):
        tip = d.CLOSE
        eos = 248046
        for x, y, pos, take in [
                ([7, 9, 8], [7, tip, 8], 1, 1),
                ([7, 9, 8], [7, 5, tip], 1, 0),
                ([tip, 1], [tip, 3], 0, 0),
                ([tip], [7], 0, 0),
                ([eos], [tip], 0, 0),
                ([7, 5], [7, 5], 1, 0)]:
            obs = [pos, x[pos], y[pos], take]
            anchor = d.parity_anchor(x, y)
            tokens = y if take else x
            d.check_match(tokens, obs, anchor)
            with self.assertRaisesRegex(ValueError, "First decision"):
                d.check_match(tokens, [*obs[:3], 1 - take], anchor)
            with self.assertRaisesRegex(ValueError, "termination"):
                d.check_match(tokens[:-1], obs, anchor)
        with self.assertRaises(ValueError):
            d.parity_anchor([7, 9], [7])

    def test_no_handoff_from_another_session_or_partial_panel(self):
        parent = dict(session="one", digest=d.future.PIN, protocol="test", state="paused",
                      current=None, holds=[], rows=[{}] * 77)
        with patch.object(d.c, "inputs") as inputs:
            for change in (dict(session="two"), dict(rows=parent["rows"][:-1]), dict(holds=[{}]),
                           dict(current={}), dict(state="running"), dict(protocol="other")):
                with patch.object(d, "read", return_value={**parent, **change}), self.assertRaises(ValueError):
                    d.after_short("one", "test")
            inputs.assert_not_called()

    def test_short_only_stops_before_long_or_at_deadline(self):
        for duration, expected in [(1, 77), (4, 25)]:
            trial = object.__new__(d.ShortOnly)
            trial.jobs, trial.rows, trial.deadline = d.future.schedule(d.future.PLAN), [], 100
            trial.stopping = False
            trial.publish = MagicMock()
            clock = [0]

            def grade(self, job, lock):
                self.rows.append(job)
                clock[0] += duration

            with (patch.object(d.metal, "verify_weights", side_effect=lambda spec, heartbeat: heartbeat()),
                  patch.object(d.runner.Run, "guard", return_value=None),
                  patch.object(d.time, "time", side_effect=lambda: clock[0]),
                  patch.object(d.future.FutureRound, "trial", grade)):
                trial.execute(None)
            self.assertEqual(trial.rows, trial.jobs[:expected])
            self.assertTrue(all(j["suite"] == "gpqa-short" for j in trial.rows))
            self.assertEqual(trial.boundary, expected == 77)
            trial.publish.assert_called_with("paused")

    def test_new_manual_pause_vetoes_handoff_but_old_pause_does_not(self):
        with (tempfile.TemporaryDirectory() as tmp, patch.object(d.future, "FOLDER", Path(tmp)),
              patch.object(d.c, "inputs", return_value=(None, {"fixture": None})),
              patch.object(d.future, "schedule", return_value=[
                  dict(suite="gpqa-short", id="fixture", index=i) for i in range(77)]),
              patch.object(d.c.first, "validated_trace", return_value=({"repeatTokens": 0}, None, None, None))):
            folder = d.future.FOLDER
            d.runner.save(folder / "plan.json", d.future.PLAN)
            d.runner.save(folder / "protocol.json", {"digest": "test"})
            d.runner.save(folder / "live.json", dict(session="new", digest=d.future.PIN, protocol="test",
                          state="paused", current=None, holds=[], rows=[{"repeatTokens": 0}] * 77))
            d.runner.save(folder / "stop.json", dict(session="old", digest=d.future.PIN))
            self.assertEqual(d.after_short("new", "test")["session"], "new")
            d.runner.save(folder / "stop.json", dict(session="new", digest=d.future.PIN))
            with self.assertRaisesRegex(ValueError, "pause requested"):
                d.after_short("new", "test")

    def test_short_resumption_requires_the_approved_empty_session(self):
        with (tempfile.TemporaryDirectory() as tmp, patch.object(d.future, "FOLDER", Path(tmp)),
              patch.object(d, "FOLDER", Path(tmp) / "supplement"), patch.object(d, "ORDER", Path(tmp) / "queue.json"),
              patch.object(d.runner, "LOCK", Path(tmp) / "lock"), patch.object(d.future, "release", return_value="r"),
              patch.object(d, "ShortOnly") as ctor, patch.object(d, "execute") as execute):
            d.runner.LOCK.touch()
            live = dict(state="paused", session="old", current=None, holds=[], digest=d.future.PIN, rows=[], protocol="r")
            prepared = (dict(approval="r"), {}, {})
            fake = ctor.return_value
            fake.session, fake.rows, fake.plan, fake.jobs = "new", [], d.future.PLAN, d.future.schedule(d.future.PLAN)
            fake.boundary, fake.stopping = True, False
            for change in (dict(state="running"), dict(session="other"), dict(rows=[{}]), dict(current={})):
                d.runner.save(d.future.FOLDER / "live.json", {**live, **change})
                with self.assertRaises(ValueError):
                    d.start_short(prepared, "r", "old", 9999999999)
            execute.assert_not_called()
            d.runner.save(d.future.FOLDER / "live.json", live)
            self.assertEqual(d.start_short(prepared, "r", "old", 9999999999), "new")
            self.assertEqual(d.read(d.ORDER)["session"], "new")
            fake.stopping = True
            self.assertIsNone(d.start_short(prepared, "r", "old", 9999999999))

    def test_interrupted_short_requires_a_clear_guard_and_preserves_partial_files(self):
        job = d.future.schedule(d.future.PLAN)[0]
        tag = "qw-future-" + "c" * 16
        current = dict(**job, tag=tag, phase="starting")
        with tempfile.TemporaryDirectory() as tmp, patch.object(d.runner, "safety") as safety:
            path = Path(tmp).resolve()
            (path / "0").mkdir()
            (path / "0/engine.log").write_text("fixture")
            d.runner.save(path / "live.json", dict(state="pressure", session="s", digest=d.future.PIN,
                          protocol="p", rows=[], holds=[], current=current))
            d.runner.save(path / f"interrupted-{tag}.json", dict(reason="pressure", job=job, partial=current))
            safety.return_value = ("pressure", 100)
            with self.assertRaisesRegex(ValueError, "Resource hold"):
                d.resume_point(path, "s", "p")
            safety.return_value = (None, 100)
            self.assertEqual(d.resume_point(path, "s", "p"), [])
            self.assertEqual((path / ("attempt-" + tag) / "engine.log").read_text(), "fixture")
            (path / "0/result.json").touch()
            with self.assertRaisesRegex(ValueError, "Unexpected interruption"):
                d.resume_point(path, "s", "p")

    def test_no_worker_without_session_approval_and_deadline(self):
        with (patch.object(d, "prepare", return_value=({"approval": "r"}, {}, {})),
              patch.object(d, "release", return_value="r"), patch.object(d.os, "umask"),
              patch.object(d.fcntl, "flock") as lock, patch.object(d, "DivergenceRound") as run):
            with patch.object(sys, "argv", ["preflight"]), contextlib.redirect_stdout(io.StringIO()):
                d.main()
            for args in (["r"], ["r", "--deadline", "9999999999"],
                         ["r", "--after-session", "one", "--deadline", "1"],
                         ["wrong", "--after-session", "one", "--deadline", "9999999999"]):
                with patch.object(sys, "argv", ["trial", "--approve", *args]), self.assertRaises(ValueError):
                    d.main()
            lock.assert_not_called()
            run.assert_not_called()

    def test_synthetic_trial_checks_parity_before_grading_and_on_reload(self):
        tokens = [42, d.CLOSE, 32, 248046]
        base = [42, 43, 42, d.CLOSE, 33, 248046]
        protocol = "e" * 64
        tok = MagicMock()
        tok.decode.side_effect = lambda ids, **_: "A" if ids == [32] else ""
        bank = {"E27": dict(ids=[d.bench_baseline.OPEN], expected=0, cap=1024)}
        args = (dict(approval=protocol), {"E27": d.parity_anchor(base, tokens)}, {"H16.3": b"fixture"}, 9999999999)
        job = d.schedule()[0]
        for alternate in (43, 44):
            proc = MagicMock()
            proc.stdin = io.StringIO()
            proc.stdout = io.StringIO("READY\n" + "".join(f"T {i}\n" for i in tokens)
                                      + f"DONE\n1 {alternate} {d.CLOSE} 1\n")
            proc.wait.return_value = 0
            with (tempfile.TemporaryDirectory() as tmp, patch.object(d, "FOLDER", Path(tmp).resolve()),
                  patch.object(d.c, "inputs", return_value=(tok, bank)), patch.object(d, "release", return_value=protocol),
                  patch.object(d.c, "model", return_value=contextlib.nullcontext("fixture")),
                  patch.object(d.subprocess, "Popen", return_value=proc) as bridge, patch.object(d.runner, "stop"),
                  patch.object(d.DivergenceRound, "guard", return_value=None)):
                trial = d.DivergenceRound(*args)
                path = trial.folder / "0/result.json"
                if alternate != 43:
                    with self.assertRaisesRegex(ValueError, "First decision"):
                        trial.trial(job, MagicMock())
                    self.assertFalse(path.exists())
                    self.assertFalse(trial.rows)
                    continue
                self.assertIsNone(trial.trial(job, MagicMock()))
                self.assertEqual(trial.rows[0]["gpqaStatus"], "correct")
                self.assertNotIn("observation", trial.rows[0])
                self.assertEqual(d.DivergenceRound(*args).rows, trial.rows)
                bridge.assert_called_once()
                result = d.read(path)
                result["observation"][0] += 1
                result["seal"] = d.stamp({k: v for k, v in result.items() if k != "seal"})
                d.runner.save(path, result)
                with self.assertRaisesRegex(ValueError, "First decision"):
                    d.DivergenceRound(*args)


if __name__ == "__main__":
    unittest.main()
