import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routeFor } from '../routes.js'
import { jobs, seal, taskDraft } from './contracts.js'
import { defaultPanel, overviewReport, screeningLink, screeningRuns, sectionOf, sections } from './benchSections.js'
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import full from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }

test('Two workspaces preserve all historical GPQA bookmarks and the group and task links in both languages', () => {
  for (const language of ['en', 'it']) {
    const t = (it, en) => language === 'it' ? it : en
    const check = (page, area) => {
      const hash = 'home/' + page + '/' + language
      assert.equal(routeFor('#' + hash), hash)
      assert.equal(sectionOf(page), area)
    }
    for (const [area, page] of Object.entries(sections)) check(page, area)
    for (const suffix of ['128', 'terminal', 'deepswe', 'nl2repo']) check('ud-tasks-' + suffix, 'official')
    const choices = screeningRuns(t)
    assert.equal(choices.length, 6)
    for (const [page] of choices)
      for (const suite of [undefined, 'gpqa-short', 'gpqa-long'])
        check(screeningLink(page, suite), 'screening')
    assert.equal(screeningLink('ud-all','gpqa-long'), 'ud-all-long')
    assert.equal(screeningLink('ud-gpqa','gpqa-short'), 'gpqa-short')
  }
})

test('Future and prior GPQA never pool results or count an absent observation as a result', () => {
  const snapshot = { loaded: true, feed: null }
  const prepared = overviewReport(future, snapshot, true)
  assert.deepEqual(prepared.panels.map(r => [r.done, r.total]), [[0,77], [0,140]])
  assert.equal(prepared.total, 217)
  const paused = overviewReport(future, {loaded:true,feed:{digest:future.digest,state:'paused',rows:[]}}, true)
  assert.deepEqual(paused.panels.map(p => p.state), ['paused','pending'])
  assert.equal(overviewReport(full, snapshot, true).total, 248)
  for (const status of [{}, {error: true}, {loaded:true, feed:{ digest:full.digest, state:'running' }},
    {loaded:true, feed:{digest:future.digest,state:'stale'}}]) {
    const summary = overviewReport(future, status, true)
    assert.equal(summary.done, null)
    assert.ok(summary.panels.every(p => p.done === null))
    assert.equal(summary.active, false)
  }
  assert.equal(overviewReport(future, snapshot, false).state, 'preview')
  assert.equal(overviewReport(future, snapshot, false).done, null)
})

test('A graded cutoff counts toward progress. Paused and active trials keep their own state', async () => {
  const plan = await seal(taskDraft())
  const [a,b,current] = jobs(plan)
  const rows = [a,b].map(j=>({...j,end:'limit',reward:0}))
  const show = state => overviewReport(plan, {loaded:true,feed:{digest:plan.digest,rows,current,state}}, true)
  const r = show('paused')
  assert.equal(r.done, 2)
  assert.deepEqual(r.panels.map(p => p.score), [0,0,null])
  assert.deepEqual(show('stale').panels.map(p => p.score), [null,null,null])
  assert.deepEqual(r.panels.map(p => [p.done, p.state, p.limit]),
    [[1,'complete',true], [1,'complete',true], [0,'paused',false]])
  assert.equal(r.active, false)
  assert.equal(show('running').active, true)
  assert.equal(show('running').panels[2].state, 'running')
  for (const state of ['running', 'preparing', 'power']) {
    assert.equal(defaultPanel(state, 0), 'questions')
    assert.equal(defaultPanel(state, 2), 'questions')
  }
  assert.equal(defaultPanel('paused', 2), 'questions')
  assert.equal(defaultPanel('planned', 0), 'plan')
  assert.equal(defaultPanel('complete', 248), 'ranking')
})
