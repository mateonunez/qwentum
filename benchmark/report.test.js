import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const file = (name) => readFileSync(new URL(name, import.meta.url))
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const report = JSON.parse(file('../public/benchmark.json'))

test('published experiment matches the raw control, the 347° edit and the question bank', () => {
  assert.equal(report.originalSha256, hash(file('../public/qwen4.bf16').subarray(0, 2097152)))
  const edit = execFileSync(process.execPath, [fileURLToPath(new URL('edit.mjs', import.meta.url))], {
    maxBuffer: 2097152,
  })
  assert.equal(report.editedSha256, hash(edit))
  assert.equal(report.questionsSha256, hash(file('questions.txt')))
  assert.equal(report.phi, 347)
  assert.equal(report.theta, 45)
  assert.deepEqual(report.columns, [233, 466])
  assert.equal(report.changed, 4086)
  assert.equal(report.controlMaxLogitChange, 0)
  assert.equal(report.rows.length, 48)
  assert.equal(file('questions.en.txt').toString().trim().split('\n').length, report.rows.length)
  assert.equal(new Set(report.rows.map((r) => r.prompt)).size, report.rows.length)
})

test('outputs, answer keys, paired controls and probabilities agree on every item', () => {
  const keys = file('questions.txt').toString().trim().split('\n')
  for (const [i, row] of report.rows.entries()) {
    const [category, question, correct] = keys[i].split('|')
    const index = 'ABCD'.indexOf(row.expected)
    assert.equal(row.category, category)
    assert.equal(row.prompt.split('\n')[0], question)
    assert.equal(row.prompt.split('\n')[index + 1], row.expected + ') ' + correct)
    assert.equal(row.controlMaxLogitChange, 0)
    assert.ok(row.maxLogitChange > 0)
    for (const arm of [row.before, row.after]) {
      assert.equal(arm.tokenIds[0], arm.tokenId)
      assert.ok(arm.tokenIds.length <= report.maxNewTokens)
      assert.equal(arm.answer, arm.output.replace(/^[*\s]+/, '')[0])
      assert.equal(arm.correct, arm.answer === row.expected)
      assert.equal(arm.probabilities.length, 4)
      assert.ok(arm.probabilities.every((v) => v >= 0 && v <= 1))
      assert.ok(arm.probabilities.reduce((s, v) => s + v, 0) <= 1 + 1e-12)
      assert.ok(Math.abs(arm.nll + Math.log(arm.probabilities[index])) < 1e-10)
    }
  }
})

test('English run preserves pairings, identical weights, output scoring and timing controls', () => {
  const en = JSON.parse(file('../public/benchmark-en.json'))
  const bank = file('english.txt').toString().trim().split('\n')
  assert.equal(en.promptLanguage, 'en')
  assert.equal(en.questionsSha256, hash(file('english.txt')))
  assert.notEqual(en.idsSha256, report.idsSha256)
  assert.equal(en.rows.length, 48)
  for (const field of [
    'modelSha256',
    'pleSha256',
    'tokenizerSha256',
    'originalSha256',
    'editedSha256',
    'ggufSha256',
    'engineSha256',
    'maxNewTokens',
    'template',
    'decoding',
    'theta',
    'phi',
    'layer',
    'changed',
  ])
    assert.equal(en[field], report[field])
  assert.equal(en.controlMaxLogitChange, 0)
  assert.equal(en.editedControlMaxLogitChange, 0)
  assert.deepEqual(
    en.timing.map((r) => r.tag),
    ['original', 'edited', 'edited-repeat', 'repeat'],
  )
  for (const run of en.timing) {
    assert.ok(run.stageMs > 0 && run.readyMs > 0)
    assert.equal(run.samples.length, en.rows.length)
    assert.equal(
      run.samples.reduce((n, s) => n + s.inputTokens, 0),
      en.prefixTokens,
    )
  }
  assert.equal(en.editTiming.residentMs.length, 101)
  assert.equal(en.editTiming.processMs.length, 15)
  assert.ok(
    [...en.editTiming.residentMs, ...en.editTiming.processMs].every((t) => Number.isFinite(t) && t > 0),
  )
  en.rows.forEach((row, i) => {
    const [category, q, correct] = bank[i].split('|')
    const index = 'ABCD'.indexOf(row.expected)
    assert.equal(row.expected, report.rows[i].expected)
    assert.equal(row.category, category)
    assert.equal(row.prompt.split('\n')[0], q)
    assert.equal(row.prompt.split('\n')[index + 1], row.expected + ') ' + correct)
    assert.ok(row.prompt.endsWith('Reply with the letter only.'))
    assert.equal(row.controlMaxLogitChange, 0)
    assert.ok(row.maxLogitChange > 0)
    for (const [j, run] of en.timing.entries()) {
      const arm = j === 0 || j === 3 ? row.before : row.after
      const s = run.samples[i]
      assert.equal(s.inputTokens, en.timing[0].samples[i].inputTokens)
      assert.ok(s.totalMs >= s.firstMs && s.firstMs > 0)
      assert.ok(s.emitted >= arm.tokenIds.length && s.emitted <= 8)
      assert.equal(arm.answer, arm.output.match(/^\**([ABCD])(?!\w)/)?.[1] ?? null)
      assert.equal(arm.correct, arm.answer === row.expected)
      assert.ok(Math.abs(arm.nll + Math.log(arm.probabilities[index])) < 1e-10)
    }
  })
})
