import assert from 'node:assert/strict'
import test from 'node:test'
import { candidates, family, phaseSize } from './clockFamily.js'
import { assessEndpoints, endpointFor } from './confirmationEndpoints.js'

// Synthetic paired observations at the boundary after seal and receipt validation.
function fixture(ids, status = () => 'correct') {
  const claims = ids.map(id => ({ plan: { id, control: family.members[id].control } }))
  const trials = claims.map(({ plan: { id, control } }) => {
    const run = (phase, lane) => ({
      rows: Array.from({ length: phaseSize }, (_, i) => {
        const arm = name => ({
          status: status(name, i, phase, lane), emitted: 100, reasoning: 90,
          ms: 100, activeMs: 80, early: false, loop: false,
        })
        return { id: 'private' + i, reference: arm('Original'), control: arm(control), candidate: arm(id) }
      }),
    })
    const panel = phase => ({ short: run(phase, 'short'), long: run(phase, 'long') })
    return { id, validation: panel('validation'), repeat: panel('repeat') }
  })
  const plan = { id: family.id, claims }
  return { plan, trials, read: () => assessEndpoints(plan, { trials }) }
}

test('all registered endpoints follow the frozen roster and withhold partial measurements', () => {
  assert.deepEqual(family.defaults.map(endpointFor), ['efficiency', 'recovery', 'correction', 'preservation'])
  for (const id of candidates.slice(4)) assert.equal(endpointFor(id), 'efficiency')
  assert.equal(endpointFor('H39'), null)
  const { plan, trials, read } = fixture(family.defaults)
  assert.equal(assessEndpoints(plan, null), null)
  assert.equal(assessEndpoints({ ...plan, id: 'redux-clock-v1' }, { trials }), null)
  trials.reverse()
  const results = read()
  assert.deepEqual(results.map(r => r.id), family.defaults)
  assert.ok(!JSON.stringify(results).includes('private'))
  assert.ok(!results.some(r => 'outcome' in r || 'review' in r))
  trials[0].repeat.long.rows.pop()
  assert.equal(read(), null)
  trials.shift()
  assert.equal(read(), null)
})

const recovered = n => fixture(family.defaults, (arm, i, phase, lane) => {
  if (arm === 'H16.5' || i >= (phase === 'repeat' && lane === 'long' ? n : 10)) return 'correct'
  return i % 2 ? 'invalid' : 'unfinished'
})

test('recovery uses the weakest phase and cap, pays for every claim and cannot become a fix', () => {
  const item = recovered(7).read()[1]
  assert.equal(item.minWins, 7)
  assert.equal(item.tests.length, 4)
  const { main, versus, focus, matched } = item.tests[3]
  assert.equal(matched, null)
  assert.equal(main.fixes + versus.fixes, 0)
  assert.deepEqual([main.fromUnfinished, main.fromInvalid], [4, 3])
  assert.equal(focus.candidateOnly, 7)
  assert.equal(focus.dropBestNet, 6)
  assert.equal(item.recovery.status, 'signal')
  assert.ok(Math.abs(item.recovery.p - 1 / 128) < 1e-12)
  assert.equal(item.recovery.adjusted, 4 * item.recovery.p)
  assert.equal(recovered(6).read()[1].recovery.status, 'uncertain')
  assert.equal(recovered(1).read()[1].recovery.status, 'single')
  assert.deepEqual(recovered(0).read()[1].recovery, { status: 'insufficient', p: null, adjusted: null })
})

test('only actual Deadline disagreements count on the Original recovery subgroup', () => {
  const { trials, read } = recovered(10)
  const rows = trials[1].repeat.long.rows
  for (const r of rows.slice(0, 10)) r.control.status = 'correct'
  assert.equal(read()[1].recovery.status, 'control')
  rows[0].control.status = 'wrong'
  rows[1].candidate.status = 'invalid'
  rows[2].candidate.status = rows[2].control.status = 'unfinished'
  rows[10].reference.status = 'wrong'
  const { tests, recovery } = read()[1]
  const { main, versus, focus } = tests[3]
  assert.equal(main.fixes, 1)
  assert.equal(main.lost, 0)
  assert.equal(versus.lost, 1)
  assert.equal(versus.newInvalid, 1)
  assert.deepEqual([focus.eligible, focus.both, focus.candidateOnly, focus.controlOnly, focus.neither], [10, 7, 1, 1, 1])
  assert.equal(focus.p, 0.75)
  assert.equal(recovery.status, 'regression')
})

test('early wrong-to-wrong is visible separately from a new wrong answer and vetoes a signal', () => {
  const { trials, read } = recovered(10)
  const rows = trials[1].repeat.long.rows
  rows[0].reference.status = rows[0].control.status = rows[0].candidate.status = 'wrong'
  rows[0].candidate.early = true
  assert.equal(read()[1].recovery.status, 'regression')
  rows[1].candidate.status = 'wrong'
  rows[1].candidate.early = true
  const { main } = read()[1].tests[3]
  assert.deepEqual([main.earlyWrong, main.earlyWrongSame, main.earlyWrongNew, main.newWrong], [2, 1, 1, 1])
})

test('the matched clock uses candidate output as denominator and separates active and cold costs', () => {
  const { trials, read } = fixture(['H16.3'])
  const rows = trials[0].validation.short.rows
  for (const row of rows) {
    Object.assign(row.control, { emitted: 110, ms: 90 })
    Object.assign(row.candidate, { ms: 80, activeMs: 40 })
  }
  const { matched, tokenGap, main, versus } = read()[0].tests[0]
  assert.equal(matched, true)
  assert.equal(tokenGap, 10)
  assert.deepEqual([main.time, main.activeTime, main.retainedMs, main.retainedActiveMs], [20, 50, 5000, 10000])
  assert.deepEqual([versus.faster, versus.slower, versus.dropBestMs], [250, 0, 2490])
  rows[0].control.emitted++
  assert.equal(read()[0].tests[0].matched, false)
})

test('preservation quantifies remaining loss risk, and alone shows no net benefit', () => {
  const { trials, read } = fixture(['H3'])
  const test = () => read()[0].tests[0]
  assert.equal(test().useful, false)
  assert.equal(test().main.lossUpper, 1 - (0.05 / 8) ** (1 / 250))
  const rows = trials[0].validation.short.rows
  rows[0].reference.status = 'wrong'
  assert.equal(test().useful, false)
  rows[0].control.status = 'wrong'
  assert.equal(test().useful, true)
  assert.equal(test().focus.eligible, 249)
  rows[1].candidate.status = 'wrong'
  assert.equal(test().main.lossUpper, null)
  for (const row of rows) row.reference.status = 'wrong'
  assert.equal(test().main.lossUpper, null)
  assert.equal(test().main.retainedMs, null)
})

test('nominal correction uses H16.3 on the same Original errors with no robustness verdict', () => {
  const item = fixture(['H29'], (arm, i) => i && arm !== 'H29' ? 'wrong' : 'correct').read()[0]
  assert.equal(item.control, 'H16.3')
  assert.equal(item.tests[0].focus.candidateOnly, 249)
  assert.equal(item.tests[0].versus.fixes, 249)
  assert.equal(item.recovery, null)
})
