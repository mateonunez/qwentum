import test from 'node:test'
import assert from 'node:assert/strict'
import { changes, savings, stopSegments } from './futurePlane.js'
import { routeFor } from './routes.js'
import data from '../research/screen/future-weights-v1.json' with { type: 'json' }
import stress from '../research/screen/future-refit-v2.json' with { type: 'json' }
import { futureTrials, futureLink } from '../research/screen/futureProposals.js'
import { decision, proposals } from '../research/screen/proposals.js'

test('Future Lab routes resolve to development cards and never to native trials', () => {
  assert.equal(routeFor('#lab/future/it'), 'lab/future/P102/it')
  assert.equal(routeFor('#lab/en'), 'lab/en')
  for (const p of futureTrials) {
    for (const lang of ['en', 'it']) {
      const link = futureLink(p.id, lang)
      assert.equal(routeFor(link), link.slice(1))
    }
    assert.equal(proposals.filter((q) => q.id === p.id).length, 1)
    assert.equal(p.supported, false)
    assert.equal(p.split, 'development')
    assert.equal(decision(p.kind), 'offline')
    assert.ok(p.parents.length)
    for (const k of ['title', 'how', 'prediction', 'test', 'control', 'finding', 'reopen']) {
      assert.ok(p[k].every((x) => x.trim()))
      assert.notEqual(p[k][0], p[k][1])
    }
  }
})

test('The continuous plane covers every mixture without inventing steps for open paths', () => {
  for (const trace of data.P102.traces) {
    const segments = stopSegments(trace)
    assert.equal(segments[0].from, 0)
    assert.equal(segments.at(-1).to, 1)
    assert.equal(trace.q8.length, 101)
    assert.equal(trace.linear.length, 101)
    for (const [i, t] of trace.linear.entries()) {
      const s = segments.find((z) => z.to >= i / 100 && z.from <= i / 100)
      assert.equal(s.step, t)
    }
    assert.ok(
      Math.abs(segments.filter((x) => x.step === null).reduce((a, b) => a + b.to - b.from, 0) - trace.open) <
        1e-10,
    )
  }
  const second = data.P102.traces[1]
  assert.equal(second.linear[48], 256)
  assert.equal(second.q8[48], null)
  assert.equal(second.linear[50], null)
})

test('Each ablation compares exact first stops including open paths', () => {
  const target = data.P102.h37
  assert.equal(changes(target, []), null)
  assert.equal(changes(target, data.P102.repaired), 1)
  assert.equal(changes(target, data.P103.removed), 2)
  assert.ok(data.P103.stress.every((x) => changes(target, x) === 6))
  assert.ok(stress.folds.every((f) => f.trainingMatches))
  assert.equal(
    changes(
      target,
      stress.folds.map((f) => f.steps[2]),
    ),
    0,
  )
  assert.deepEqual(
    stress.folds.filter((f) => !f.parentScaleCheck).map((f) => f.excluded),
    [4, 6],
  )
})

test('Charging for unsuccessful checks reverses the relative advantage', () => {
  const { policies: p, tokens } = data.P101
  const gap = (cost) => savings(p.row, cost, tokens) - savings(p.text, cost, tokens)
  assert.ok(gap(0) > 0 && gap(1) < 0)
  assert.ok(Math.abs(gap(56 / 87)) < 1e-9)
  assert.equal(savings(p.row, 1, tokens).toFixed(2), '4.36')
  assert.equal(savings(p.text, 1, tokens).toFixed(2), '5.37')
})
