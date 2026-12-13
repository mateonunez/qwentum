import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { records } from './catalog.mjs'
import { read, json, evidence, verify } from './evidence.mjs'
import schema from './schema.mjs'
import { markdown } from './markdown.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const [command = 'help', arg] = process.argv.slice(2)
const root = 'public/docs/'
const snapshot = 'docs/edition.json'
const render = (x) => JSON.stringify(x, null, 2) + '\n'
const dest = new Map()
const save = (name, text) => {
  assert(!dest.has(name))
  dest.set(name, text)
}

function validate(c) {
  const ids = new Map(c.records.map((x) => [x.id, x]))
  assert.equal(ids.size, c.records.length, 'Duplicate IDs')
  assert(
    !/\/Users\/|\.bench-cache|<script|__ultima|"(choice|sequence|prompt|answerKey|rows)"\s*:/i.test(
      JSON.stringify(c),
    ),
    'Private or executable data',
  )
  for (const r of c.records) {
    assert(/^[\w.°+-]+$/.test(r.id) && existsSync(r.source), r.id + ' missing source')
    for (const field of [r.title, r.summary, r.topic, r.test, r.review?.reason, r.prerequisite].filter(
      Boolean,
    ))
      assert(field.en?.trim() && field.it?.trim(), r.id + ' translation')
    if (r.kind === 'proposal') assert(r.inspiration.startsWith('https://'))
    if (r.screen?.category === 'future') {
      for (const id of [...r.screen.parents, r.screen.reference]) {
        assert(ids.has(id) || c.records.some((x) => x.screen?.revision === id), 'Missing parent ' + id)
      }
      for (const text of [r.screen.prediction, r.screen.control, r.screen.finding, r.screen.reopen]) {
        assert(text.en?.trim() && text.it?.trim(), r.id + ' missing revision text')
      }
    }
    if (r.kind !== 'method') continue
    assert.equal(
      r.status === 'measured',
      Object.values(r.panels).some((s) => s.digest),
      r.id,
    )
    for (const [k, s] of Object.entries(r.panels)) {
      const size = c.panels[k].n
      assert(s.n <= size && !!s.digest === (s.n === size))
      if (!s.digest) continue
      assert.equal(s.correct + s.wrong + s.invalid + s.unfinished, size)
      for (const [id, d] of Object.entries(s.paired)) {
        const prior = ids.get(id).panels[k]
        assert.equal(prior.n, size)
        assert.equal(prior.correct + d.corrections + d.recovered - d.lost, s.correct)
      }
    }
  }
}
if (command === 'capture') {
  const frozen = { capturedAt: new Date().toISOString(), ...evidence() }
  writeFileSync(snapshot, render(frozen))
  console.log('Captured aggregates. Run build to refresh the reading edition.')
} else if (['show', 'list'].includes(command)) {
  const c = json(root + 'catalog.json')
  if (command === 'list')
    console.log(
      c.records
        .filter((x) => !arg || x.kind === arg)
        .map((x) => [x.id, x.kind, x.status, x.title.en].join('\t'))
        .join('\n'),
    )
  else {
    const found = c.records.find((x) => x.id.toLowerCase() === arg?.toLowerCase())
    if (!found) {
      console.error('Unknown ID. Try node scripts/docs.mjs list')
      process.exitCode = 1
    } else console.log(render(found))
  }
} else if (['build', 'check', 'verify'].includes(command)) {
  const frozen = json(snapshot)
  if (command === 'verify') verify(frozen)
  const { capturedAt, panels } = frozen
  const c = { version: 1, capturedAt, panels, records: records(frozen) }
  validate(c)
  for (const id in frozen.scores)
    assert(
      c.records.some((x) => x.id === id),
      'Unknown score ' + id,
    )
  save('catalog.json', JSON.stringify(c) + '\n')
  save('schema.json', render(schema))
  for (const lang of ['en', 'it']) {
    const { file, page, index, indexName } = markdown(lang)
    save(indexName, index(c))
    for (const item of c.records) save(file(item.markdown), page(item, c))
  }
  for (const [name, content] of dest) {
    const path = root + name
    if (command === 'build') {
      mkdirSync(dirname(path), { recursive: true })
      if (!existsSync(path) || read(path) !== content) writeFileSync(path, content)
    } else assert(read(path) === content, 'Out of date ' + path)
  }
  for (const name of readdirSync(root + 'cards', { recursive: true }))
    if (name.endsWith('.md')) assert(dest.has('cards/' + name), 'Orphan ' + name)
  console.log(command + ' · ' + c.records.length + ' entries · ' + capturedAt)
} else {
  console.log(
    'node scripts/docs.mjs list [method|study|proposal] | show ID | check | verify | build | capture',
  )
  if (command !== 'help') process.exitCode = 1
}
