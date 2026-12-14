import test from 'node:test'
import assert from 'node:assert/strict'
import { evidence, json } from '../../scripts/evidence.mjs'
import { supplements } from '../../scripts/lab-supplements.mjs'
import { ceiling } from '../../research/screen/proposals.js'
import { futureTrials } from '../../research/screen/futureProposals.js'
import {
  proposal,
  validateProposal,
  editorValues,
  parseProposal,
  ref,
  readDrafts,
  draftKey,
} from '../home/intake.js'
import { searchRecords } from '../library/records.js'
import { routeFor } from '../routes.js'
import { labLink, projection, validLab } from './contract.js'
import { replay, reportPath, recordsForLab, screeningRecords, visual, lanes } from './replay.js'

const catalog = json('public/docs/catalog.json')
const records = recordsForLab(catalog.records, [])
const get = (id) => records.find((r) => r.id === id)
const original = get('Original')
const form = {
  ...editorValues(),
  en: 'Study',
  it: 'Studio',
  mechanism: 'Stop sooner.',
  control: 'Fixed stop.',
  criterion: 'Reduce output.',
  falsifier: 'Lost answer.',
  metric: 'emitted',
  baseline: '1000',
  prediction: '850',
  threshold: '900',
}

test('All catalog records have stable bilingual Lab links and a supported evidence view', () => {
  assert.equal(new Set(records.map((r) => r.id)).size, catalog.records.length)
  for (const r of records) {
    for (const lang of ['en', 'it']) {
      assert.equal(routeFor(labLink(r.id, lang)), 'lab/view/' + r.id + '/' + lang)
    }
    const view = visual(r)
    if (view === 'future') {
      const match = futureTrials.find((p) => p.id === r.id)
      assert.equal(match.revision, r.screen.revision)
      assert.equal(match.family, r.screen.family)
    } else if (view === 'ceiling') {
      assert.equal(ceiling(r.screen.category, r.screen.verificationCost), r.screen.upperPct)
    } else if (view === 'protocol') {
      assert.ok(!r.runs && !lanes.some((lane) => r.panels?.[lane]?.digest))
      assert.ok(r.summary.en && r.summary.it)
    } else assert.ok(['paired', 'study', 'region'].includes(view))
  }
  assert.equal(visual(get('R5')), 'protocol')
  assert.equal(visual(get('R104')), 'study')
  assert.equal(visual(get('P086')), 'region')
  assert.equal(visual(get('P115')), 'future')
  assert.equal(routeFor('#lab/weights/it'), 'lab/weights/it')
  for (const [id, settings] of [
    ['H37', ['long', 'H18+', 'reasoning', 'E32']],
    ['P086', ['omit', 2]],
    ['P001', ['cost', 70782]],
    ['P-local-12345678.v1', ['coverage', 45]],
  ]) {
    assert.equal(routeFor(labLink(id, 'en', settings)), ['lab', 'view', id, ...settings, 'en'].join('/'))
  }
  assert.equal(routeFor('#lab/view/H37/../../file/en'), 'ultima/live/en')
})

test('All complete short and long pairs reproduce the source totals, order and grade changes', async () => {
  const sources = new Map()
  const load = (path) => {
    if (!sources.has(path)) sources.set(path, json('public' + path))
    return sources.get(path)
  }
  const { panels, scores } = evidence()
  assert.deepEqual(panels, catalog.panels)
  assert.deepEqual(supplements(), json('src/lab/supplements.json'))
  for (const [id, byLane] of Object.entries(scores)) {
    for (const [lane, score] of Object.entries(byLane)) {
      if (!score.digest) continue
      const record = get(id)
      assert.equal(visual(record), 'paired')
      const control = id === 'Original' ? get('H31') : original
      const data = await replay(record, control, lane, panels[lane], load)
      assert.equal(data.correct, score.correct, id + lane)
      assert.equal(data.prior, scores[control.id][lane].correct)
      assert.equal(data.correct - data.prior, data.corrections + data.recovered - data.lost)
      for (const field of ['corrections', 'recovered', 'lost'])
        assert.equal(data[field], score.paired[control.id][field])
      for (const field of ['reasoning', 'emitted'])
        assert.equal(
          data.rows.reduce((sum, row) => sum + row.candidate[field], 0),
          score[field],
        )
    }
  }
  assert.equal(get('H38.2').panels.long.supplement, true)
  assert.equal(catalog.records.find((r) => r.id === 'H38.2').panels?.long?.digest, undefined)
})

