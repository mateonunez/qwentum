"""Small offline checks for the exploratory GPQA Short extension."""

import json
import unittest
from pathlib import Path

import numpy as np

from short_geometry import geometry, screen


class ExtensionTests(unittest.TestCase):
    def test_motion_never_uses_the_future_target(self):
        h = np.random.default_rng(42).normal(size=(6, 36, 5))
        ref = geometry(h)
        h[:, 5:] += 10
        np.testing.assert_array_equal(geometry(h)[:, 0], ref[:, 0])
        self.assertEqual(ref.shape, (6, 31, 2))

    def test_direct_trajectory_and_reversal(self):
        h = np.arange(10, dtype=float).reshape(1, 10, 1)
        np.testing.assert_allclose(geometry(h), 1)
        h[0, 3:5, 0] = [0.5, 0]
        self.assertAlmostEqual(geometry(h)[0, 0, 1], -1.)

    def test_grouped_margin_screen(self):
        rng = np.random.default_rng(42)
        h = rng.normal(size=(6, 36, 4))
        result = screen(h, rng.normal(size=(6, 36)), np.arange(36) ** 2)
        self.assertEqual(result['transitions'], 186)
        self.assertEqual(result['questions'], 6)
        self.assertTrue(0 <= result['wins'] <= 6)

    def test_h23_reuses_the_q8_row_and_changes_the_internal_matrix(self):
        spec = json.loads(Path(__file__).with_name('short-extension-v1.json').read_text())
        rows = {c['name']: c for c in spec['configs']}
        self.assertEqual(rows['H23']['row'], rows['H7.3']['row'])
        self.assertNotEqual(rows['H23']['matrix'], rows['H7.3']['matrix'])
        self.assertIn('layer38', rows['H23'])
        self.assertEqual(spec['audit']['H16']['tested'], 72)
        self.assertEqual(len(set(c['row'] for c in rows.values())), 7)


if __name__ == '__main__':
    unittest.main()
