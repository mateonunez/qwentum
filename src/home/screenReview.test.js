import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import receipt from '../../benchmark/ud-selection-v2.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import { jobs } from './contracts.js'
import { previousScreen, futureScreen } from './screenReview.js'

const canonical = (v) =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, canonical(v[k])]),
        )
      : v

test('The aggregate decision is pinned by the next protocol, with no traces or question rows', () => {
  const { digest, ...fields } = receipt
  assert.equal(
    createHash('sha256')
      .update(JSON.stringify(canonical(fields)))
      .digest('hex'),
    future.sourceReceipt,
  )
  assert.equal(digest, future.sourceReceipt)
  assert.doesNotMatch(
    JSON.stringify(receipt),
    /prompt|answerKey|sequence|tokenIds|session|home|\.bench-cache/i,
  )
  const rows = previousScreen()
  assert.equal(rows.length, 7)
  assert.equal(rows.filter((r) => r.passed).length, 0)
  assert.deepEqual(
    rows.find((r) => r.id === 'H16.2').panels.map((p) => p.newWrong),
    [3, 5],
  )
  for (const change of [
    (r) => r.panels.H1.pop(),
    (r) => (r.panels.H2[1].newWrong = null),
    (r) => r.arms.push('H37'),
    (r) => (r.panels.H3[0].failed = []),
  ]) {
    const clone = structuredClone(receipt)
    change(clone)
    assert.equal(previousScreen(clone), null)
  }
})

function fixture(mask = false, fixes = false) {
  return {
    digest: future.digest,
    state: 'complete',
    rows: jobs(future).map((job) => {
      const target = ['E32', 'E33'].includes(job.id)
      const wrong = fixes && ['E39', 'E44'].includes(job.id)
      const invalid = target && (job.variant === 'H37' || (mask && job.variant === 'H37-M'))
      const gpqaStatus = invalid ? 'invalid' : wrong && job.variant === 'H37' ? 'wrong' : 'correct'
      return {
        ...job,
        gpqaStatus,
        end: invalid ? 'invalid' : 'submitted',
        reward: Number(gpqaStatus === 'correct'),
        generated: 325,
        reasoning: 310,
        active: 5,
        repeatScan: null,
        repeatTokens: 0,
        closes: invalid ? 2 : 1,
      }
    }),
  }
}
test('Masking and restoration are measured on the very same parent failures', () => {
  const [mask] = futureScreen(fixture())
  assert.equal(mask.outcome, 'hold')
  assert.equal(mask.masked, 2)
  assert.ok(mask.issues.includes('mask'))
  assert.equal(futureScreen(fixture(true))[0].outcome, 'format')
  const [okay, other] = futureScreen(fixture(true, true))
  assert.equal(okay.outcome, 'review')
  assert.equal(okay.losses, 0)
  assert.equal(other.outcome, 'hold')
  assert.equal(okay.promoted, undefined)
})
test('An approximate or interrupted comparison has no P112 verdict', () => {
  for (const change of [
    (r) => (r.state = 'paused'),
    (r) => (r.digest = 'wrong'),
    (r) => r.rows.shift(),
    (r) => r.rows.push(r.rows[0]),
    (r) => (r.rows[0].active = null),
    (r) => delete r.rows[0].repeatScan,
    (r) => (r.rows[1].closes = null),
    (r) => (r.rows[4].gpqaStatus = 'wrong'),
    (r) => (r.rows[1].repeatTokens = null),
    (r) => (r.rows[2].repeatScan = false),
  ]) {
    const sample = fixture(true, true)
    change(sample)
    assert.ok(futureScreen(sample).every((r) => r.outcome === 'pending' && r.fixed === undefined))
  }
})
test('A faster wrong answer and a loop both prevent a quality recommendation', () => {
  const sample = fixture(true, true)
  const r = sample.rows.find((row) => row.variant === 'H39' && row.suite === 'gpqa-short')
  r.reward = 0
  r.gpqaStatus = 'wrong'
  r.repeatScan = { length: 128, start: 1, period: 4 }
  const [result] = futureScreen(sample)
  assert.equal(result.outcome, 'hold')
  assert.deepEqual(result.issues, ['lost', 'errors', 'loop'])
  r.repeatScan = null
  r.repeatTokens = 256
  assert.ok(futureScreen(sample)[0].issues.includes('loop'))
})
