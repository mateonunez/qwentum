import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addProposal,
  maxBytes,
  parseProposal,
  proposal,
  readProposals,
  ref,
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
    getItem: (key) => values.get(key) ?? null,
  }
}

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
