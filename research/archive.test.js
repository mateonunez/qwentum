import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { catalog } from './catalog.js'
import { reviews } from './reviews.js'
import { routeFor } from '../src/routes.js'

test('every token hypothesis has a distinct bilingual research decision', () => {
  assert.deepEqual(reviews.map(([n]) => n), catalog.map(([n]) => n))
  const categories = new Set(['advance', 'reference', 'retire', 'pending'])
  for (const [n, decision, it, en] of reviews) {
    assert.ok(categories.has(decision), 'R' + n)
    assert.ok(it.trim() && en.trim() && it !== en, 'R' + n)
    if (catalog[n - 1][1] === 'open') assert.equal(decision, 'pending')
  }
})

test('every token research entry has bilingual copy, stable routes and matching local evidence', () => {
  const root = new URL('./evidence/', import.meta.url)
  const files = new Set(readdirSync(root).filter((name) => /^R\d+\.md$/.test(name)))
  let initial = 0
  for (const [index, [id, status, it, en, formula, resultIt, resultEn]] of catalog.entries()) {
    assert.equal(id, index + 1)
    assert.ok(it && en && formula && resultIt && resultEn)
    for (const lang of ['it', 'en']) {
      const url = 'ultima/hypotheses/R' + id + '/' + lang
      assert.equal(routeFor('#' + url), url)
    }
    if (status === 'open') continue
    const name = 'R' + id + '.md'
    assert.ok(files.delete(name), name)
    const raw = readFileSync(new URL(name, root), 'utf8')
    const records = raw.split(/^## Run /m).slice(1)
    assert.ok(records.length)
    if (id <= 72) initial += records.length
    records.forEach((body, i) => {
      const [heading, python, , text] = body.split('```')
      assert.equal(parseInt(heading, 10), i + 1)
      assert.ok(python.startsWith('python\n') && text.startsWith('text\n'))
      assert.ok(heading.includes(createHash('sha256').update(python.slice(7)).digest('hex')))
      assert.ok(text.trim().length > 4)
    })
  }
  assert.equal(initial, 214)
  assert.equal(files.size, 0)
})
