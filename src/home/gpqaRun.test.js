import test from 'node:test'
import assert from 'node:assert/strict'
import { nativePlan, runArms, validateRun, runJobs, runScores } from './gpqaRun.js'

const mix = { id: 'Mix-H37-75', reference: 'Original', control: 'H37', strength: 75, revision: null }
const trial = await nativePlan([mix], 'quality', '12345678-0000-4000-8000-012345678901')
test('Native GPQA matches the Python fixture and never carries executable inputs', async () => {
  assert.equal(trial.digest, 'fb775df2549473b17d3f63b7b5057ebf6d9f414c1264bd2ac2589f4bdf2bccf9')
  assert.deepEqual(await validateRun(trial), trial)
  for (const change of [{ command: 'x' }, { goal: 'speed' }, { schema: 'other' }])
    await assert.rejects(validateRun({ ...trial, ...change }))
  for (const change of [
    { id: 'H37' },
    { id: 'H29' },
    { id: 'H33.1' },
    { id: 'P-local-aabb22ee.v1' },
    { strength: 0 },
    { strength: 0.1 },
    { control: 'Original' },
    { path: 'untrusted' },
  ])
    await assert.rejects(nativePlan([{ ...mix, ...change }], 'quality'))
  const proposal = { ...mix, id: 'P-local-aabb22ee.v1', revision: 'a'.repeat(64) }
  await nativePlan([proposal], 'quality')
  await assert.rejects(nativePlan([proposal, mix], 'quality'), /duplicate/)
})
test('Short before Long, shared controls run once on each panel, Long reverses order', async () => {
  const p = await nativePlan([mix, { ...mix, id: 'H29', strength: 100 }], 'quality')
  assert.deepEqual(runArms(p.entries), ['Original', 'H37', 'Mix-H37-75', 'H29'])
  const tasks = runJobs(p)
  assert.equal(tasks.length, 124)
  assert.equal(tasks[43].question, 'E92')
  assert.deepEqual(tasks[44], { lane: 'long', question: 'E32', arm: 'H29', cap: 4096 })
  assert.equal(tasks.at(-1).arm, 'Original')
})
test('No decision on partial triples or incomplete panels', () => {
  const rows = runJobs(trial).map((job) => ({
    ...job,
    status: job.arm === mix.id ? 'correct' : 'wrong',
    ms: 84,
    setupMs: 1,
    reasoning: 20,
    emitted: 23,
    rowHash: 'c'.repeat(64),
    protocol: 'b'.repeat(64),
  }))
  assert.equal(runScores(trial, rows.slice(0, 22), 'short')[0].main, undefined)
  const partial = runScores(trial, rows.slice(0, 23), 'short')[0]
  assert.equal(partial.paired, 1)
  assert.equal(partial.reason, null)
  const [long] = runScores(trial, rows, 'long')
  assert.equal(long.main.fixes, 20)
  assert.equal(long.versus.fixes, 20)
  assert.equal(long.reason, 'fresh')
})
