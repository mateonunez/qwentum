"""Synthetic tests. No private data, model or PostgreSQL service required."""
import json
from pathlib import Path
import tempfile
import unittest

import gpqa_semantics as audit
from gpqa_semantic_store import payload


class Decoder:
    def decode(self, ids, skip_special_tokens):
        return "".join({4: "D", 8: "\n\nBecause A is a variable.", audit.CLOSE: "</think>"}[i] for i in ids)


class SemanticReview(unittest.TestCase):
    def setUp(self):
        self.row = audit.record("a"*64, 0, "short", "Original", "E1", "invalid",
                                "b"*64, "c"*64, None, "trace", "id")
        self.votes = {"reviewer1": {"choice": "D", "reason": "explicit"}}

    def test_extract_only_final_never_guess_from_reasoning(self):
        get = lambda ids, s: audit.read_answer(Decoder(), ids + [audit.EOS[0]], True, s)
        self.assertEqual(get([4], "unfinished"), (None, None))
        self.assertEqual(get([99, audit.CLOSE, 4], "correct"), ("D", None))
        letter, packet = get([99, audit.CLOSE, 4, 8], "invalid")
        self.assertIsNone(letter)
        self.assertEqual(packet["answer"], "D\n\nBecause A is a variable.")
        self.assertEqual(get([99, audit.CLOSE, 4, audit.CLOSE, 4], "invalid")[1]["closed"], 2)
        with self.assertRaises(ValueError):
            get([audit.EOS[0], audit.CLOSE, 4], "correct")

    def test_lock_choice_before_reference(self):
        for key, result in [(0, "wrong"), (3, "correct")]:
            item, = audit.evaluate([self.row], {"E1": {"expected": key}}, {"id": self.votes})
            self.assertEqual((item["answer"], item["semantic"], item["strict"]), ("D", result, "invalid"))
            name, display = next(audit.overlays([item]))
            self.assertEqual(display["digest"], audit.stamp([audit.RULE, name, display["entries"]]))
            receipt = dict(records=audit.stamp([item]), votes=audit.stamp({"id": self.votes}), rule=audit.RULE)
            safe, = payload([item], {"id": self.votes}, receipt)
            self.assertFalse({"choice", "answer", "expected", "prompt"} & safe.keys())

    def test_equivalent_wording_needs_a_vote_and_a_finished_answer(self):
        cases = {"id": {"answer": "A dozen.", "options": ["3", "12", "24", "6"], "ended": True}}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "vote.json"
            path.write_text(json.dumps(dict(rule=audit.RULE, reviewer="r1",
                votes={"id": {"reason": "paraphrase", "choice": "B"}})))
            votes = audit.ballots(cases, [path])
            row, = audit.evaluate([self.row], {"E1": {"expected": 1}}, votes)
            self.assertEqual((row["answer"], row["semantic"]), ("B", "correct"))
            cases["id"]["ended"] = False
            with self.assertRaises(ValueError):
                audit.ballots(cases, [path])

    def test_reject_spurious_archive_choices_and_misgraded_wrappers(self):
        for value in (-1, 4, True, "2"):
            with self.assertRaises(ValueError):
                audit.archived_letter(value)
        with self.assertRaises(ValueError):
            audit.read_answer(Decoder(), [audit.CLOSE, 4, audit.EOS[0]], True, "invalid")

    def test_disagreements_and_missing_evidence(self):
        self.assertEqual(audit.interpret(self.row, {}), (None, "pending"))
        self.assertEqual(audit.interpret(dict(self.row, case=None), {}), (None, "unavailable"))
        other = dict(self.votes, reviewer2={"choice": "A", "reason": "aligned"})
        self.assertEqual(audit.interpret(self.row, other), (None, "disagreement"))
        ambiguous = {"reviewer2": {"choice": None, "reason": "conflict"}}
        self.assertEqual(audit.interpret(self.row, ambiguous), (None, "conflict"))
        policy = dict(self.row, strict="wrong", basis="policy", case=None, choice="C")
        self.assertEqual(audit.interpret(policy, self.votes), ("C", "policy"))
        with self.assertRaises(ValueError):
            audit.evaluate([policy], {"E1": {"expected": 2}}, {})

    def test_no_duplicate_reviewer_or_unsupported_vote(self):
        cases = {"id": {"answer": "D", "ended": True}}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "vote.json"
            path.write_text(json.dumps(dict(rule=audit.RULE, reviewer="r1", votes={"id": self.votes["reviewer1"]})))
            self.assertEqual(len(audit.ballots(cases, [path])), 1)
            for batch, files in [(cases, [path, path]), ({}, [path]),
                                 ({"id": dict(answer="C", ended=True)}, [path]),
                                 ({"id": dict(answer="D", ended=False)}, [path])]:
                with self.assertRaises(ValueError):
                    audit.ballots(batch, files)

    def test_paired_uses_only_common_ids(self):
        a = dict(self.row, semantic="correct", interpretation="reviewed")
        b = dict(a, question="E2")
        c = dict(a, arm="Candidate", semantic="conflict", interpretation="conflict")
        report = audit.summarize([a, b, c])
        panel = report["panels"][a["source"]]["short"]
        self.assertEqual(panel["Original"]["n"], 1)
        self.assertEqual(panel["Candidate"]["paired"], {"correct>conflict": 1})
        self.assertEqual(report["all"]["n"], 3)
