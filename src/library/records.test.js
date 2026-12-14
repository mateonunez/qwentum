import test from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../../public/docs/catalog.json' with { type: 'json' }
import { searchRecords, derivedProposals, proposalLink } from './records.js'

const { records } = catalog
const ids = (q) => searchRecords(records, q).map((r) => r.id)

test('ID search prefers a variant over its mentions and preserves punctuation', () => {
  for (const id of ['H16.3', 'H18+', 'H18-', '347°', 'R104']) assert.equal(ids(id.toLowerCase())[0], id)
  assert.equal(ids('P102.v1')[0], 'P102')
  assert.deepEqual(
    ids('  '),
    records.map((r) => r.id),
  )
  assert.deepEqual(ids('no_such_variant'), [])
})

test('search combines bilingual concepts, sources, controls and falsifiers', () => {
  assert.ok(ids('equilibrio calibration').includes('H16.3'))
  assert.ok(ids('StratEdit Lin').includes('H37'))
  const p = records.find((r) => r.id === 'P001')
  assert.ok(ids(p.test.it).includes(p.id))
  assert.ok(ids(p.inspiration).includes(p.id))
})

test('proposal ancestry resolves exact revisions without treating baselines as parents', () => {
  const parent = { id: 'P103', screen: { revision: 'P103.v1' } }
  const child = { id: 'P105', screen: { parents: ['P103.v1'] } }
  const other = { id: 'P106', screen: { parents: ['P103.v2'], reference: 'P103' } }
  assert.deepEqual(derivedProposals([parent, child, other], parent), [child])
})

test('local proposal links accept H, P and R parents and preserve the language', () => {
  assert.equal(proposalLink('H18+', 'it'), '#home/propose/H18%2B/it')
  for (const id of ['H37', 'R104', 'P001'])
    assert.equal(proposalLink(id, 'en'), '#home/propose/' + id + '/en')
  for (const id of ['347°', 'Original', 'Timer', 'H1/it']) assert.equal(proposalLink(id, 'it'), null)
})
