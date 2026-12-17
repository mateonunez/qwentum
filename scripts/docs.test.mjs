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
    resolve(output, 'index.it.md'),
    ...[
      'README.md',
      'AGENTS.md',
      'CONTRIBUTING.md',
      'CONTEXT.md',
      'SECURITY.md',
      'NOTICE.md',
      'docs/index.md',
      'docs/it.md',
      'docs/walkthrough.md',
      'docs/it/guida-visiva.md',
      'docs/grouped-gpqa.md',
      'docs/it/gruppi-gpqa.md',
      'docs/decisions.md',
      'docs/it/decisioni.md',
      'docs/films.md',
      'docs/it/video.md',
      'docs/evening.md',
      'docs/it/serata.md',
      'docs/future-gpqa.md',
      'docs/it/future-gpqa.md',
      'benchmark/README.md',
      'research/README.md',
      'research/screen/README.md',
      'docs/local-development.md',
      'docs/gpqa-screening.md',
      'docs/it/screening-gpqa.md',
      'docs/calibration.md',
      'docs/it/calibrazione.md',
      'docs/benchmarks.md',
      'docs/it/benchmark.md',
      'CHANGELOG.md',
      'docs/it/glossario.md',
      'docs/it/contribuire.md',
      'docs/it/ambiente.md',
      'docs/it/pesi-futuri.md',
      'docs/it/pesi.md',
      'docs/it/quantistica.md',
      'QUANTUM-COMPUTING.md',
      'WEIGHT-SPACE-PROGRAMMING.md',
      'research/screen/FUTURE-WEIGHTS.md',
    ].map((file) => resolve(root, file)),
    resolve(root, 'docs/METHODS.md'),
    resolve(root, 'docs/HYPOTHESES.md'),
    resolve(root, 'docs/it/ipotesi.md'),
    resolve(root, 'docs/it/metodi.md'),
    resolve(root, 'public/llms.txt'),
  ]
  for (const r of catalog.records) {
    const card = resolve(output, r.markdown)
    const translation = card.replace(/\.md$/, '.it.md')
    for (const path of [card, translation]) {
      assert(read(path).startsWith('# ' + r.id + ' · '))
      files.push(path)
    }
  }
  for (const path of files)
    for (const [, href] of read(path).matchAll(/(?:\]\(|<img\b[^>]*?\bsrc="|<a\b[^>]*?\bhref=")([^)"]+)[)"]/g)) {
      if (/^(https?:\/\/|mailto:)/.test(href)) continue
      const local = resolve(dirname(path), href.split('#')[0])
      assert(existsSync(local), path + ' -> ' + href)
    }
})
test('English and Italian cards link both ways and report identical measurements', () => {
  const rows = (doc) => doc.split('\n').filter((s) => /^\| (\d|\[)/.test(s))
  const stripLocale = (line) => line.replace('.it.md', '.md').replace(/,(\d\d) s/, '.$1 s')
  const indexes = ['README.md', 'index.it.md'].map((name) => read(resolve(output, name)))
  for (const r of catalog.records) {
    const paths = [r.markdown, r.markdown.replace(/\.md$/, '.it.md')]
    const cards = paths.map((path) => read(resolve(output, path)))
    for (const [i, lang] of ['en', 'it'].entries()) {
      assert(indexes[i].includes('](' + paths[i] + ')'), r.id)
      assert(cards[i].includes('](' + paths[1 - i].split('/').at(-1) + ')'), r.id)
      assert(cards[i].includes(link(r.id, lang)), r.id)
      for (const panel of Object.values(r.panels ?? {})) {
        if (panel.digest) assert(cards[i].includes(panel.digest), r.id)
      }
    }
    assert.deepEqual(rows(cards[1]).map(stripLocale), rows(cards[0]), r.id)
  }
})
test('catalog CLI rejects missing IDs and returns exact published JSON for an ID', () => {
  assert.deepEqual(JSON.parse(cli('show', 'h18+')), byId('H18+'))
  assert.throws(() => cli('show', 'H99999'))
  assert.match(cli('check'), /check · \d+ entries/)
})

test('Day Zero counts reconcile within each panel and ungraded tasks stay unknown', () => {
  const { gpqa, pilot } = json(resolve(root, 'docs/results/2026-12-17.json'))
  const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0)
  const arms = Object.keys(gpqa.decisions).sort()
  assert.equal(arms.length, 15)
  for (const [panel, n] of [['short', 11], ['long', 20]]) {
    const { variants, questions } = gpqa.panels[panel]
    assert.equal(questions, n)
    assert.deepEqual(Object.keys(variants).sort(), arms)
    for (const { strict, diagnostic, paired, generated, reasoning } of Object.values(variants)) {
      assert.equal(total(strict), n)
      assert.equal(total(diagnostic), n)
      assert.equal(diagnostic.unfinished, strict.unfinished)
      assert.equal(strict.correct - variants.Original.strict.correct,
        paired.fixed + paired.fromInvalid + paired.fromUnfinished - paired.lost)
      assert.ok(generated >= reasoning && generated <= n * gpqa.panels[panel].outputCap)
    }
  }
  const { terminal, deepswe, nl2repo } = pilot.tasks
  assert.deepEqual(pilot.variants, ['Original'])
  assert.deepEqual([terminal.grade, deepswe.grade, nl2repo.grade], [0, null, null])
  assert.equal(total(terminal.actions), terminal.turns)
  assert.equal(terminal.generated, terminal.outputCap)
  assert.equal(terminal.tokensInLimitedTurns, terminal.fullTurnLimits * pilot.turnCap + 1151)
})
