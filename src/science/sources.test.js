import assert from 'node:assert/strict'
import test from 'node:test'
import catalog from '../../public/docs/catalog.json' with { type: 'json' }
import { sources } from './sources.js'

test('reading entries have distinct permalinks and concise, bilingual evidence boundaries', () => {
  assert.equal(new Set(sources.map((source) => source.id)).size, sources.length)
  assert.equal(new Set(sources.map((source) => source.url)).size, sources.length)
  for (const source of sources) {
    assert.match(source.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.equal(new URL(source.url).protocol, 'https:')
    assert.ok(source.title.trim() && source.authors.trim() && Number.isInteger(source.year))
    for (const lang of ['en', 'it']) {
      assert.notEqual(source.supports[lang], source.limit[lang])
      for (const text of [source.supports[lang], source.limit[lang]]) {
        assert.ok(text.trim() && text.split(/\s+/).length <= 25, source.id + ' ' + text)
      }
    }
  }
})

test('citations resolve to exact catalog records and retain proposal provenance', () => {
  const records = new Map(catalog.records.map((record) => [record.id, record]))
  const linked = new Set()
  for (const source of sources) {
    assert.ok(source.ids.length && new Set(source.ids).size === source.ids.length, source.id)
    for (const id of source.ids) {
      const record = records.get(id)
      assert.ok(record, source.id + ' refers to missing record ' + id)
      if (record.kind === 'proposal') assert.equal(source.url, record.inspiration, id)
      linked.add(id)
    }
  }
  for (const id of ['Original', 'H1', 'H4-A', 'H7.3', 'H16.3', 'H31', 'H37', 'R104', 'P103']) {
    assert.ok(linked.has(id), 'Missing reading for ' + id)
  }
})
