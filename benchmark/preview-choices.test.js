import test from 'node:test'
import assert from 'node:assert/strict'
import { previewChoices } from '../src/previewFrames.js'

const key = { plan: 'frozen', lanes: { long: { budget: 4096, choices: { 44: 'C', 49: 'D' } } } }
const frame = {
  lane: 'long',
  budget: 4096,
  question: 44,
  answer: '**A**',
  closes: 1,
  done: true,
  naturalEnd: true,
}
const read = (changes) => previewChoices({ ...frame, ...changes }, key, 'frozen')
test('the preview pairs a single choice with its own question key even in history', () => {
  assert.deepEqual(read({}), { model: 'A', correct: 'C', matches: false })
  assert.deepEqual(read({ question: 49, answer: 'D.' }), { model: 'D', correct: 'D', matches: true })
  assert.equal(read({ answer: 'C' }).matches, true)
  assert.equal(read({ answer: '', done: false, closes: 0 }).correct, 'C')
})
test('unscored frames and inconsistent keys cannot display a match', () => {
  for (const change of [{ done: false }, { naturalEnd: false }, { closes: 2 }, { answer: 'D or C' }]) {
    assert.equal(read(change).matches, null)
  }
  for (const change of [{ question: 85 }, { lane: 'short' }, { budget: 1024 }]) {
    assert.equal(read(change).correct, null)
  }
  assert.equal(previewChoices(frame, key, 'different').correct, null)
  assert.equal(previewChoices(frame, null, 'frozen').correct, null)
})
