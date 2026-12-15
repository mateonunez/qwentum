import test from 'node:test'
import assert from 'node:assert/strict'
import { cohortKey, localCandidates, readSelection } from './gpqa.js'
import {
  addProposal,
  agentSeed,
  catalogueHref,
  citationHref,
  draftKey,
  editorValues,
  readDrafts,
  maxBytes,
  parseProposal,
  proposal,
  readProposals,
  ref,
  setScreeningHidden,
  validateProposal,
} from './intake.js'

function storage() {
  const values = new Map()
  return {
    get length() {
      return values.size
    },
    key: (i) => [...values.keys()][i],
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    getItem: (key) => values.get(key) ?? null,
  }
}

test('Only a matching development review can suggest editable text with its own lineage', () => {
  const digest = '2'.repeat(64)
  const text = {it:'Ipotesi di prova',en:'Example hypothesis'}
  const note = {
    id:'test-route.v1',digest,reference:'Original',source:'https://arxiv.org/abs/2411.07180',
    title:text,mechanism:text,control:text,prediction:text,falsifier:text,
  }
  for (const decision of ['isolate','hold','reject',undefined])
    assert.equal(agentSeed({...note,review:{decision,sourceDigest:digest}},'en'),null)
  assert.equal(agentSeed({...note,review:{decision:'develop',sourceDigest:'f'.repeat(64)}},'it'),null)
  const seed = agentSeed({...note,review:{decision:'develop',sourceDigest:digest}},'it')
  const fields = editorValues(null,seed)
  const item = proposal('hypothesis',fields)
  assert.equal(item.mechanism,text.it)
  assert.match(item.id,/^P-local-/)
  assert.equal(item.stage,'proposal')
  assert.deepEqual(item.parents,['P-agent-test-route.v1'])
  assert.equal(catalogueHref(item.parents[0],'en'),'#home/decisions/test-route.v1/en')
})

const form = {
  en: ' First hit ',
  it: 'Prima chiusura',
  parents: 'P101, R104 H16.3',
  reference: 'Original',
  mechanism: 'Delay a stop at the current position.',
  control: 'Fixed delay',
  criterion: 'Reduce active cost by 10% at equal quality.',
  falsifier: 'Any lost correct answer',
  source: '',
}

test('A proposal has its own ID, traceable parents and a bilingual name across immutable revisions', () => {
  const store = storage()
  const first = proposal('hypothesis', form)
  assert.deepEqual(first.title, { en: 'First hit', it: form.it })
  assert.match(ref(first), /^P-local-[0-9a-f]{8}\.v1$/)
  assert.deepEqual(first.parents, ['P101', 'R104', 'H16.3'])
  const second = proposal('hypothesis', { ...form, en: 'Revised hit' }, first)
  assert.equal(first.revision, 1)
  assert.equal(second.revision, 2)
  assert.equal(second.parents[0], ref(first))
  for (const item of [first, second]) addProposal(item, store)
  assert.throws(() => addProposal({ ...first, mechanism: 'Overwritten' }, store), /duplicate/)
  assert.deepEqual(readProposals(store), { items: [first, second], invalid: 0 })
  assert.deepEqual(parseProposal(JSON.stringify(second)), second)
  assert.throws(() => validateProposal({ ...second, parents: [] }), /parents/)
  assert.throws(() => proposal('benchmark', { ...form, source: 'dataset' }, first), /conflict/)
})

test('Hiding one GPQA revision preserves the proposal, siblings and saved comparison', () => {
  const store = storage()
  const first = proposal('hypothesis', form)
  const second = proposal('hypothesis', form, first)
  const benchmark = proposal('benchmark', { ...form, source: 'Dataset' })
  assert.throws(() => setScreeningHidden(first, true, store))
  for (const item of [first, second, benchmark]) addProposal(item, store)
  assert.throws(() => setScreeningHidden(benchmark, true, store))
  const selection = { ids: [ref(first), 'H37', ref(second)], baseline: 'Original', goal: 'quality' }
  store.setItem(cohortKey, JSON.stringify(selection))
  const before = readProposals(store)
  const candidates = localCandidates(store)
  setScreeningHidden(first, true, store)
  assert.deepEqual(localCandidates(store).items.map((r) => r.id), [ref(second)])
  assert.deepEqual(readSelection(store).ids, ['H37', ref(second)])
  assert.deepEqual(localCandidates(store, ref(first)), candidates)
  assert.deepEqual(readProposals(store), before)
  setScreeningHidden(first, false, store)
  assert.deepEqual(localCandidates(store), candidates)
  assert.deepEqual(readSelection(store), selection)
})

