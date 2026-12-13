import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { routingAudit } from '../src/diagnosticStats.js'
import { routeFor } from '../src/routes.js'

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)))

test('diagnostics can be opened directly in either language', () => {
  assert.equal(routeFor('#ultima/diagnostics'), 'ultima/diagnostics/en')
  for (const language of ['it', 'en']) {
    const route = 'ultima/diagnostics/' + language
    assert.equal(routeFor('#' + route), route)
    assert.equal(routeFor('#benchmark/' + route), route)
  }
})

test('source imports are unambiguous on case-insensitive macOS volumes', () => {
  const seen = new Map()
  for (const file of readdirSync(new URL('../src/', import.meta.url))) {
    if (!/\.jsx?$/i.test(file)) continue
    const stem = file.toLowerCase().replace(/\.jsx?$/, '')
    assert.ok(!seen.has(stem), file + ' conflicts with ' + seen.get(stem))
    seen.set(stem, file)
  }
})

test('development forecasts remain separate from the 31 live configurations', () => {
  const report = read('ultima-diagnostics-v1.json')
  const plan = read('unified-plan.json')
  assert.equal(report.plan, read('unified-catalog.json').plan)
  assert.equal(plan.arms.length, 31)
  assert.ok(plan.arms.includes('H7.2') && plan.arms.includes('H7.2-D66'))
  assert.ok(!plan.arms.includes('H7.3'))
  assert.deepEqual(report.fixed, plan.development.forced)
  assert.equal(report.h72.positive, 37)
  assert.equal(report.h72.unitMargin, 26)
  assert.deepEqual(report.h72.first, [13, 47, 1, 28, 18, 23])
  assert.deepEqual(report.h73.first, report.targets)
  assert.equal(report.h73.heldOut.length, report.questions.length)
  assert.ok(report.h73.heldOut.every((t, i) => t !== report.targets[i]))
  assert.equal(report.h73.positive, report.h73.constraints)
  assert.ok(report.h73.minimum > 1 && report.h73.minimum < report.h73.epsilon)
  assert.deepEqual(report.h11.lowTimes, Array(6).fill(80))
  assert.deepEqual([report.equalWindows.highCorrect, report.equalWindows.lowCorrect], [3, 3])
  assert.deepEqual([report.spectra.coherent.period, report.spectra.power.period], [44, 95])
})

test('H10 routing includes unpaired decisions, while outcomes use matching H1 rows', () => {
  const good = { status: 'correct', sequence: 'a' }
  const bad = { status: 'wrong', sequence: 'b' }
  const h10 = {
    name: 'H10',
    rows: [
      { ...good, selected: 1 },
      { ...bad, selected: 2 },
      null,
      { ...good, selected: 2 },
      { ...bad, selected: 1 },
    ],
  }
  const h1 = { name: 'H1', rows: [good, good, good, bad, null] }
  assert.deepEqual(routingAudit({ arms: [h10, h1] }), {
    h1: 2, h2: 2, paired: 3, gains: 1, losses: 1, same: 1,
  })
  assert.deepEqual(routingAudit({ arms: [h10] }), {
    h1: 2, h2: 2, paired: 0, gains: 0, losses: 0, same: 0,
  })
})
