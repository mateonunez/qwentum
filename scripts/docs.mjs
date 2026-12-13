import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { records } from './catalog.mjs'
import { read, json, evidence, verify } from './evidence.mjs'
import schema from './schema.mjs'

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
const code = (x) => '\x60' + x + '\x60'
const link = (text, url) => '[' + text + '](' + url + ')'
const md = (s) => s.replace(/[\\[\]<>*_~|]/g, '\\$&')
const ref = (id) => (id === 'H37' ? ['H16.3', 'H31', 'Original'] : ['Original', 'H16.3'])
const lanes = ['short', 'long']
function results(r, c) {
  const lines = []
  for (const k of lanes) {
    const s = r.panels[k],
      p = c.panels[k]
    if (!s) continue
    lines.push('## GPQA ' + (k === 'short' ? 'Short' : 'Long') + ' · ' + p.budget + ' tokens', '')
    if (!s.digest) {
      lines.push(s.n + ' of ' + p.n + ' rows at capture. Scores appear only for a complete panel.', '')
      continue
    }
    lines.push(
      '| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |',
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      '| ' +
        [
          s.correct + '/' + s.n,
          s.wrong,
          s.invalid,
          s.unfinished,
          s.reasoning,
          s.emitted,
          (s.activeMs / 1000).toFixed(2) + ' s',
        ].join(' | ') +
        ' |',
      '',
    )
    const ids = ref(r.id).filter((id) => s.paired[id])
    if (ids.length && r.id !== 'Original') {
      lines.push(
        '| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |',
        '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
      )
      for (const id of ids)
        lines.push('| ' + [link(id, id + '.md'), ...Object.values(s.paired[id])].join(' | ') + ' |')
      lines.push('')
    }
    lines.push('Row SHA-256 ' + code(s.digest), '')
  }
  return lines
}
function page(r, c) {
  const lines = [
    '# ' + r.id + ' · ' + md(r.title.en),
    '',
    md(r.topic.en) + ' · **' + r.status + '** · ' + r.kind,
    '',
    md(r.summary.en),
    '',
  ]
  if (r.rule) lines.push('## Notation', '', code(r.rule), '')
  if (r.kind === 'method') {
    lines.push(...results(r, c))
    if (r.status === 'measured')
      lines.push(
        'These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.',
        '',
      )
    else lines.push('No complete GPQA panel for this method in this edition.', '')
  } else if (r.kind === 'study') {
    lines.push(
      '## Review · ' + r.review.action,
      '',
      md(r.review.reason.en),
      '',
      r.runs
        ? r.runs + ' archived code blocks. Evidence file SHA-256 ' + code(r.digest)
        : 'Catalog entry only. No replay file is attached.',
      '',
      'The review records a proposed next step. It does not enroll the study in a benchmark.',
      '',
    )
  } else if (r.screen.category === 'future') {
    const s = r.screen
    lines.push(
      '## Development replay',
      '',
      code(s.revision) + ' · ' + s.parents.map(code).join(' + ') + ' · ' + s.goal + ' · ' + s.verdict,
      '',
      md(s.prediction.en),
      '',
      'Reference ' + code(s.reference) + '. ' + md(s.control.en),
      '',
      md(r.test.en),
      '',
      'Requires ' + md(r.prerequisite.en) + '.',
      '',
      md(s.finding.en),
      '',
      md(s.reopen.en),
      '',
      'All six development groups are exposed. No native timing or independent validation.',
      '',
      link('Replay evidence', '../../../../research/screen/future-weights-v1.json') +
        ' · ' +
        link('Source of inspiration', r.inspiration),
      '',
    )
  } else {
    const { upperPct, verificationCost, targetPct, category } = r.screen
    lines.push(
      '## How to challenge it',
      '',
      md(r.test.en),
      '',
      'Requires ' + md(r.prerequisite.en) + '.',
      '',
      'Screen class ' +
        code(category) +
        ' · verification cost ' +
        verificationCost +
        ' · time saving target ' +
        targetPct +
        '%.',
      '',
      upperPct === null
        ? 'No numerical ceiling available.'
        : 'Conditional upper bound on savings across the development traces was ' +
            upperPct.toFixed(3) +
            '%.',
      'This is a screening assumption, not measured latency.',
      '',
      link('Source of inspiration', r.inspiration) + ' · The proposed adaptation is specific to Qwentum.',
      '',
    )
  }
  lines.push(
    '## Traceability',
    '',
    'GPQA snapshot ' + c.capturedAt + ' · ' + code('#hypotheses/' + encodeURIComponent(r.id) + '/en'),
    '',
    link('Source in repository', '../../../../' + r.source) +
      ' · ' +
      link('Methods and limits', '../../../../docs/METHODS.md') +
      ' · ' +
      link('Catalog', '../../README.md') +
      ' · ' +
      link('JSON', '../../catalog.json'),
    '',
  )
  return lines.join('\n')
}
function index(c) {
  const lines = [
    '# Hypotheses',
    '',
    'Start with [a worked comparison](../../docs/METHODS.md), [a simulated result](cards/study/R104.md) or [a proposal](cards/proposal/P001.md).',
    '',
    '[Reader and agent guide](../../docs/HYPOTHESES.md) · [JSON catalog](catalog.json) · [JSON Schema](schema.json)',
    '',
    'GPQA snapshot ' + c.capturedAt + '. Counts refer to entries. Only complete panels carry scores.',
    '',
  ]
  for (const [kind, title] of [
    ['method', 'Methods and controls'],
    ['study', 'Research'],
    ['proposal', 'Proposals'],
  ]) {
    const list = c.records.filter((r) => r.kind === kind)
    lines.push(
      '## ' + title + ' · ' + list.length,
      '',
      '| ID | Name | ' + (kind === 'study' ? 'Review' : 'Topic') + ' | Status |',
      '| --- | --- | --- | --- |',
    )
    for (const r of list)
      lines.push(
        '| ' +
          [link(r.id, r.markdown), md(r.title.en), r.review?.action ?? md(r.topic.en), r.status].join(' | ') +
          ' |',
      )
    lines.push('')
  }
  return lines.join('\n')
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
  save('README.md', index(c))
  for (const item of c.records) save(item.markdown, page(item, c))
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