test('Benchmark proposals require provenance and cannot contain execution or promotion fields', () => {
  assert.throws(() => proposal('benchmark', form), /source/)
  const item = proposal('benchmark', { ...form, source: 'Data release v1' })
  for (const patch of [
    { version: 2 },
    { kind: 'script' },
    { title: { en: 'English only' } },
    { stage: 'accepted' },
    { autoStart: true },
    { caps: [65536] },
    { id: 'H37' },
    { reference: 'P101' },
    { revision: 0 },
    { revision: true },
    { parents: [ref(item)] },
    { parents: ['H1', 'H1'] },
    { parents: ['../../path'] },
    { parents: ['https://example.org/'] },
    { source: ' ' },
    { criterion: 1 },
    { mechanism: 'x'.repeat(1001) },
    { control: '\u202e' },
  ])
    assert.throws(() => parseProposal(JSON.stringify({ ...item, ...patch })))
  assert.throws(() => parseProposal(' '.repeat(maxBytes) + JSON.stringify(item)))
  assert.throws(() => parseProposal('[]'))
})

test('Corrupt local records are left in place and unrelated storage is ignored', () => {
  const store = storage()
  const first = proposal('hypothesis', form)
  addProposal(first, store)
  const key = store.key(0)
  store.setItem(key, '{')
  store.setItem('qwentum.other', '{}')
  const next = proposal('hypothesis', form)
  addProposal(next, store)
  assert.deepEqual(readProposals(store), { items: [next], invalid: 1 })
  assert.throws(() => addProposal(first, store), /duplicate/)
  assert.equal(store.getItem(key), '{')
  assert.equal(store.getItem('qwentum.other'), '{}')
})

test('Catalogue seeds create editable suggestions without copying an ID, stage or plan settings', () => {
  const values = editorValues(null, {
    ...form,
    id: 'P101',
    title: { en: 'First hit', it: form.it },
    parents: 'R104',
    reference: 'P101',
    revision: 45,
    stage: 'promoted',
    launch: true,
  })
  const item = proposal('hypothesis', values)
  assert.equal(item.reference, 'Original')
  assert.equal(item.stage, 'proposal')
  assert.deepEqual(item.parents, ['P101'])
  assert.equal(item.revision, 1)
  assert.match(item.id, /^P-local-/)
  assert.equal('launch' in item, false)
  const revised = proposal('hypothesis', editorValues(item), item)
  assert.deepEqual(revised.parents, [ref(item), 'P101'])
  assert.deepEqual(proposal('hypothesis', editorValues(revised), revised).parents, [ref(revised), 'P101'])
  const partial = editorValues(null, { id: '../test', reference: 'H16.3', title: { it: 'x'.repeat(120) } })
  assert.equal(partial.reference, 'H16.3')
  assert.equal(partial.it.length, 90)
  assert.equal(partial.parents, '')
  assert.equal(partial.en, '')
  assert.throws(() => proposal('hypothesis', partial), /title/)
})

test('Only safe public IDs and explicit research URLs become links in a saved proposal', () => {
  assert.equal(catalogueHref('H18+', 'it'), '#hypotheses/H18%2B/it')
  for (const id of ['P101', 'Original', 'R104', 'H16.3'])
    assert.equal(catalogueHref(id, 'en'), '#hypotheses/' + id + '/en')
  for (const id of ['P-local-12345678.v1', 'D42', 'H12/en', 'R1#url', '..'])
    assert.equal(catalogueHref(id, 'en'), null)
  for (const url of ['https://doi.org/10.1000/test', 'https://arxiv.org/abs/1234.56789'])
    assert.equal(citationHref(url), url)
  for (const bad of [
    'http://arxiv.org/abs/1234',
    'https://arxiv.org@evil.com/',
    'https://arxiv.org.evil.com/paper',
    'https://arxiv.org\\@evil.com/',
    'javascript:alert(1)',
    'Signed paper',
    'file:///etc/hosts',
    'https://127.0.0.1/test',
  ])
    assert.equal(citationHref(bad), null)
})

test('Tab drafts survive incomplete input, stay isolated by kind and origin, and never count as proposals', () => {
  const store = storage()
  const base = proposal('hypothesis', form)
  const values = editorValues()
  values.mechanism = 'Still drafting'
  for (const [kind, item, seed] of [
    ['hypothesis'],
    ['benchmark'],
    ['hypothesis', base],
    ['hypothesis', null, { id: 'H16.3' }],
  ]) {
    store.setItem(draftKey(kind, item, seed), JSON.stringify(values))
  }
  store.setItem(draftKey('hypothesis', null, { id: 'P101' }), 'invalid')
  store.setItem(
    draftKey('hypothesis', null, { id: 'R104' }),
    JSON.stringify({ ...values, stage: 'accepted' }),
  )
  assert.equal(readDrafts(store).length, 4)
  assert.deepEqual(
    readDrafts(store).map((d) => d.origin),
    ['new', 'new', ref(base), 'H16.3'],
  )
  assert.deepEqual(readProposals(store), { items: [], invalid: 0 })
})
