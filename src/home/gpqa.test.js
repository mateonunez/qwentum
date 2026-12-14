import assert from 'node:assert/strict'
import test from 'node:test'
import { screeningIndex } from '../../scripts/gpqa-screen.mjs'
import { json } from '../../scripts/evidence.mjs'
import index from './gpqaIndex.json' with { type: 'json' }
import { proposal, ref } from './intake.js'
import { createHash } from 'node:crypto'
import { sealCampaign } from './campaign.js'
import {
  archiveUrl,
  checkFresh,
  compare,
  filterRows,
  inspect,
  lanes,
  localCandidates,
  minimumSigns,
  readSelection,
  screenRows,
  size,
  validationDraft,
} from './gpqa.js'
import { discoveryDraft, inspectFile, scoreDiscovery } from './gpqaTrial.js'

const catalog = json('public/docs/catalog.json').records
const rows = screenRows(catalog, [], 'Original')
const row = (id) => rows.find((r) => r.id === id)
const selected = [row('H29')]
const hash = (n) => String(n).padStart(64, '0')
test('GPQA projection matches archived panel identities, ordered statuses, costs and digests', () => {
  assert.deepEqual(index, screeningIndex())
  assert.deepEqual(lanes.map(size), [67, 43])
  assert.deepEqual(
    lanes.map((l) => index.panels[l].n),
    [11, 20],
  )
  for (const baseline of ['Original', 'H16.3']) {
    for (const id of Object.keys(index.records)) {
      assert.ok(row(id))
      for (const lane of lanes) {
        const report = compare(id, lane, baseline)
        if (!index.records[id][lane]) {
          assert.equal(report, null)
          continue
        }
        const { n, correct, wrong, invalid, unfinished, moves, delta } = report
        assert.equal(correct + wrong + invalid + unfinished, n)
        assert.equal(delta, moves.fixes.length + moves.recovered.length - moves.lost.length)
        assert.ok(report.activeMs > 0 && report.emitted >= report.reasoning)
      }
    }
  }
})
test('H37 distinguishes recovery from correction and collateral changes under both baselines', () => {
  const r = compare('H37', 'long')
  assert.deepEqual([r.correct, r.before, r.priorWrong, r.priorIncomplete], [6, 0, 1, 19])
  assert.equal(r.headroom, 30)
  assert.deepEqual(
    [r.moves.fixes.length, r.moves.recovered.length, r.moves.newWrong.length, r.moves.newInvalid.length],
    [0, 6, 10, 2],
  )
  const other = compare('H37', 'long', 'H16.3')
  assert.deepEqual(other.moves.fixes, ['E82'])
  assert.deepEqual(other.moves.recovered, ['E91'])
  assert.deepEqual(other.moves.lost, ['E49'])
  assert.equal(other.delta, 1)
  assert.equal(compare('H37', 'short').correct, 7)
  assert.ok(compare('Original', 'long', 'H16.3').headroom < 0)
})
test('No Long score for a Short-only edit, no backfilled measures for proposals', () => {
  assert.equal(inspect('H25.3-L').long, null)
  assert.equal(row('P001').measured, false)
  assert.equal(row('H33.1').registered, false)
  assert.equal(filterRows(rows, 'missing', '', []).length, 24)
  assert.equal(filterRows(rows, 'registry', '', []).length, 10)
  assert.equal(filterRows(rows, 'fixes', '', []).length, 0)
  assert.ok(filterRows(screenRows(catalog, [], 'H16.3'), 'fixes', '', []).some((r) => r.id === 'H37'))
  assert.deepEqual(
    filterRows(rows, 'both', ' h31 ', []).map((r) => r.id),
    ['H31'],
  )
  assert.equal(filterRows(rows, 'picked', '', ['P001'])[0].id, 'P001')
  assert.equal(archiveUrl('H31.4', row('H31.4').long, 'E44', 'it'), '#home/v2-long/E44/H31.4/it')
  assert.equal(archiveUrl('347°', row('347°').short, 'E30', 'en'), '#home/short/E30/347%C2%B0/en')
})
test('Only valid, unique selections persist and broken storage stays recoverable', () => {
  const data = { ids: ['H37', 'H31.4'], goal: 'quality', baseline: 'H16.3' }
  const read = (fields) => readSelection({ getItem: () => JSON.stringify({ ...data, ...fields }) })
  assert.deepEqual(read({}), data)
  for (const invalid of [
    { goal: 'rank' },
    { baseline: 'H37' },
    { ids: ['Original'] },
    { ids: ['H37', 'H37'] },
    { ids: [{}] },
  ])
    assert.equal(read(invalid), null)
  assert.equal(
    readSelection({
      getItem() {
        throw Error()
      },
    }),
    null,
  )
})
test('Local revisions preserve their reference, criterion and parent without enrolling benchmarks or inventing evidence', () => {
  const fields = {
    en: 'Change',
    it: 'Modifica',
    parents: 'H29',
    reference: 'H16.3',
    control: 'Matched',
    criterion: 'Fewer losses',
    falsifier: 'More losses',
    mechanism: 'Change one direction',
    source: 'Study',
  }
  const first = proposal('hypothesis', fields)
  const second = proposal('hypothesis', fields, first)
  const items = [first, second, proposal('benchmark', fields)]
  const local = localCandidates({
    length: items.length,
    key: (i) => 'qwentum.home.proposal.v1.' + ref(items[i]),
    getItem: (k) => JSON.stringify(items.find((r) => k.endsWith(ref(r)))),
  })
  assert.deepEqual(
    local.items.map((r) => r.id),
    [ref(second), ref(first)],
  )
  const plan = validationDraft(local.items, 'quality')
  const claim = plan.claims[0]
  assert.deepEqual(claim.parents, [ref(first), 'H29'])
  assert.equal(claim.plan.reference, 'H16.3')
  assert.equal(claim.prediction, fields.criterion)
  assert.deepEqual(claim.labAssumption, { version: 1, view: 'protocol' })
  assert.equal(claim.plan.setupMs, null)
  assert.equal(claim.plan.supported, false)
  assert.deepEqual(plan.panels.long.questions, [])
})
test('Original D proposals use the same screen without modifying stored revisions', () => {
  const data = {
    id: 'D003',
    title: 'Study',
    parent: 'D002',
    mechanism: 'Change',
    reference: 'H29',
    prediction: 'Gain',
    control: 'Other',
    falsifier: 'Loss',
    stage: 'proposal',
  }
  const local = localCandidates({ length: 0, getItem: () => JSON.stringify([data, data]) })
  assert.equal(local.invalid, 1)
  const draft = discoveryDraft(local.items, 'quality')
  assert.equal(draft.candidates[0].catalogId, 'D003')
  assert.equal(draft.candidates[0].plan.reference, 'H29')
  assert.deepEqual(draft.candidates[0].parents, ['D002'])
  assert.equal(draft.candidates[0].prediction, 'Gain')
})
test('Limit applies to a whole family and the sign floor is explicit', () => {
  assert.deepEqual([1, 100, 300].map(minimumSigns), [6, 11, 13])
  const batch = Array.from({ length: 300 }, (_, i) => ({ ...row('P001'), id: 'X' + i }))
  assert.equal(validationDraft(batch, 'speed').claims.length, 300)
  assert.throws(() => validationDraft([...batch, ...selected], 'speed'), /selection/)
  assert.throws(() => validationDraft([row('H16.3')], 'speed', 'H16.3'), /candidate/)
  assert.throws(() => validationDraft([...selected, ...selected], 'speed'), /selection/)
  const claim = validationDraft([row('347°')], 'quality').claims[0]
  assert.deepEqual([claim.revision, claim.catalogId], ['347deg', '347°'])
})

