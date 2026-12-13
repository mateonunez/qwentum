"""Small deterministic tests for decoder branches, without loading Strata."""

import unittest

import h33_lane as lane


def fixture():
    return dict(
        emitted=104,
        reasoning=100,
        choice=0,
        status="wrong",
        firstMs=1,
        ms=10,
        wallMs=20,
        pauseMs=9,
        monitorMs=1,
        others="o",
        sequence="s",
    )


class MatchedDecisions(unittest.TestCase):
    def test_strict_failures_and_late_stops_never_branch(self):
        for row in [dict(fixture(), emitted=897), dict(fixture(), choice=None, status="invalid")]:
            with self.assertRaises(StopIteration) as done:
                next(lane.branch([], [], row, {}, 1024))
            self.assertTrue(
                all(x["choice"] == row["choice"] and x["extraTokens"] == 0 for x in done.exception.value)
            )

    def test_paired_queries_and_costs(self):
        routine = lane.branch([99], [9] * 100, fixture(), {0: [0, 0, 2, 0], 64: [0, 0, 2, 0]}, 1024)
        item = None
        queries = []
        while True:
            try:
                query, limit = routine.send(item)
            except StopIteration as done:
                out = done.value
                break
            queries.append(query)
            n = len(queries)
            item = dict(
                ms=1,
                wallMs=2,
                pauseMs=1,
                monitorMs=0,
                emitted=limit,
                inputTokens=len(query),
                letters=[0, 1, 0, 5] if n < 3 else [3, 2, 1, 0],
                slots=[0, 1] if n % 2 == 0 else [1, 0],
                tokens=[],
                eos=False,
            )
        self.assertEqual(len(queries), 10)
        self.assertEqual([x["choice"] for x in out], [3, 3, 2, 1, 0])
        self.assertEqual([x["extraTokens"] for x in out], [5, 5, 2, 3, 128])
        self.assertEqual([x["ms"] for x in out], [15, 15, 12, 13, 11])
        self.assertEqual(queries[0], [99, lane.u.CLOSE])
        self.assertEqual(queries[2], [99] + [9] * 100 + [lane.u.CLOSE])
        self.assertNotEqual(queries[3], queries[4])
        self.assertEqual(out[0]["physicalRequests"], 10)

    def test_no_lead_and_terminal_disagreement(self):
        series = [[3, 0, 2, 1], [4, 3, 0, 1]]
        self.assertEqual(lane.policies(0, series, series[:1])[1], [2, None, 2, 1, None])
        self.assertEqual(lane.policies(1, series, series[:1])[1], [None, None, 0, None, None])

    def test_incomplete_or_rescued_results_cannot_pass(self):
        row = dict(fixture(), choice=None, status="unfinished")
        out = lane.decision(row, None, [], eligible=False)
        panel = dict(arms=[dict(rows=[out])] * 5, budget=1024, status="complete")
        lane.validate(panel, [row], [0])
        out.update(choice=0, status="correct")
        with self.assertRaises(ValueError):
            lane.validate(panel, [row], [0])
