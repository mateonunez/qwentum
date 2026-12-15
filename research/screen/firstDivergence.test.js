import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { candidates, compareDivergence, readDivergence } from './firstDivergence.js'
import { divergenceTrial as trial } from './firstDivergenceProposal.js'
import report from './first-divergence-v1.json' with { type: 'json' }
import { futureLink, futureTrials } from './futureProposals.js'
import { example, nucleusWindow } from './nucleusWindow.js'
import { routeFor } from '../../src/routes.js'

const sha = (file) => createHash('sha256').update(readFileSync(new URL(file, import.meta.url))).digest('hex')
const compare = (arm, panel = 'all') => compareDivergence(report, arm, panel)

test('P119 pins the offline aggregate, exporter and registered bilingual routes', () => {
  assert.equal(sha('./first_divergence.py'), trial.implementation)
  assert.equal(sha('./first-divergence-v1.json'), trial.archive)
  assert.equal(futureTrials.find((p) => p.id === trial.id), trial)
  assert.equal(trial.revision, report.revision)
  assert.equal(trial.supported, false)
  assert.equal(trial.verdict, 'hold')
  for (const lang of ['en', 'it']) assert.equal(routeFor(futureLink('P119', lang)), 'lab/future/P119/' + lang)
  assert.doesNotMatch(JSON.stringify(report), /tokenIds|prompt|answerKey|sequenceHash|\.bench-cache|\/Users\//)
})

test('P119 preserves the outcome matrix, including a new wrong answer behind an unchanged total', () => {
  const { counts, original, edited, replay, controls } = compare('H16.3')
  assert.deepEqual(counts, { close: 13, continue: 18, keep: 0 })
  assert.deepEqual([original.correct, original.emitted, original.reasoning], [10, 64058, 63441])
  assert.deepEqual([edited.correct, edited.lost, edited.emitted], [14, 3, 14143])
  assert.deepEqual(replay, {
    correct: 15, wrong: 4, invalid: 3, unfinished: 9, emitted: 45286, reasoning: 44809,
    corrections: 1, recovered: 4, unfinishedToWrong: 1, lost: 0, newWrong: 1, newInvalid: 0, newUnfinished: 0,
  })
  assert.deepEqual([controls.panel.matched, controls.panel.affordable], [1151620, 38898015])
  assert.deepEqual(controls.timing, { total: 19200, noLoss: 19200, affordable: 12941, matched: 2662 })
  assert.equal(compare('H16.3', 'gpqa-short').replay.correct, 6)
  assert.equal(compare('H16.3', 'gpqa-long').replay.correct, 9)
  assert.equal(compare('H37').replay.lost, 1)
  assert.equal(compare('H16.2').edited.emitted, 22216)
})

test('the two panels add up for every policy and only the primary comparison has timing controls', () => {
  for (const arm of candidates) {
    const all = compare(arm)
    const short = compare(arm, 'gpqa-short')
    const long = compare(arm, 'gpqa-long')
    assert.deepEqual([short.n, long.n, all.n], [11, 20, 31])
    assert.equal(short.controls, null)
    assert.equal(long.controls, null)
    assert.equal(!!all.controls, arm === 'H16.3')
    for (const name of ['original', 'edited', 'replay']) {
      const row = all[name]
      for (const key of Object.keys(row)) assert.equal(row[key], short[name][key] + long[name][key])
      assert.equal(row.correct - all.original.correct, row.corrections + row.recovered - row.lost)
      assert.equal(row.correct + row.wrong + row.invalid + row.unfinished, all.n)
    }
  }
})

test('missing observations, impossible totals and unsupported native claims fail closed', () => {
  assert.equal(readDivergence(null), null)
  assert.equal(compare('H16'), null)
  assert.equal(compare('H37', 'missing'), null)
  for (const change of [
    (r) => { r.latency = 0 },
    (r) => { r.native = true },
    (r) => { r.plan = 'changed' },
    (r) => { delete r.panels['gpqa-long'].H37 },
    (r) => { delete r.panels['gpqa-short']['H16.2'].keep },
    (r) => { r.panels['gpqa-long']['H16.3'].continue.reasoning[0] = 0 },
    (r) => { r.panels['gpqa-short'].H29.close.transitions[3]++ },
    (r) => { r.controls.timing.affordable = 0 },
    (r) => { r.controls.timing.matched = r.controls.timing.total },
  ]) {
    const changed = structuredClone(report)
    change(changed)
    assert.equal(compareDivergence(changed, 'H16.3', 'all'), null)
  }
})

test('the same draw can select two ordinary tokens with zero retained CLOSE on both sides', () => {
  const base = example(0.01)
  const edit = example(2)
  assert.deepEqual([base.draw, edit.draw, base.selected, edit.selected], [0.61, 0.61, 'T1', 'T2'])
  assert.deepEqual([base.closeProbability, edit.closeProbability], [0, 0])
  assert.deepEqual([base.ordinary, edit.ordinary], [3, 4])
  assert.equal(example(edit.lower).extra, false)
  assert.equal(example(edit.lower + 0.00001).extra, true)
  assert.equal(example(3).extra, true)
  assert.ok(example(3.01).closeProbability > 0)
  assert.equal(example(3.01).risk, null)
  assert.ok(Math.abs(edit.risk - (60 + 85 + 96) / 96 * (3 / 99)) < 1e-12)
  assert.equal(example(NaN), null)
  for (const bad of [[], [3], [1, 2], [1, 0], [1, Infinity]]) assert.equal(nucleusWindow(bad, 1), null)
  for (const bad of [null, 0, '0.95', 1, NaN]) assert.equal(nucleusWindow([3, 2], 1, bad), null)
})

test('the analytic window agrees with an independent top-k and nucleus filter across ranks', () => {
  for (const decay of [0.24, 0.6, 1.4, 3.1, 10.1, 1000]) {
    const weights = Array.from({length: 20}, (_, i) => Math.exp(-i / decay))
    for (const p of [0.8, 0.9, 0.95, 0.975, 0.99]) {
      for (const close of [0, ...weights, ...weights.map(x => x * 1.04), 50]) {
        const predicted = nucleusWindow(weights, close, p)
        const all = [...weights, close].map((w, index) => ({w, closing: index === weights.length}))
        const top = all.sort((a, b) => b.w - a.w).slice(0, weights.length)
        const cutoff = p * top.reduce((a, row) => a + row.w, 0)
        let retained = 0, ordinary = 0, stop = 0
        for (const row of top) {
          retained += row.w
          if (row.closing) stop = row.w
          else ordinary++
          if (retained >= cutoff) break
        }
        assert.equal(predicted.ordinary, ordinary)
        assert.ok(Math.abs(predicted.denominator - retained) < 1e-12)
        assert.ok(Math.abs(predicted.closeProbability - stop / retained) < 1e-12)
        assert.equal(predicted.extra, !stop && ordinary > predicted.n)
      }
    }
  }
})