test('No chart silently pairs reordered, corrupt, missing or ambiguous receipts', async () => {
  const r = get('H37')
  const spec = catalog.panels.long
  const run = (change) =>
    replay(r, original, 'long', spec, (path) => {
      const report = json('public' + path)
      if (path === reportPath(r.panels.long)) {
        const panel = report.panels.find((p) => p.budget === spec.budget)
        change(
          panel,
          panel.arms.find((arm) => arm.name === r.id),
        )
      }
      return report
    })
  await assert.rejects(
    run((p) => p.ids.reverse()),
    /order/,
  )
  await assert.rejects(
    run((p, a) => a.rows[1].reasoning--),
    /digest|incomplete/,
  )
  await assert.rejects(
    run((p, a) => {
      a.rows[0] = null
    }),
    /incomplete/,
  )
  await assert.rejects(
    run((p, a) => p.arms.push(a)),
    /incomplete/,
  )
  assert.throws(() => reportPath({ source: 'public/../private.json' }), /source/)
  const normal = await replay(r, original, 'short', catalog.panels.short, (path) => json('public' + path))
  assert.equal(normal.timed, false)
  const e30 = normal.rows.find((q) => q.id === 'E30')
  assert.deepEqual(
    [e30.original.status, e30.candidate.status, e30.candidate.reasoning - e30.original.reasoning],
    ['unfinished', 'correct', -787],
  )
})

test('Local Lab contracts round-trip across revisions, preserving v1 records, old drafts and benchmark proposals', () => {
  const item = proposal('hypothesis', form)
  assert.equal(item.version, 2)
  assert.deepEqual(projection(item.lab, 50), { value: 925, pass: false })
  assert.deepEqual(projection(item.lab, 100), { value: 850, pass: true })
  assert.deepEqual(
    projection({ ...item.lab, metric: 'accuracy', baseline: 70, prediction: 80, threshold: 75 }, 50),
    { value: 75, pass: true },
  )
  const copy = parseProposal(JSON.stringify(item))
  assert.deepEqual(copy, item)
  const revision = proposal('hypothesis', editorValues(copy), copy)
  assert.deepEqual(revision.lab, item.lab)
  assert.equal(revision.parents[0], ref(copy))
  const { lab, ...prior } = item
  const legacy = validateProposal({ ...prior, version: 1 })
  const next = proposal('hypothesis', editorValues(legacy), legacy)
  assert.deepEqual(next.lab, { version: 1, view: 'protocol' })
  const bench = proposal('benchmark', { ...form, source: 'sample' })
  assert.equal(bench.version, 1)
  assert.ok(!('lab' in bench))
  const local = recordsForLab([], [legacy, revision, bench])
  assert.deepEqual(local.map(visual), ['protocol', 'coverage'])
  assert.equal(searchRecords(local, ref(revision))[0].id, ref(revision))
  const { metric, baseline, prediction, threshold, ...old } = form
  const drafts = readDrafts({
    length: 1,
    key: () => draftKey('hypothesis'),
    getItem: () => JSON.stringify(old),
  })
  assert.equal(drafts[0].values.metric, 'protocol')
  assert.equal(drafts[0].values.mechanism, form.mechanism)
})

test('Malformed or executable Lab settings cannot enter a proposal', () => {
  const item = proposal('hypothesis', form)
  for (const patch of [
    { metric: 'wrong' },
    { version: 2 },
    { threshold: null },
    { view: 'execute' },
    { baseline: -1 },
    { metric: 'accuracy' },
    { prediction: Infinity },
    { run: true },
    { source: 'file:///models' },
  ]) {
    assert.throws(() => validateProposal({ ...item, lab: { ...item.lab, ...patch } }), /lab/)
  }
  assert.equal(validLab({ version: 1, view: 'protocol', script: 'x' }), false)
  assert.throws(() => validateProposal({ ...item, version: 1 }), /invalid/)
  assert.throws(() => proposal('hypothesis', { ...form, threshold: '' }), /lab/)
  assert.throws(() => projection(item.lab, 101), /lab/)
})

test('The region replay reproduces every archived total from its traces', () => {
  const { perTrace, total } = json('research/screen/regret-result.json')
  for (const key of ['informative', 'activeMidpoint', 'activeRobust'])
    assert.equal(
      perTrace.reduce((n, r) => n + r[key], 0),
      total[key],
    )
})

test('Old screening drafts get a diagram without interpreting arbitrary register data', () => {
  const entry = {
    id: 'D001',
    parent: 'P028',
    title: 'Small cell',
    stage: 'proposal',
    mechanism: 'Restrict',
    reference: 'Original',
    control: 'Whole atlas',
    prediction: 'Less work',
    falsifier: 'Any loss',
    run: 'ignored',
  }
  const { records, invalid } = screeningRecords({ getItem: () => JSON.stringify([null, entry, entry]) })
  assert.equal(invalid, 2)
  assert.equal(records.length, 1)
  assert.equal(visual(records[0]), 'protocol')
  assert.equal(records[0].criterion, entry.prediction)
  assert.equal('run' in records[0], false)
  assert.equal(routeFor('#home/screen/D001/en'), 'home/screen/D001/en')
  assert.equal(routeFor(labLink('D001', 'it', ['step', 2])), 'lab/view/D001/step/2/it')
  assert.deepEqual(screeningRecords({ getItem: () => '{' }), { records: [], invalid: 1 })
})
