"""Portable Long boundary, parity and resume checks. All native I/O is synthetic."""

import contextlib
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import ud_divergence_long as d


class LongParity(unittest.TestCase):
    def test_only_twenty_long_jobs_and_frozen_policy(self):
        jobs = d.schedule()
        expected = [r for r in d.future.schedule(d.future.PLAN)
                    if r["suite"] == "gpqa-long" and r["variant"] == "Original"]
        self.assertEqual(len(jobs), 20)
        self.assertEqual(jobs, [dict(j, index=i, variant="P119") for i, j in enumerate(expected)])
        self.assertEqual(len(d.short.schedule()), 11)
        self.assertEqual(d.bridge_source().replace(b"4096", b"1024"), d.short.CPP.read_bytes())
        for change in (dict(autoStart=True), dict(autoTransfer=True), dict(turnCap=1024),
                       dict(requiresShort=None), dict(afterLong=None), dict(seed=1234)):
            with patch.dict(d.PLAN, change), self.assertRaises(ValueError):
                d.schedule()

    def test_no_start_from_preparation_deadline_or_parent_approval(self):
        evidence = dict(approval="long")
        with (patch.object(d, "prepare", return_value=(evidence, {}, {})),
              patch.object(d, "release", return_value="long"),
              patch.object(d, "LongRound") as run, patch.object(d, "after_long") as boundary,
              patch.object(d.os, "umask"), patch.object(d.fcntl, "flock") as lock):
            with patch.object(sys, "argv", ["dry"]), contextlib.redirect_stdout(io.StringIO()):
                d.main()
            for args in (["long"], ["long", "--after-session", "ok", "--deadline", "1"],
                         ["short", "--after-session", "ok", "--deadline", "9999999999"],
                         ["long", "--deadline", "9999999999"]):
                with patch.object(sys, "argv", ["run", "--approve", *args]), self.assertRaises(ValueError):
                    d.main()
            run.assert_not_called()
            lock.assert_not_called()
            boundary.assert_not_called()

    def test_require_both_closed_panels_and_exact_short_grades_after_session_rotation(self):
        jobs = d.future.schedule(d.future.PLAN)
        routed = d.short.schedule()
        evidence = dict(parent="previous", short=d.stamp(routed))
        old, new = "a"*32, "b"*32
        with (tempfile.TemporaryDirectory() as tmp, patch.object(d.future, "FOLDER", Path(tmp) / "parent"),
              patch.object(d.short, "FOLDER", Path(tmp) / "pilot"),
              patch.object(d.short, "release", return_value="routed"),
              patch.object(d.c, "inputs", return_value=(None, None)),
              patch.object(d, "verify_row", side_effect=lambda folder, plan, job, *_: job)):
            for folder, plan, protocol, rows, session in (
                (d.future.FOLDER, d.future.PLAN, "previous", jobs, new),
                (d.short.FOLDER, d.short.PLAN, "routed", routed, old)):
                folder.mkdir()
                d.runner.save(folder / "plan.json", plan)
                d.runner.save(folder / "protocol.json", dict(digest=protocol))
                d.runner.save(folder / "live.json", dict(digest=plan["digest"], protocol=protocol, session=session,
                              state="complete", rows=rows, holds=[], current=None))
            ref = dict(session=old, grades=d.stamp(jobs[:77]), plan=d.future.PIN)
            d.runner.save(d.short.FOLDER / "parent.json", ref)
            self.assertEqual(d.after_long(new, evidence)["grades"], d.stamp(jobs[77:]))
            with self.assertRaises(ValueError):
                d.after_long(old, evidence)
            path = d.future.FOLDER / "live.json"
            live = d.read(path)
            for change in (dict(rows=jobs[:77]), dict(state="paused"), dict(holds=[{}]), dict(current={}),
                           dict(protocol="drift"), dict(rows=jobs[::-1])):
                d.runner.save(path, {**live, **change})
                with self.assertRaises(ValueError):
                    d.after_long(new, evidence)
            d.runner.save(path, live)
            d.runner.save(d.short.FOLDER / "parent.json", dict(ref, grades="drift"))
            with self.assertRaises(ValueError):
                d.after_long(new, evidence)

    def test_interrupted_attempt_archived_only_on_explicit_resume(self):
        with (tempfile.TemporaryDirectory() as tmp, patch.object(d, "FOLDER", Path(tmp).resolve()),
              patch.object(d.runner, "safety", return_value=(None,None))):
            folder = d.FOLDER
            job = d.schedule()[0]
            tag = "qw-p119-long-" + "0"*16
            current = dict(job, tag=tag)
            live = dict(state="paused", digest=d.PIN, session="later", protocol="ok", current=current,
                        rows=[], holds=[])
            d.runner.save(folder / "live.json", live)
            d.runner.save(folder / f"interrupted-{tag}.json", dict(reason="paused", job=job, partial=current))
            (folder / "0").mkdir()
            d.runner.save(folder / "0/progress.json", dict(tag=tag))
            for session in (None, "other"):
                with self.assertRaises(ValueError):
                    d.resume(session, "ok")
            self.assertEqual(d.resume("later", "ok"), [])
            self.assertEqual(d.read(folder / ("attempt-" + tag) / "progress.json"), dict(tag=tag))
            d.runner.save(folder / "0/result.json", {})
            with self.assertRaises(ValueError):
                d.resume("later", "ok")

    def test_token_or_position_drift_blocks_commit_and_reload(self):
        job = d.schedule()[0]
        q, close = job["id"], d.short.CLOSE
        output = [42, close, 32, 248046]
        anchor = d.short.parity_anchor([42, 43, close, 33, 248046], output)
        tok = MagicMock()
        tok.decode.side_effect = lambda ids, **_: "A" if ids == [32] else ""
        bank = {q: dict(ids=[d.bench_baseline.OPEN], expected=0, cap=4096)}
        args = (dict(approval="e"*64), {q: anchor}, {"H16.3": b"fixture"}, 9999999999, {})
        for emitted, position in (([42, close, 33, 248046], 1), (output, 0), (output, 1)):
            proc = MagicMock()
            proc.stdin = io.StringIO()
            proc.stdout = io.StringIO("READY\n" + "".join(f"T {i}\n" for i in emitted)
                                      + f"DONE\n{position} 43 {close} 1\n")
            proc.wait.return_value = 0
            with (tempfile.TemporaryDirectory() as tmp, patch.object(d, "FOLDER", Path(tmp).resolve()),
                  patch.object(d.c, "inputs", return_value=(tok, bank)),
                  patch.object(d, "release", return_value=args[0]["approval"]),
                  patch.object(d.c, "model", return_value=contextlib.nullcontext("fixture")),
                  patch.object(d.subprocess, "Popen", return_value=proc), patch.object(d.runner, "stop"),
                  patch.object(d.LongRound, "guard", return_value=None)):
                run = d.LongRound(*args)
                path = d.FOLDER / "0/result.json"
                if position != 1 or emitted != output:
                    with self.assertRaises(ValueError):
                        run.trial(job, MagicMock())
                    self.assertFalse(path.exists())
                    continue
                self.assertIsNone(run.trial(job, MagicMock()))
                self.assertEqual(run.rows[0]["gpqaStatus"], "correct")
                self.assertEqual(d.LongRound(*args).rows, run.rows)
                data = d.read(path)
                data["observation"][0] += 1
                data["seal"] = d.stamp({k:v for k,v in data.items() if k != "seal"})
                d.runner.save(path, data)
                with self.assertRaises(ValueError):
                    d.LongRound(*args)
