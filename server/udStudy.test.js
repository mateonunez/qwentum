import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { checkedOverview, checkedDiagnostics } from './udStudy.js'
import plan from '../benchmark/ud-replay-v1.json' with { type: 'json' }

function fixture(change = {}) {
  const summary = {
    graded: false, parent: plan.parent, positions: 3078, probes: 252, protocol: 'a'.repeat(64),
    recall: { n: 6, recalled: 3, top1: 2, top2: 5 },
    rows: [{ earlyPpm: 120, entered: 0, id: 'Original', kind: 'row', removed: 0, same: null, support: 5, ...change }],
    schema: plan.id, source: 'b'.repeat(64),
  }
  return { summary, digest: createHash('sha256').update(JSON.stringify(summary)).digest('hex') }
}

test('Serve only checked development aggregates, with no cross-panel claims', () => {
  const record = fixture()
  assert.equal(checkedOverview(record).rows[0].support, 5)
  assert.throws(() => checkedOverview(fixture({ id: 'Not registered' })))
  assert.throws(() => checkedOverview(fixture({ entered: 4 })))
  assert.throws(() => checkedOverview(fixture({ earlyPpm: -2 })))
  record.summary.positions++
  assert.throws(() => checkedOverview(record))
})

test('Extra diagnostics retain only counts, never labels, traces or cross-version data', () => {
  const rows = Object.fromEntries(['H33-Top2','H33.1','H33.3','H33.4','H36'].map((arm) =>
    [arm, { exposedCorrect: 1, proposed: 2, reachableWrong: 1 }]))
  const summaries = ['gpqa-short', 'gpqa-long'].map((suite, i) => ({
    arm: 'Original', graded: i ? 20 : 11, invalid: 1,
    invalidLead: { conflicting: 0, correct: 1, unknown: 0, wrong: 0 },
    secret: 'private', strictCorrect: 3, suite,
  }))
  const summary = {
    choices: { gradesChanged: false, rows: summaries, schema: 'ud-choice-v1' },
    development: 'd'.repeat(64), parent: plan.parent, schema: 'ud-diagnostics-v1',
    selectors: { eligible: 30, positions: 36, rows, triggers: 3 },
  }
  const validate = (id = summary.development) => checkedDiagnostics({
    summary, digest: createHash('sha256').update(JSON.stringify(summary)).digest('hex'),
  }, id)
  const data = validate()
  assert.equal(data.answers[0].correct, 1)
  assert.ok(!JSON.stringify(data).includes('private'))
  assert.throws(() => validate('different'))
  summary.selectors.triggers = 1
  assert.throws(() => validate())
  summary.selectors.triggers = 3
  summaries[0].invalidLead.conflicting = 1
  assert.throws(() => validate())
})
