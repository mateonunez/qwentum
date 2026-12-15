import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { analyze, compareEdges, readStudy, summarize } from './firstPassage.js'
import { passageTrial } from './firstPassageProposal.js'
import plan from '../../benchmark/first-passage-v1.json' with { type: 'json' }
import report from './first-passage-susceptibility-v1.json' with { type: 'json' }

function pinned(path, digest) {
  const blob = readFileSync(new URL('../../' + path, import.meta.url))
  assert.equal(createHash('sha256').update(blob).digest('hex'), digest, path)
  return blob
}

test('P116 pins the protocol and all thirteen matching strict anchor grades', () => {
  pinned('benchmark/first_passage.py', report.implementation)
  pinned('benchmark/first-passage-v1.json', report.plan)
  pinned('research/screen/' + plan.family + '.json', passageTrial.archive)
  const panels = Object.entries(plan.sources).flatMap(([path, hash]) => JSON.parse(pinned(path, hash)).panels ?? [])
  const { groups } = analyze(report)
  const { short, long } = analyze(report).lanes
  assert.deepEqual([short.flips, short.pairs, short.informative, short.scores.chi], [0, 1, 0, null])
  assert.deepEqual([long.flips, long.pairs, long.excluded, long.informative, long.decision], [3, 10, 2, 2, 'sparse'])
  assert.deepEqual(long.scores, { chi: 0.75, motion: 1, inverseGap: 0.75, constant: 0.5 })
  assert.deepEqual(groups.flatMap(g => g.edges.filter(e => e.flip).map(e => [g.question, e.t])),
    [[44, 791], [49, 242], [94, 408]])
  assert.equal(groups.length, 6)
  assert.equal(report.points.filter(r => r.anchor).length, 13)
  assert.equal(report.points.filter(r => !r.anchor).length, 6)
  assert.equal(report.points.reduce((n, r) => n + r.t, 0), 8427)
  assert.equal(report.engine, JSON.parse(readFileSync(new URL('../../public/benchmark-en.json', import.meta.url))).engineSha256)
  for (const { question, lane, points } of groups) {
    for (const r of points) {
      if (!r.anchor) continue
      const matches = panels.filter(p => p.ids.includes(question) && p.budget === (lane === 'short' ? 1024 : 4096))
        .flatMap(p => p.arms.filter(a => a.name === r.anchor).map(a => a.rows[p.ids.indexOf(question)]))
      assert.equal(matches.length, 1)
      const [a] = matches
      assert.deepEqual([r.status, r.emitted, r.t], [a.status, a.emitted, a.reasoning])
    }
  }
  assert.equal(passageTrial.supported, false)
  assert.doesNotMatch(JSON.stringify(report), /"((sequence|prompt|answer|ids|choice|key|logits|text))":|\/Users\//)
})

test('incomplete records, inconsistent features and reordering fail closed', () => {
  for (const edit of [
    r => r.points.pop(),
    r => { r.points[0].motion = null },
    r => { r.points[0].chi += 1 },
    r => { r.points[0].anchor = null },
    r => { r.points[0].status = 'missing' },
    r => { r.points[0].question = 999 },
    r => { r.calls++ },
    r => r.points.reverse(),
  ]) {
    const broken = structuredClone(report)
    edit(broken)
    assert.throws(() => analyze(broken), /P116/)
    assert.equal(readStudy(broken), null)
  }
})

test('only the left signal forecasts a valid adjacent flip and equal scores share credit', () => {
  const point = (t, status, chi) => ({ t, status, chi, gap: 1, motion: 1 })
  const a = point(7, 'correct', 3)
  const b = point(8, 'wrong', 1)
  const c = point(9, 'wrong', 100)
  const group = compareEdges([a, b, c])
  assert.deepEqual(group.scores, { chi: 1, motion: 0.5, inverseGap: 0.5, constant: 0.5 })
  assert.equal(compareEdges([a, c]).edges.length, 0)
  assert.equal(compareEdges([a, b]).scores.chi, null)
  for (const status of ['invalid', 'unfinished']) {
    assert.equal(compareEdges([a, { ...b, status }, c]).edges.length, 0)
  }
  const fixture = () => ({ ...group, points: [a, b, c] })
  assert.equal(summarize([fixture(), fixture()]).decision, 'sparse')
  assert.equal(summarize([fixture(), fixture(), fixture()]).decision, 'retest')
  const weak = { ...fixture(), scores: { ...group.scores, chi: 0 } }
  assert.equal(summarize([fixture(), fixture(), weak]).decision, 'drop')
})
