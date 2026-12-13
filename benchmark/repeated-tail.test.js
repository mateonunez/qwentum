import { test } from 'node:test'
import assert from 'node:assert/strict'
import { repeatedTail } from '../src/previewFrames.js'
import { sequencePairs } from '../src/unifiedView.js'

test('only paired sequence hashes count, even when both trials exhaust the budget', () => {
  const row = (sequence) => ({ status: 'unfinished', sequence })
  const panel = {
    ids: [70, 74, 79, 80],
    arms: [
      { name: 'H12', rows: [row('a'), row('b'), row('c'), row()] },
      { name: 'Original', rows: [row('a'), row('x'), null, row()] },
    ],
  }
  assert.deepEqual(sequencePairs(panel, 'Original', 'H12'), { same: [70], different: [74] })
})

test('repetition is local to the end of one preview, including partial cycles', () => {
  const block = 'A distinct sentence with ∇·E, a newline\n and 🌀. '
  const period = Array.from(block).length
  assert.deepEqual(repeatedTail('Intro!' + block.repeat(5) + 'A dist'), {
    length: period * 5 + 6,
    period,
    copies: 5,
  })
  assert.equal(repeatedTail(block.repeat(5) + 'Changed.'), null)
  assert.equal(repeatedTail('x'.repeat(127)), null)
  assert.equal(repeatedTail('— '.repeat(250)), null)
  assert.equal(repeatedTail(block.repeat(2)), null)
  assert.equal(repeatedTail(undefined), null)
})
