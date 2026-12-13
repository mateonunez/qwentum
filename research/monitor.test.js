import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signals } from './monitor.js'
const row = (status, reasoning) => ({ status, reasoning, ms: reasoning * 10 })
const panel = {
  name: 'long',
  budget: 4096,
  ids: [1, 2, 3],
  arms: [{ name: 'H31', rows: [row('correct', 20), row('invalid', 50), row('wrong', 9)] }],
}
const extra = { ...panel, arms: [{ name: 'H31.2', rows: [row('wrong', 30), row('correct', 10), null] }] }
test('Keep paired gains and losses even if accuracy ties', () => {
  const [x] = signals(panel, [extra])
  assert.deepEqual(
    [x.n, x.partial, x.delta, x.gains, x.losses, x.wrong, x.driver, x.without, x.fragile, x.same],
    [2, true, -30, [2], [1], [1], 2, 10, true, 0],
  )
})
test('Keep budgets, question order and controls isolated', () => {
  for (const patch of [{ name: 'short' }, { budget: 1024 }, { ids: [2, 1, 3] }])
    assert.deepEqual(signals(panel, [{ ...extra, ...patch }]), [])
  assert.equal(panel.arms.length, 1)
})
test('Separate repaired errors from timeouts and flag concentration without a sign reversal', () => {
  const rows = [row('unfinished', 4096), row('wrong', 500), row('unfinished', 300)]
  const after = [row('invalid', 894), row('correct', 300), { ...row('correct', 285), targetDuty: 1 }]
  const [x] = signals({
    ...panel,
    arms: [
      { name: 'H31', rows },
      { name: 'H29', rows: after },
    ],
  })
  assert.deepEqual(x.fixes, [2])
  assert.deepEqual(x.recoveredLimits, [3])
  assert.deepEqual(x.invalid, [1])
  assert.deepEqual(x.driverStatuses, ['unfinished', 'invalid'])
  assert.deepEqual([x.fragile, x.concentrated, x.without, x.ms], [false, true, -215, null])
})
test('Distinguish more wrong answers from gains and compare H31 to H16.1', () => {
  const [x] = signals({
    ...panel,
    arms: [...panel.arms, { name: 'H16.1', rows: [row('correct', 20), null, row('unfinished', 77)] }],
  })
  assert.equal(x.reference, 'H16.1')
  assert.deepEqual(x.wrong, [3])
  assert.equal(x.reason, 'wrong')
})
test('Allow direct comparisons without self comparisons', () => {
  const arms = [...panel.arms, { ...extra.arms[0], name: 'H16.3' }]
  const [x] = signals({ ...panel, arms }, [], 'H31')
  assert.deepEqual([x.name, x.reference, x.n], ['H16.3', 'H31', 2])
})
