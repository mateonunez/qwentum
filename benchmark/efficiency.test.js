import { createHash } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { totals, paired } from '../src/costMetrics.js'

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const d = read('../public/efficiency.json')
const high = read('../public/high.json')
const mock = (status) => ({ status, ms: 100, emitted: 10 })
test('completed gains, fixed errors, losses and replay overhead are separate', () => {
  const base = [mock('correct'), mock('wrong'), { ...mock('unfinished'), fallback: mock('correct') }]
  const edit = [mock('wrong'), mock('correct'), mock('correct')]
  const diff = paired(base, edit)
  assert.equal(diff.corrected, 1)
  assert.equal(diff.lost, 1)
  assert.equal(diff.delivered, 1)
  assert.equal(diff.ms, 0)
  assert.equal(diff.tokens, 0)
  const replay = paired(base, edit, true)
  assert.equal(replay.delivered, 0)
  assert.equal(replay.tokens, -10)
  assert.equal(replay.ms, -100)
  assert.equal(totals(base).delivered, 2)
  assert.equal(paired(base, edit.slice(0, 1)).n, 1)
})

test('all generated trials use matching banks, input lengths and budgets', () => {
  assert.equal(d.budget, 1024)
  for (const a of d.arms) {
    const first = d.arms.find((b) => b.split === a.split)
    assert.equal(a.prompt, first.prompt)
    assert.equal(a.keys, first.keys)
    assert.equal(a.n, first.n)
    if (a.split === 'dev') assert.equal(a.n, high.items.length)
    if (a.finished) assert.equal(a.rows.length, a.n)
    for (const [j, row] of a.rows.entries()) {
      assert.ok(row.emitted <= d.budget && row.emitted > 0 && row.ms > 0)
      assert.ok(['correct', 'wrong', 'unfinished', 'invalid'].includes(row.status))
      assert.equal(row.status === 'unfinished', !row.closed)
      assert.ok(row.reasoning <= row.emitted)
      assert.ok(!('tokens' in row) && !('output' in row))
      if (row.fallback) {
        assert.equal(row.status, 'unfinished')
        assert.ok(row.fallback.ms > 0 && row.fallback.emitted <= 16)
      }
      if (a.trace && row.finished) {
        assert.deepEqual(
          row.points.map((p) => p.t),
          [...new Set([0, 64, 128, 256, 512, 1024].map((t) => Math.min(t, row.end)))],
        )
        for (const p of row.points) assert.equal(p.margin, Math.min(...p.gaps))
      }
      if (a.config.matrix === first.config.matrix) {
        const ref = first.rows[j]
        assert.equal(row.otherSha256, ref.otherSha256)
        if (a.config.row !== first.config.row) {
          assert.notEqual(row.start.close, ref.start.close)
          const { close, opening, end } = ref.start
          const estimate = a.config.gain
            ? close * a.config.gain
            : close + a.config.a * (close - opening) + a.config.b * (end - opening)
          assert.ok(Math.abs(row.start.close - estimate) < 0.6)
        }
      }
    }
  }
})

test('new controls are disjoint, frozen, and integrity checked before evaluation', () => {
  const seen = new Set()
  for (const [split, plan] of Object.entries(d.plans ?? {})) {
    assert.deepEqual(plan, read('efficiency-plan-' + split + '.json'))
    const [start, stop] = split.split('-').map(Number)
    assert.equal(stop - start, plan.n)
    for (let i = start; i < stop; i++) {
      assert.ok(!seen.has(i))
      seen.add(i)
    }
    const group = d.arms.filter((a) => a.split === split)
    assert.equal(plan.arms[0].matrix, high.arms[0].sha256)
    if (d.status === 'complete') assert.equal(group.length, plan.arms.length)
    for (const [k, r] of group.entries()) {
      assert.equal(plan.prompt, r.prompt)
      assert.equal(plan.keys, r.keys)
      assert.deepEqual(plan.arms[k], r.config)
      assert.ok(Date.parse(r.started) >= Date.parse(plan.frozen))
      if (r.finished) assert.ok(r.rows.every((p) => p.closed || !!p.fallback))
    }
  }
})

test('saved efficiency audit matches the final evidence, including replays', () => {
  if (d.status !== 'complete') return
  const audit = read('efficiency-audit.json')
  const hash = createHash('sha256')
    .update(readFileSync(new URL('../public/efficiency.json', import.meta.url)))
    .digest('hex')
  assert.equal(audit.source, hash)
  for (const [split, rows] of Object.entries(audit.groups)) {
    const group = d.arms.filter((a) => a.split === split)
    assert.equal(rows.length, group.length)
    for (const [index, entry] of rows.entries()) {
      const a = group[index]
      assert.equal(entry.tag, a.tag)
      const metrics = totals(a.rows)
      for (const replay of [true, false]) {
        const v = replay ? entry.replay : entry.primary
        const pair = paired(group[0].rows, a.rows, replay)
        assert.equal(v.correct, replay ? metrics.delivered : metrics.correct)
        assert.equal(v.lost.length, pair.lost)
        assert.equal(v.fixed.length, pair.corrected)
        assert.equal(v.delivered.length, pair.delivered)
        assert.equal(v.tokens.total, metrics.emitted + (replay ? metrics.extraTokens : 0))
        assert.ok(Math.abs(v.seconds.total * 1000 - metrics.ms - (replay ? metrics.extraMs : 0)) < 1e-5)
      }
    }
  }
})
