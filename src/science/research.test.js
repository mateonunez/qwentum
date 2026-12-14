import { test } from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../../public/docs/catalog.json' with { type: 'json' }
import { sources } from './sources.js'
import {
  citation,
  papersFor,
  paperSeed,
  proposalSeed,
  readingList,
  researchPath,
  searchPapers,
} from './research.js'
import { catalogueHref, draftKey, editorValues, readDrafts } from '../home/intake.js'
import { proposalLink } from '../library/records.js'
import { routeFor } from '../routes.js'

const record = (id) => catalog.records.find((r) => r.id === id)

test('IDs are exact in source search, including punctuation and mixed author queries', () => {
  assert.deepEqual(searchPapers('h1'), papersFor('H1'))
  assert.deepEqual(searchPapers('H16.3'), papersFor('H16.3'))
  assert.equal(searchPapers('StratEdit Lin H37')[0].id, 'stratedit')
  assert.equal(searchPapers('StratEdit H16.3').length, 0)
  assert.deepEqual(searchPapers('  '), sources)
  for (const lang of ['en', 'it']) {
    const list = readingList(searchPapers('stratedit'), lang)
    const source = sources.find((p) => p.id === 'stratedit')
    assert.ok(list.includes(source.limit[lang]) && list.includes(source.url))
    assert.ok(!list.includes(sources.find((p) => p.id === 'gpqa').url))
    assert.ok(citation(source).includes(source.authors))
  }
})

test('links preserve catalog identity and originate a proposal without inheriting outcomes or run settings', () => {
  for (const lang of ['en', 'it']) {
    assert.equal(routeFor('#home/propose/' + lang), 'home/propose/' + lang)
    for (const r of catalog.records) {
      const link = proposalLink(r.id, lang)
      const seed = proposalSeed(r, lang)
      if (!link) {
        assert.equal(seed, null)
        continue
      }
      assert.equal(routeFor(link), 'home/propose/' + r.id + '/' + lang)
      const data = editorValues(null, seed)
      assert.equal(data.parents, r.screen?.revision || r.id)
      assert.equal(catalogueHref(data.parents, lang), '#hypotheses/' + encodeURIComponent(r.id) + '/' + lang)
      assert.equal(data.criterion, r.screen?.prediction?.[lang] ?? '')
      assert.equal(data.falsifier, r.test?.[lang] ?? '')
      assert.ok(!('status' in seed || 'run' in seed || 'panels' in seed || 'id' in data))
      if (r.inspiration) assert.equal(data.source, r.inspiration)
    }
  }
  const p = proposalSeed(record('P103'), 'it')
  assert.equal(p.reference, 'H37')
  assert.equal(p.control, record('P103').screen.control.it)
  assert.equal(proposalSeed(record('H37'), 'en').reference, 'H37')
  assert.equal(proposalSeed(null, 'it'), null)
})

test('a paper supplies just the source, with isolated tab drafts and no implied experiment lineage', () => {
  const keys = new Map()
  for (const paper of sources) {
    assert.equal(routeFor(researchPath('it', paper.id)), 'hypotheses/research/' + paper.id + '/it')
    const id = 'paper-' + paper.id
    assert.equal(routeFor('#home/propose/' + id + '/en'), 'home/propose/' + id + '/en')
    const seed = paperSeed(id)
    const fields = editorValues(null, seed)
    assert.equal(fields.parents, '')
    assert.equal(fields.mechanism, '')
    assert.equal(fields.criterion, '')
    assert.equal(fields.source, paper.url)
    keys.set(draftKey('hypothesis', null, seed), JSON.stringify(fields))
  }
  const store = { length: keys.size, key: (i) => [...keys.keys()][i], getItem: (key) => keys.get(key) }
  assert.equal(readDrafts(store).length, sources.length)
  assert.equal(paperSeed('paper-unknown'), null)
  assert.equal(keys.has(draftKey('hypothesis')), false)
})
