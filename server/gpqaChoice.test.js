import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { finalLetter, referenceLetter } from './gpqaChoice.js'

test('only a single option after one natural close is shown', () => {
  const row = { end: 'submitted', naturalEnd: true, gpqaStatus: 'wrong', generated: 4, reasoning: 1 }
  const ids = [32, 248069, 35, 248046]
  assert.equal(finalLetter(row, ids, tokens => {
    assert.deepEqual(tokens, [35])
    return '**D**'
  }), 'D')
  assert.equal(finalLetter(row, ids, () => 'A or D'), undefined)
  assert.equal(finalLetter(row, [248069, ...ids.slice(1)], () => 'D'), undefined)
  for (const change of [{ naturalEnd: false }, { end: 'limit' }, { gpqaStatus: 'invalid' }, { reasoning: 2 }])
    assert.equal(finalLetter({ ...row, ...change }, ids, () => 'D'), undefined)
})

test('the private reference must match the full frozen order and budget', () => {
  const row = { suite: 'gpqa-long', cap: 8, id: 'E9', gpqaStatus: 'invalid' }
  const lanes = [{name:'long', budget:8, ids:[9,2],
    targets:createHash('sha256').update(Buffer.from([1,0])).digest('hex')}]
  const key = { lanes: { long: { budget:8, choices:{9:'B',2:'A'} } } }
  assert.equal(referenceLetter(row,key,lanes), 'B')
  assert.equal(referenceLetter({ ...row, gpqaStatus: undefined },key,lanes), undefined)
  assert.equal(referenceLetter({ ...row, cap: 9 },key,lanes), undefined)
  key.lanes.long.choices[2] = 'D'
  assert.equal(referenceLetter(row,key,lanes), undefined)
})
