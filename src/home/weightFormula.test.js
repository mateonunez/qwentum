import test from 'node:test'
import assert from 'node:assert/strict'
import { compileDirection, printDirection, exampleDirection, shuffleId } from './weightFormula.js'
import { nativePlan, runJobs, runScores, validateRun, identity } from './gpqaRun.js'
import { previewDraft, recipe, sealEntries } from './gpqaDraft.js'
import { proposal, editorValues, parseProposal, ref } from './intake.js'

const tokens = compileDirection(exampleDirection)
const formula = { tokens, milliNorm: 120 }
const id = 'P-local-123456ab.v1'
const spec = { id, reference: 'Original', control: shuffleId(id), revision: 'a'.repeat(64), formula }
const run = '12345678-0000-4000-8000-012345678901'

test('Formula syntax supports vector algebra, composition and stable rendering', () => {
  assert.deepEqual(tokens, ['O', 'E', '-', 'C', 'perp'])
  for (const text of [
    'roll(C) * unit(E - O)',
    'tanh(-C * 0.125)',
    'reflect(O, perp(C,E)) + E',
    exampleDirection,
  ]) {
    const program = compileDirection(text)
    assert.deepEqual(compileDirection(printDirection(program)), program)
  }
  for (const source of [
    '',
    'E / O',
    'unit(1)',
    'perp(C)',
    'C + 1',
    '2 * 3',
    'O).foo',
    'C;log(3)',
    'H37',
    'file("E")',
    'E'.repeat(400),
    Array(25).fill('E').join('+'),
  ]) {
    assert.throws(() => compileDirection(source))
  }
})
test('Formula plan matches the worker digest and requires its own control, reference, revision and schema', async () => {
  const p = await nativePlan([spec], 'speed', run)
  assert.equal(p.schema, 'qwentum.gpqa.local.v2')
  assert.equal(p.digest, '277869ba1c579ac554d31e546f881b519b9de30a755e7c533ac533ab1f89172a')
  assert.deepEqual(await validateRun(p), p)
  await assert.rejects(validateRun({ ...p, schema: 'qwentum.gpqa.local.v1' }))
  for (const change of [
    { control: 'H37' },
    { reference: 'H29' },
    { revision: null },
    { strength: 1 },
    { formula: { tokens, milliNorm: 421 } },
    { formula: { tokens: ['__proto__'], milliNorm: 120 } },
  ])
    await assert.rejects(nativePlan([{ ...spec, ...change }], 'speed'))
  const jobs = runJobs(p)
  assert.equal(jobs.length, 93)
  assert.equal(jobs[11].arm, spec.control)
  assert.equal(jobs[33].arm, id)
  const rows = jobs.map((j) => ({
    ...j,
    status: 'correct',
    ms: 30,
    emitted: 4,
    reasoning: 2,
    setupMs: 5,
    rowHash: 'b'.repeat(64),
    protocol: 'c'.repeat(64),
  }))
  assert.equal(runScores(p, rows, 'long')[0].paired, 20)
})
test('Local revisions freeze the formula, stay distinct from interpolation, and retain a reproducible parent', async () => {
  const raw = {
    ...editorValues(),
    it: 'Ipotesi',
    en: 'Hypothesis',
    mechanism: 'geometry',
    control: 'shuffle',
    criterion: 'fewer tokens',
    falsifier: 'loss',
    direction: exampleDirection,
    goal: 'speed',
    milliNorm: '120',
  }
  const item = proposal('hypothesis', raw)
  assert.equal(item.version, 3)
  assert.deepEqual(parseProposal(JSON.stringify(item)), item)
  const next = proposal('hypothesis', { ...editorValues(item), milliNorm: '80' }, item)
  assert.deepEqual(next.parents, [ref(item)])
  assert.equal(next.formula.milliNorm, 80)
  assert.equal(next.goal, 'speed')
  assert.throws(() => parseProposal(JSON.stringify({ ...next, goal: 'auto' })))
  assert.deepEqual(item.formula, formula)
  const rows = [item, next].map((template) => ({ id: ref(template), template }))
  const result = await sealEntries(
    previewDraft([recipe(ref(item), 'H16.3'), recipe(ref(next)), recipe('H37')], rows),
  )
  assert.equal(result[0].reference, 'Original')
  assert.equal(result[0].revision, await identity(item))
  assert.equal(result[0].control, shuffleId(ref(item)))
  assert.deepEqual(result[0].formula, formula)
  assert.equal(runJobs(await nativePlan(result, 'quality')).length, 217)
})
