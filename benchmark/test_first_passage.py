"""Fixture-only P116 checks. No engine, prompts, model output or keys."""
import unittest

from first_passage import PLAN, read, schedule, signal


class FirstPassageTests(unittest.TestCase):
    def test_schedule(self):
        plan = read(PLAN)
        tasks = schedule(plan)
        self.assertEqual(len(tasks), 19)
        self.assertTrue(all(name for _, _, name in tasks[:13]))
        self.assertEqual([(w["question"], t) for w, t, _ in tasks[13:]],
                         [(44, 790), (44, 791), (49, 242), (49, 243), (70, 591), (94, 409)])
        plan["windows"].append(plan["windows"][0])
        with self.assertRaises(ValueError):
            schedule(plan)

    def test_centering(self):
        a = signal([0, 0, 0, 0], [1, -1, 0, 0], 1e-6)
        self.assertEqual(a, signal([7, 7, 7, 7], [4, 2, 3, 3], 1e-6))
        self.assertAlmostEqual(a["chi"], 2**0.5 / 1.000001)
        self.assertEqual(signal([1, 1, 1, 1], [3, 3, 3, 3], 1e-6)["chi"], 0)


if __name__ == "__main__":
    unittest.main()
