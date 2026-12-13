"""The local viewer cannot block decoding or change the scored sequence."""

import json
import unittest
from unittest.mock import patch

import reasoning_stream as live


class PreviewTest(unittest.TestCase):
    def setUp(self):
        self.preview = live.Preview("short-queue", "H16.3", 27, 1024)
        mock = patch.object(live.socket, "socket")
        self.conn = mock.start().return_value
        self.addCleanup(mock.stop)
        self.conn.send.side_effect = len

    def test_selected_deltas_only(self):
        tokens = [3]
        self.preview.update(tokens)
        tokens.extend([4, 5, 6, 7, 8])
        self.preview.update(tokens)
        tokens.extend([248069, 9, 248046])
        self.preview.update(tokens, done=True)
        self.conn.setblocking.assert_called_once_with(False)
        frames = [json.loads(c.args[0]) for c in self.conn.send.call_args_list]
        self.assertEqual(
            [f[1:4] for f in frames],
            [[0, [3], False], [1, [4, 5, 6, 7, 8], False], [6, [248069, 9, 248046], True]],
        )
        self.assertEqual([i for f in frames for i in f[2]], tokens)
        self.conn.close.assert_called_once()

    def test_absent_display_rejoins_with_prefix(self):
        self.conn.connect.side_effect = [FileNotFoundError(), None]
        self.preview.update([1])
        self.preview.update([1] * 6)
        self.conn.send.assert_not_called()
        self.preview.update([1] * 30)
        self.assertEqual(json.loads(self.conn.send.call_args.args[0])[1:3], [0, [1] * 30])

    def test_slow_reader_drops_partial_frame_without_retrying_inline(self):
        self.conn.send.side_effect = [1, BlockingIOError(), BrokenPipeError()]
        for n in (6, 18, 42):
            self.preview.update([2] * n)
            self.assertIsNone(self.preview.sock)
            self.assertEqual(self.preview.offset, 0)
        self.assertEqual(self.conn.send.call_count, 3)


if __name__ == "__main__":
    unittest.main()
