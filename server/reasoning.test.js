import test from 'node:test'
import assert from 'node:assert/strict'
import { session, makeDecoder } from './reasoning.js'
import { consumePreview } from '../src/previewFrames.js'

const meta = ['short-queue', 'H16.3', 27, 1024, 101]
const close = 248069
const eos = 248046
const decode = makeDecoder({
  decoder: { type: 'ByteLevel' },
  model: { type: 'BPE', vocab: { A: 1, Ġ: 2, Ã: 3, '©': 4, Ċ: 5, B: 6 } },
  added_tokens: [{ id: close, content: '</think>' }],
})

test('real token counts and UTF-8 fragments survive batches on either side of the close', () => {
  const receive = session(decode)
  const first = receive([meta, 0, [1, 2, 3], false, 0])
  assert.equal(first.text, 'A ')
  assert.equal(first.count, 3)
  assert.equal(first.lane, 'short')
  const cut = receive([meta, 3, [4, 5, close, 3], false, 1_500_000])
  assert.equal(cut.text, 'A é\n')
  assert.equal(cut.sendMs, 1.5)
  assert.equal(cut.answer, '')
  const last = receive([meta, 7, [4, eos], true, 1_650_000])
  assert.equal(last.answer, 'é')
  assert.equal(last.count, 5)
  assert.equal(last.emitted, 9)
  assert.equal(last.closes, 1)
  assert.equal(last.naturalEnd, true)
  assert.throws(() => receive([meta, 9, [1], true, 0]))
})

test('an unfinished prefix, a natural end without a close and repeated closes stay distinct', () => {
  const capped = session(decode)([meta, 0, Array(1024).fill(1), true, 1])
  assert.equal(capped.count, 1024)
  assert.equal(capped.closed, false)
  assert.equal(capped.naturalEnd, false)
  const ended = session(decode)([meta, 0, [1, 1, eos], true, 1])
  assert.equal(ended.count, 2)
  assert.equal(ended.naturalEnd, true)
  const double = session(decode)([meta, 0, [1, close, close, 6, eos], true, 2])
  assert.equal(double.closes, 2)
  assert.equal(double.answer, '</think>B')
  assert.equal(double.count, 1)
})

test('frames cannot splice different prompts or silently lose tokens', () => {
  const receive = session(decode)
  receive([meta, 0, [1], false, 0])
  assert.throws(() => receive([meta, 2, [1], false, 0]))
  assert.throws(() => receive([[...meta.slice(0, 4), 102], 1, [1], false, 0]))
  assert.throws(() => receive([meta, 1, [248320], false, 0]))
  assert.throws(() => receive([meta, 1, Array(1024).fill(1), false, 0]))
  assert.equal(session(decode)([meta, 0, [1, 2, 6, close, 1, eos], true, 1]).text, 'A B')
})

test('a stream accepts arbitrary network splits, skips heartbeats and discards a torn last frame', async () => {
  const source = new TextEncoder().encode('{"waiting":true}\n\n{"text":"π + λ"}\n{"text":"x')
  const frames = []
  await consumePreview(
    new ReadableStream({
      start(controller) {
        for (const byte of source) controller.enqueue(Uint8Array.of(byte))
        controller.close()
      },
    }),
    (frame) => frames.push(frame),
  )
  assert.deepEqual(frames, [{ waiting: true }, { text: 'π + λ' }])
})
