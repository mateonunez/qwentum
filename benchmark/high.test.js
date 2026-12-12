import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const file = (name) => readFileSync(new URL(name, import.meta.url))
const read = (name) => JSON.parse(file(name))
const report = read('../public/high.json')
const prior = read('margin-scores.json')
const diamond = read('gpqa-scores.json')
const detail = read('margin-detail.json')
const bounded = read('../public/bounded.json')

test('the six matched English prompts reuse 294 degrees and the original controls', () => {
  assert.equal(report.items.length, 6)
  assert.equal(new Set(report.items.map((r) => r.split + r.id)).size, 6)
  assert.equal(report.items.filter((i) => i.immediate[0]).length, 3)
  for (const item of report.items) {
    const ref = item.split === 'main' ? prior.runs.slice(3) : [diamond.runs[0], prior.runs[0]]
    assert.deepEqual(
      item.immediate,
      ref.map((r) => r.items[item.id - 1].correct),
    )
    assert.equal(item.input, ref[0].items[item.id - 1].input)
    assert.ok(item.input + report.budget <= report.context)
  }
  if (report.status === 'complete') assert.equal(report.arms.length, 2)
  report.arms.forEach((a, i) => {
    assert.equal(a.sha256, prior.runs[3 + i].sha256)
    if (a.finished || report.status === 'complete') assert.equal(a.samples.length, 12)
    a.samples.forEach((s, j) => {
      assert.equal(s.effort, j % 2 ? 'high' : 'off')
      assert.ok(s.elapsedMs > 0 && s.emitted > 0 && s.emitted <= (j % 2 ? report.budget : report.offBudget))
      assert.equal(s.state === 'letter', typeof s.correct === 'boolean')
      if (j % 2 === 0) {
        assert.equal(s.matchesPrior, true)
        assert.equal(s.immediate, report.items[j >> 1].immediate[i])
      }
      if (s.state === 'unfinished') {
        assert.equal(s.emitted, report.budget)
        assert.equal(s.correct, null)
      }
      assert.ok(!('tokens' in s) && !('output' in s))
    })
  })
})

test('bounded high uses the same prompts, weights and labels with a separate token cap', () => {
  assert.equal(bounded.budget, 1024)
  if (bounded.status === 'queued') return
  assert.equal(report.status, 'complete')
  assert.equal(bounded.source, createHash('sha256').update(file('../public/high.json')).digest('hex'))
  assert.equal(bounded.promptSha256, report.promptSha256)
  if (bounded.status === 'complete') assert.equal(bounded.arms.length, 2)
  bounded.arms.forEach((arm, k) => {
    assert.equal(arm.sha256, report.arms[k].sha256)
    if (arm.finished || bounded.status === 'complete') {
      assert.equal(arm.samples.length, report.items.length)
      assert.ok(!arm.pending)
    }
    arm.samples.forEach((s) => {
      assert.ok(s.reasoningTokens > 0 && s.reasoningTokens <= bounded.budget)
      assert.equal(s.natural, s.reasoningTokens < bounded.budget)
      assert.ok(s.generationMs > 0 && s.readoutMs > 0)
      assert.ok(Number.isFinite(s.margin) && s.margin !== 0)
      assert.equal(s.correct, s.margin > 0)
      assert.ok(!('tokens' in s) && !('output' in s))
    })
  })
})
test('margin detail reconciles the 250 previous prompts and all 155 errors', () => {
  assert.equal(detail.source, createHash('sha256').update(file('margin-scores.json')).digest('hex'))
  assert.equal(detail.diamondSource, createHash('sha256').update(file('gpqa-scores.json')).digest('hex'))
  assert.deepEqual(
    detail.panel.map(({ split, id, margins }) => ({ split, id, immediate: margins.map((v) => v > 0) })),
    report.items.map(({ split, id, immediate }) => ({ split, id, immediate })),
  )
  const items = prior.runs[3].items
  assert.equal(detail.errors, items.filter((r) => !r.correct).length)
  assert.equal(
    detail.labels.reduce((total, row) => total + row.n, 0),
    items.length,
  )
  assert.ok(detail.examples.every((v) => Math.sign(v.before) === Math.sign(v.after)))
})
