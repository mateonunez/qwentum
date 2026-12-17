"""No model, questions, private run state or credentials needed."""
from contextlib import contextmanager, nullcontext
from io import StringIO
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import ud_clocks as u
import ud_clock_run as run
import ud_clock_pilot as pilot
from ud_clock_audit import structural_review
from transfer_agent import CLOSE, EOS, OPEN
from transfer_night import read


def fixture():
    groups = {phase: [dict(id=f"test{phase}{i}", seed=1000 * p + i + 1, group=f"{p*250+i:064x}")
                      for i in range(250)] for p, phase in enumerate(u.PHASES)}
    picked = u.FAMILY["defaults"]
    arms, clocks = u.roster(picked)
    return dict(**groups, design=dict(arms=arms, picked=picked, implementation="src"),
                panels={k: dict(cap=v, protocol=k, clocks=clocks[k]) for k, v in u.SPEC["caps"].items()},
                claims=[dict(environment="env", plan=dict(implementation=name, id=name,
                             control=u.MEMBERS[name]["control"], reference="Original")) for name in picked])



class ClockTests(unittest.TestCase):
    def test_numeric_template_alerts_do_not_change_the_selection(self):
        stems = ["Select value 12 from bin 123.", "Select value 34 from bin 456.",
                 "Count 7 red squares.", "Fruit tree"]
        rows = [dict(group=u.fresh_pool.group(q)) for q in stems]
        panels = dict(validation=rows[:1], repeat=rows[1:3], pilot=rows[3:])
        sources = {"a": [dict(question=q) for q in stems]}
        review = structural_review(sources, ["Count 8 red squares."], panels)
        self.assertEqual(review["reviewRowsOneBased"], dict(validation=[1], repeat=[1, 2], pilot=[]))
        self.assertEqual(review["reviewPairsOneBased"], [
            [("validation", 1), ("repeat", 1)], [("repeat", 2), ("archive", 1)]])
        self.assertNotIn("squares", str(review))
        self.assertEqual(panels["repeat"], rows[1:3])

    def test_numeric_review_counts_each_pair_once_including_unselected_neighbors(self):
        stems = [f"Count {i} red squares." for i in (12, 21, 33)]
        sources = {"math": [dict(question=q) for q in stems]}
        panels = dict(validation=[dict(group=u.fresh_pool.group(q)) for q in stems[:2]])
        review = structural_review(sources, [], panels)
        self.assertEqual(review["reviewPairsOneBased"], [
            [("validation", 1), ("validation", 2)],
            [("validation", 1), ("math", 3)],
            [("validation", 2), ("math", 3)]])
        sources["math"].reverse()
        self.assertEqual(review["reviewPairsDigest"], structural_review(sources, [], panels)["reviewPairsDigest"])
        sources["math"][0]["question"] = "Count 34 red squares."
        self.assertNotEqual(review["reviewPairsDigest"], structural_review(sources, [], panels)["reviewPairsDigest"])

    def test_pilot_only_adds_unseen_groups_and_preserves_every_original_assignment(self):
        source = {s: [dict(question=f"{s}-{i}", choices=list("ABCD"), error_type="ok")
                      for i in range(52)] for s in u.SPEC["sources"]}
        with patch.object(u.pool, "veto", return_value=set()):
            first = u.pool.select(source, [], set(), 25)
            expanded = u.pool.select(source, [], set(), 26)
        parent = fixture()
        parent["design"]["eligible"] = first["eligible"]
        parent["exposed"] = []
        prior = set()
        for phase in u.PHASES:
            for dest, old in zip(parent[phase], first["groups"][phase], strict=True):
                dest.update(old)
                prior.add(old["group"])
        extra = pilot.extra_groups(parent, expanded)
        self.assertEqual(len(extra), 12)
        self.assertEqual({r["subject"] for r in extra}, set(source))
        self.assertFalse(prior.intersection(r["group"] for r in extra))
        jobs = pilot.schedule(parent, extra)
        self.assertEqual(len(jobs), 168)
        self.assertEqual(len({(j["id"], j["variant"], j["cap"]) for j in jobs}), 168)
        self.assertEqual({j["phase"] for j in jobs}, {"pilot"})
        self.assertEqual(len(u.schedule(parent)), 7000)
        expanded["groups"]["repeat"].reverse()
        with self.assertRaisesRegex(ValueError, "Reserved phase"):
            pilot.extra_groups(parent, expanded)

    def test_schedule(self):
        plan = fixture()
        jobs = u.schedule(plan)
        self.assertEqual(len(jobs), 7000)
        self.assertEqual(len({j["seed"] for j in jobs}), 500)
        self.assertEqual({j["clock"] for j in jobs if j["variant"] == "Deadline"}, {992, 4064})
        self.assertEqual({j["clock"] for j in jobs if j["variant"] == "FixedClock"}, {336, 896})
        arms = plan["design"]["arms"]
        for i in range(0, len(jobs), 7):
            q = jobs[i:i+7]
            self.assertEqual({j["variant"] for j in q}, set(arms))
            self.assertEqual(len({(j["id"], j["seed"], j["cap"], j["phase"]) for j in q}), 1)
        for arm in arms:
            self.assertIn(sum(j["variant"] == arm for j in jobs[::7]), (142, 143))

    def test_selection(self):
        for picked in ([], ["H3", "H3"], ["P119"], ["Original"], ["H3", "H29"]):
            with self.assertRaises(ValueError):
                u.roster(picked)
        arms, clocks = u.roster(["H29"])
        self.assertEqual(arms, ["Original", "Deadline", "H16.3", "H29"])
        self.assertEqual(clocks["short"], {"Deadline": 992})
        arms, clocks = u.roster(list(u.MEMBERS))
        self.assertEqual(len(arms), 17)
        self.assertEqual(clocks["short"]["FixedClock-H1"], 896)

    def test_prepared_panel_cannot_be_edited_after_start(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(u, "BASE", Path(tmp)):
            (u.BASE / "run").mkdir()
            with self.assertRaisesRegex(ValueError, "already in use"):
                u.save_selection(["H3"], "prior")

    def test_exposure(self):
        def row(name):
            return dict(question=name, choices=list("ABCD"), error_type="ok")
        ok = ["Fruit", "River"]
        source = {"a": list(map(row, ok + ["Ice", "ICE", "Elephant", "Zebra",
                                            "How big is the old red hat"] ))}
        panel = u.pool.select(source, ["elephant", "How big is the old red hat?"], {u.fresh_pool.group("Zebra")}, 1)
        self.assertEqual(panel["eligible"], {"a": 2})
        self.assertEqual({x["group"] for group in panel["groups"].values() for x in group},
                         set(map(u.fresh_pool.group, ok)))
        with self.assertRaises(ValueError):
            u.pool.select(source, ["fruit"], set(), 20)

    def test_calibration_no_grades_and_earlier_tie(self):
        rows = [dict(variant="Original", generated=200, reasoning=196, wall=10, id="a"),
                dict(variant="H16.3", generated=43, reasoning=40, wall=5, id="a")]
        self.assertEqual(u.calibration(rows, 1024, "H16.3")["fixed"], 32)
        rows[0].update(generated=12, reasoning=9)
        self.assertEqual(u.calibration(rows, 1024, "H16.3")["projected"], 12)
        with self.assertRaises(ValueError):
            u.calibration(rows[:1], 1024, "H16.3")

    def test_intervention(self):
        for natural in ([1, CLOSE, 3, EOS[0]], [1, 2, CLOSE], [1, 2, EOS[0]], [1, EOS[0]]):
            run.parity(natural, natural, 2, -1)
        run.parity([1, 2, 3], [1, 2, CLOSE], 2, 3)
        for wrong in ([4, 2, CLOSE], [1, 2, 3], [1, 2]):
            with self.assertRaises(ValueError):
                run.parity([1, 2, 3], wrong, 2, 3)
        with self.assertRaises(ValueError):
            run.parity([1, CLOSE, 3], [1, CLOSE, CLOSE], 2, 3)

    def test_attestation(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "audit.json"
            plan = dict(registry="r", exposure="e")
            review = dict(plan, seal="s", reviewer="fixture", checkedBeforeExposure=True, priorUse=True)
            u.runner.save(p, review)
            with self.assertRaises(ValueError):
                run.attest(plan, "s", p)
            u.runner.save(p, dict(review, paraphrases=True))
            self.assertEqual(run.attest(plan, "s", p)["digest"], u.sha(p.read_bytes()))
            with self.assertRaises(ValueError):
                run.attest(plan, "other", p)

    def test_resume_and_regrade_synthetic_turns(self):
        plan = fixture()
        bank = {}
        for phase in u.PHASES:
            plan[phase] = plan[phase][:1]
            bank[plan[phase][0]["id"]] = dict(ids=[1, OPEN], expected=0)
        jobs = u.schedule(plan)
        tok = SimpleNamespace(decode=lambda ids, **_: "A" if ids == [7] else "")

        @contextmanager
        def fake_process(path, command, lock):
            t = int(command[-1])
            seq = list(range(1000))
            replace = seq[t] if 0 <= t < len(seq) else -1
            if replace != -1:
                seq = seq[:t]
            stream = "".join(f"T {i}\n" for i in [*seq, CLOSE, 7, EOS[0]])
            log = "offloaded 37/42 layers to GPU\n" + "".join(
                f"llama_context: {k} = {v}\n" for k, v in [("n_ctx", 6144), ("n_batch", 512), ("n_ubatch", 128)])
            (path / "engine.log").write_text(log)
            (path / "engine.log").chmod(0o600)
            yield SimpleNamespace(stdout=StringIO(f"READY\n{stream}DONE\n{replace}\n"),
                                  stdin=StringIO(), wait=lambda **_: 0, poll=lambda: 0)

        def study(resume=None):
            return run.ClockStudy(plan, "seal", jobs, {}, 1e10, resume)

        with tempfile.TemporaryDirectory() as tmp, \
             patch.object(u, "BASE", Path(tmp).resolve()), patch.object(u, "prompts", return_value=(tok, bank)), \
             patch.object(u, "weights", return_value=dict.fromkeys(["Original", *u.MEMBERS], b"test")), \
             patch.object(u, "identity", return_value="src"), \
             patch.object(u.runner, "identity", return_value="env"), \
             patch.object(u.ud_round, "model", return_value=nullcontext("fixture")), \
             patch.object(run, "process", fake_process), patch.object(run.ClockStudy, "guard", return_value=None):
            first = study()
            self.assertIsNone(first.trial(jobs[0], None))
            first.publish("paused")
            with self.assertRaises(ValueError):
                study("invalid")
            path = first.folder / "0/result.json"
            raw = read(path)
            u.runner.save(path, dict(raw, reward=0))
            with self.assertRaises(ValueError):
                study(first.session)
            u.runner.save(path, raw)
            second = study(first.session)
            for job in jobs[1:]:
                self.assertIsNone(second.trial(job, None))
            second.publish("complete")
            live = read(second.folder / "live.json")
            self.assertEqual(live["completed"], 28)
            self.assertNotIn("rows", live)
            trial, signal, robust, blend = read(second.folder / "trials.json")["trials"]
            row, = trial["validation"]["short"]["rows"]
            for direct in (signal, blend):
                entry = direct["validation"]["short"]["rows"][0]
                self.assertEqual(entry["control"], row["deadline"])
                self.assertNotIn("deadline", entry)
            self.assertEqual(robust["validation"]["short"]["rows"][0]["control"], row["candidate"])
            self.assertTrue(row["deadline"]["early"])
            self.assertFalse(trial["repeat"]["long"]["rows"][0]["deadline"]["early"])
            self.assertEqual(row["control"]["reasoning"], 336)
            self.assertEqual(row["reference"]["status"], "correct")
            with self.assertRaises(ValueError):
                study(second.session)

            # Rehearse all 168 pilot slots, including a restart inside an arm block.
            groups = [dict(id=f"pilot{i}", seed=i+1) for i in range(12)]
            extra = pilot.schedule(plan, groups)
            private = {r["id"]: dict(ids=[1, OPEN], expected=0) for r in groups}
            root = u.private(u.BASE / "pilot", True)
            def rehearsal(resume=None):
                return pilot.Pilot(plan, root, dict(parent="seal", seal="pilot"), extra,
                                   tok, private, 1e10, resume)
            third = rehearsal()
            self.assertIsNone(third.trial(extra[0], None))
            third.publish("paused")
            with self.assertRaises(ValueError):
                rehearsal()
            fourth = rehearsal(third.session)
            for job in extra[1:]:
                self.assertIsNone(fourth.trial(job, None))
            fourth.publish("complete")
            final = read(fourth.folder / "live.json")
            self.assertEqual(final["completed"], 168)
            self.assertTrue(final["checks"]["parity"])
            self.assertEqual(final["checks"]["loops"], 0)
            self.assertLess(final["checks"]["budgets"]["short"]["gaps"]["H16.3"], -10)
            self.assertFalse((fourth.folder / "trials.json").exists())
            self.assertEqual(read(second.folder / "live.json"), live)
