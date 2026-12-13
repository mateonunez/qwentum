import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { measure, json, read } from './evidence.mjs'
import { routeFor } from '../src/routes.js'
import { link, label } from '../src/library/Labels.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(root, 'public/docs')
const catalog = json(resolve(output, 'catalog.json'))
const byId = (id) => catalog.records.find((r) => r.id === id)
const cli = (...args) =>
  execFileSync(process.execPath, ['scripts/docs.mjs', ...args], {
    cwd: root,
    encoding: 'utf8',
    stdio: 'pipe',
  })

test('each card round trips through English and Italian URLs, including literal plus and degree signs', () => {
  const links = new Set()
  for (const r of catalog.records) {
    for (const lang of ['en', 'it']) {
      const href = link(r.id, lang)
      assert(!links.has(href))
      links.add(href)
      assert.equal(routeFor(href), 'hypotheses/' + r.id + '/' + lang)
      if (r.kind !== 'proposal')
        assert.equal(routeFor(href.replace('#', '#ultima/')), 'ultima/hypotheses/' + r.id + '/' + lang)
      assert(label(r.status, lang))
    }
  }
  assert.equal(routeFor('#hypotheses'), 'hypotheses/en')
  assert.equal(routeFor('#hypotheses/unknown/it'), 'hypotheses/unknown/it')
})

test('paired outcomes keep explicit errors, invalid outputs and unfinished answers separate', () => {
  const rows = (grades) => grades.map((status) => ({ status, reasoning: 2, emitted: 4, ms: 17.2 }))
  const candidate = rows(['correct', 'correct', 'correct', 'wrong', 'invalid', 'unfinished'])
  const reference = rows(['wrong', 'invalid', 'unfinished', 'correct', 'wrong', 'correct'])
  assert.deepEqual(measure(candidate, reference), {
    sums: { correct: 3, wrong: 1, invalid: 1, unfinished: 1, reasoning: 12, emitted: 24, activeMs: 103 },
    deltas: { corrections: 1, recovered: 2, lost: 2, newWrong: 1, newInvalid: 1, newUnfinished: 1 },
  })
  assert.throws(() => measure(rows(['missing']), rows(['correct'])))
  assert.throws(() => measure(candidate, []))
  assert.throws(() => measure([null], rows(['correct'])))
})

test('the published comparison is reproducible and is not mixed with ungraded research', () => {
  const s = byId('H37').panels.long
  assert.deepEqual(
    [s.n, s.correct, s.wrong, s.invalid, s.unfinished, s.reasoning, s.emitted, s.activeMs],
    [20, 6, 11, 2, 1, 13049, 13379, 334566],
  )
  assert.deepEqual([s.paired.Original.corrections, s.paired.Original.recovered], [0, 6])
  assert.deepEqual([s.paired.H31.corrections, s.paired.H31.lost, s.paired.H31.newWrong], [2, 0, 1])
  assert.equal(byId('H4-D').panels.long, undefined)
  assert.equal(byId('H33').status, 'offline')
  assert.equal(byId('R104').runs, 4)
  assert.equal(byId('R5').digest, null)
  assert.equal(byId('P001').status, 'bounded')
  assert.equal(byId('P085').screen.upperPct, null)
  for (const r of catalog.records) if (r.kind !== 'method') assert(!('panels' in r))
})

test('published cards, guides, schema and local links resolve without a model', () => {
  const files = [
    resolve(output, 'README.md'),
    resolve(root, 'docs/METHODS.md'),
    resolve(root, 'docs/HYPOTHESES.md'),
    resolve(root, 'docs/it/ipotesi.md'),
    resolve(root, 'docs/it/metodi.md'),
    resolve(root, 'public/llms.txt'),
  ]
  for (const r of catalog.records) {
    const card = resolve(output, r.markdown)
    assert(read(card).startsWith('# ' + r.id + ' · '))
    files.push(card)
  }
  for (const path of files)
    for (const [, href] of read(path).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:\/\//.test(href)) continue
      const local = resolve(dirname(path), href.split('#')[0])
      assert(existsSync(local), path + ' -> ' + href)
    }
})
test('catalog CLI rejects missing IDs and returns exact published JSON for an ID', () => {
  assert.deepEqual(JSON.parse(cli('show', 'h18+')), byId('H18+'))
  assert.throws(() => cli('show', 'H99999'))
  assert.match(cli('check'), /check · \d+ entries/)
})
