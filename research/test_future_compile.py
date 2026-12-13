"""Small algebra and isolation checks. Synthetic arrays only, no inference."""

import unittest

import numpy as np

from research.future_compile import combine, decide, fit, forecasts, q8


class FutureTests(unittest.TestCase):
    def setUp(self):
        rng = np.random.default_rng(108)
        self.x = rng.standard_normal((6, 2048))
        self.z = rng.standard_normal((6, 6, 4))
        self.z -= self.z.mean(-1, keepdims=True)
        self.w = rng.standard_normal((4, 2048))

    def test_folded_readout(self):
        x, z, w = self.x, self.z, self.w
        b, d, q, _, _ = fit(x[:-1], x[1:], z[:-1, -3:], w)
        folded = w + (w @ d.T) @ b
        np.testing.assert_allclose(
            folded @ x[-1], w @ (x[-1] + d.T @ (b @ x[-1])), atol=1e-10
        )
        np.testing.assert_array_equal(q8(folded)[0], q)

    def test_no_later_observation_from_held_out_question(self):
        h = np.broadcast_to(self.x[:, None], (6, 513, 2048)).copy()
        before = forecasts(h, self.z, self.w)
        h[0, 512] += 100
        self.z[0] += (np.arange(4) - 1.5) * 1000
        after = forecasts(h, self.z, self.w)
        for a, b in zip(before, after, strict=True):
            for name in ("heads", "native", "states"):
                np.testing.assert_array_equal(a[name][0], b[name][0])
        self.assertNotEqual(before[0]["digest"], after[0]["digest"])

    def test_equivariance(self):
        z = self.z[:, -3:]
        base = combine(z, self.z[:, 0])
        for shift in range(1, 4):
            scores = combine(
                np.roll(z, shift, axis=-1), np.roll(self.z[:, 0], shift, axis=-1)
            )
            for name, value in scores.items():
                np.testing.assert_allclose(value.sum(-1), 1)
                np.testing.assert_allclose(value, np.roll(base[name], shift, axis=-1))

    def test_first_exit_and_fallback(self):
        x = np.zeros((2, 3, 3, 4))
        x[0, 1, :, 1] = 10
        x[0, 2, :, 2] = 10
        for _, valid, t, choice in decide(x, x[:, :, 0], (0, 64, 128), 0.8):
            self.assertEqual(valid.tolist(), [True, False])
            self.assertEqual((t[0], choice[0]), (64, 1))
