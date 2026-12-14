import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { closeAudit, development, donors, replay, summary, unitSketch } from './phaseMemory.js'
import { phaseTrials } from './phaseProposals.js'
import report from './phase-memory-v1.json' with { type: 'json' }
import blocks from './blocks-result.json' with { type: 'json' }
import stop from './stop-result.json' with { type: 'json' }
import registry from '../../benchmark/bench-registry-v1.json' with { type: 'json' }
import catalog from '../../public/docs/catalog.json' with { type: 'json' }
import { proposalSeed } from '../../src/science/research.js'
import { editorValues, proposal } from '../../src/home/intake.js'

const hash = (file) => createHash('sha256').update(readFileSync(new URL(file, import.meta.url))).digest('hex')

test('P112 reproduces grouped GPQA counts, with the absent Long arm kept missing', () => {
  const panels = JSON.parse(execFileSync(process.execPath, ['research/watch.mjs', '--panels'], {
    cwd: new URL('../../', import.meta.url), maxBuffer: 16 * 1024 ** 2,
  }))
  assert.equal(report.registry, hash('../../benchmark/bench-registry-v1.json'))
  for (const p of panels) assert.deepEqual(closeAudit(p, registry.rotation), report.close[p.name])
  assert.deepEqual(report.close.long.missing, ['H25.3-L'])
  assert.deepEqual(report.close.long.collisions, [{ id: 91, reasoning: 114, count: 5 }])
  const p = panels[0]
  p.arms.find((arm) => arm.name === 'Original').rows[0] = null
  assert.throws(() => closeAudit(p, registry.rotation), /Incomplete/)
})

test('verified history only, with distinct text and geometric tie-breaks', () => {
  const a = unitSketch(Array(64).fill(1))
  const b = a.map((v) => -v)
  const x = [1,2,3,7,1,2,3,8,1,2,3]
  const states = x.map((_, i) => i === 6 ? b : a)
  const offer = donors(x, states)
  assert.equal(offer.text.j, 6)
  assert.equal(offer.compact.j, 2)
  assert.deepEqual(offer.text.draft, [8,1,2,3])
  assert.deepEqual(donors([1,1], [a,a]).text.draft, [1])
  assert.equal(donors([1,2], [a,b]), null)
  assert.throws(() => unitSketch(Array(64).fill(0)))
  assert.throws(() => replay(x, [a]))
  const repeated = [1,2,3,4,1,2,3,4,1,2,3,4]
  const out = replay(repeated, repeated.map(() => a))
  assert.deepEqual(out.text, { checks: 1, accepted: 4 })
  // The ideal selector may also check at depths below three. At t=4 it can
  // accept four, then two at t=9. Six accepted tokens less two checks.
  assert.equal(summary([out]).ceiling, 4)
  assert.throws(() => summary([out], 0.75))
  assert.throws(() => summary([]))
  assert.deepEqual(development([{ x, h: states }], [null]).censored, [1])
  assert.throws(() => development([{ x, h: states }], [99]))
})

test('phase screen preserves control receipts and recomputes both prices and omissions', () => {
  assert.equal(report.implementation, hash('phaseMemory.js'))
  assert.equal(report.stops, hash('stop-result.json'))
  assert.equal(report.archive, blocks.archive)
  assert.equal(report.archive, stop.archive)
  assert.equal(stop.rows.H37, registry.arms.H37)
  assert.equal(report.all.length, 6)
  assert.deepEqual(report.censored, [6])
  for (const { group, tokens, text } of report.all) {
    const control = blocks.policies.suffix.perTrace[group - 1]
    assert.equal(tokens, 512)
    assert.deepEqual(text, { checks: control.attempts, accepted: control.accepted })
  }
  for (const g of report.capped) assert.equal(g.tokens, stop.perTrace[g.group - 1].steps[2] + 1)
  const stats = summary(report.capped)
  assert.deepEqual([stats.tokens, stats.text, stats.compact, stats.ceiling, stats.lexical], [1317,109,107,232,232])
  assert.equal(stats.upperPct.toFixed(2), '10.18')
  const worst = (price) => Math.min(...report.capped.map((g) =>
    summary(report.capped.filter((v) => g !== v), price).upperPct))
  assert.equal(worst(1).toFixed(2), '8.19')
  assert.equal(worst(0.5).toFixed(2), '10.96')
})

test('all four proposals reach Home as editable bilingual drafts without execution settings', () => {
  for (const p of phaseTrials) {
    assert.equal(registry.arms[p.id], undefined)
    const r = catalog.records.find((row) => row.id === p.id)
    assert.equal(r.screen.family, report.family)
    for (const lang of ['en', 'it']) {
      const draft = proposal('hypothesis', editorValues(null, proposalSeed(r, lang)))
      assert.equal(draft.stage, 'proposal')
      assert.deepEqual(draft.parents, [p.revision])
      assert.equal(draft.source, p.source)
      assert.equal(draft.criterion, r.screen.prediction[lang])
      assert.equal(draft.control, r.screen.control[lang])
      assert.equal(draft.falsifier, r.test[lang])
      assert.equal(draft.reference, r.screen.reference)
      assert.ok(!('digest' in draft || 'variants' in draft))
    }
  }
})