// All observations below are synthetic and never written to a public report.
function trial(goal = 'quality', both = true) {
  const f = discoveryDraft(selected, goal)
  const c = f.candidates[0]
  Object.assign(c, {
    prediction: 'Gain',
    controlDescription: 'Matched',
    falsifier: 'Loss',
    environment: hash(1),
  })
  Object.assign(c.plan, { setupMs: 30, implementation: hash(2), supported: true, control: 'Matched' })
  Object.assign(c.access, { signals: ['weights'], maxForwards: 20, usedForwards: 10 })
  for (const [i, lane] of lanes.entries()) {
    if (!both && i) continue
    f.panels[lane].protocol = hash(10 + i)
    c[lane].receipt = hash(20 + i)
    for (const r of c[lane].rows)
      for (const key of ['candidate', 'reference', 'control']) {
        const base = key !== 'candidate'
        Object.assign(r[key], {
          status: base && goal === 'quality' ? 'wrong' : 'correct',
          emitted: 40,
          reasoning: 36,
          ms: base ? 20 : 15,
        })
        if (goal === 'exact') Object.assign(r[key], { ended: true, sequence: hash(30) })
      }
  }
  return f
}
test('A complete development comparison still requires fresh evidence, with unmeasured Long left pending', () => {
  const [v] = scoreDiscovery(trial('quality', false), selected, 'quality')
  assert.equal(v.short.reason, 'fresh')
  assert.equal(v.short.verdict, 'repeat')
  assert.equal(v.short.versus.fixes, 11)
  assert.equal(v.short.payback, 6)
  assert.equal(v.long, null)
  assert.equal(scoreDiscovery(trial(), selected, 'quality')[0].long.main.n, 20)
})
test('Discovery rejects identity drift, invalid access, leaks, reordered panels, incomplete triples and overrun', () => {
  for (const bad of [
    (c) => (c.plan.id = 'H37'),
    (c) => (c.plan.fit = ['e032']),
    (c) => (c.plan.reference = 'H29'),
    (c) => (c.plan.supported = false),
    (c) => (c.plan.control = c.plan.reference),
    (c) => (c.access.signals = ['outputs']),
    (c) => (c.access.usedForwards = 21),
    (c) => (c.environment = 'missing'),
    (c) => c.short.rows.reverse(),
    (c) => c.short.rows.pop(),
    (c) => (c.long.receipt = c.short.receipt),
    (c) => (c.long.receipt = ''),
    (c) => (c.short.rows[0].candidate.emitted = 1025),
    (c) => (c.long.rows[0].control.ms = null),
    (c) => (c.short.rows[0].reference.status = 'skipped'),
    (c) => (c.parents = ['P001']),
    (_, f) => f.panels.short.cap++,
    (_, f) => (f.panels.long.questions = [...f.panels.long.questions].reverse()),
  ]) {
    const f = trial()
    bad(f.candidates[0], f)
    assert.throws(() => scoreDiscovery(f, selected, 'quality'), String(bad))
  }
})
test('Copy an audited development identity into a draft without carrying observations or accepting arbitrary fields', async () => {
  const file = trial()
  file.candidates[0].plan.untrusted = 'untrusted'
  const bytes = Buffer.from(JSON.stringify(file))
  const { draft } = await inspectFile(bytes, selected, 'quality', 'Original')
  const claim = draft.claims[0]
  assert.equal(claim.discovery, createHash('sha256').update(bytes).digest('hex'))
  assert.equal(claim.screen, '')
  assert.equal(claim.plan.split, 'fresh')
  assert.equal(claim.plan.implementation, hash(2))
  assert.equal(claim.design.usedForwards, 10)
  assert.equal(JSON.stringify(draft).includes('untrusted'), false)
  assert.deepEqual(draft.panels.short.questions, [])
  const partial = await inspectFile(
    Buffer.from(JSON.stringify(trial('quality', false))),
    selected,
    'quality',
    'Original',
  )
  assert.equal(partial.draft.claims[0].discovery, '')
})
test('Exact goal requires a completed stop and a matching token digest', () => {
  const f = trial('exact')
  const arm = f.candidates[0].short.rows[0].candidate
  const score = () => scoreDiscovery(f, selected, 'exact')[0].short
  assert.equal(score().reason, 'fresh')
  arm.ended = false
  assert.throws(score, /stop/)
  arm.ended = true
  arm.sequence = null
  assert.throws(score, /sequence/)
  arm.sequence = hash(31)
  assert.equal(score().reason, 'sequence')
})
test('Fresh GPQA imports require a complete campaign v2, distinct panels and explicit exposure history', async () => {
  const p = validationDraft(selected, 'quality')
  await assert.rejects(sealCampaign(p))
  const c = p.claims[0]
  p.id = 'demo'
  Object.assign(c, {
    targets: ['terminal'],
    environment: hash(1),
    discovery: hash(2),
    screen: hash(3),
    prediction: 'Gain',
    controlDescription: 'Matched',
    falsifier: 'Loss',
  })
  Object.assign(c.plan, { setupMs: 20, control: 'Control', implementation: hash(4), supported: true })
  for (const [i, k] of lanes.entries())
    Object.assign(p.panels[k], {
      protocol: hash(5 + i),
      questions: Array.from({ length: 6 }, (_, n) => k + n),
    })
  assert.match(await sealCampaign(p), /^[a-f0-9]{64}$/)
  checkFresh(p)
  for (const bad of [
    (v) => (v.panels.short.questions[0] = 'e044'),
    (v) => v.exposed.pop(),
    (v) => (v.panels.short.questions[0] = 'LONG0'),
    (v) => (v.claims[0].plan.fit = ['SHORT0']),
    (v) => v.panels.long.questions.pop(),
    (v) => (v.panels.short.cap = 2048),
    (v) => (v.claims[0].plan.supported = false),
    (v) => (v.claims[0].revision = 'different'),
  ]) {
    const v = structuredClone(p)
    bad(v)
    assert.throws(() => checkFresh(v))
  }
})
