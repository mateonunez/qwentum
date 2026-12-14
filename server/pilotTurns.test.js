import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completedTurns, liveTurns, pilotTurns } from './pilotTurns.js'

const row = {
  suite: 'nl2repo',
  id: 'cookiecutter',
  cap: 4096,
  turns: 2,
  generated: 12,
  reasoning: 9,
  end: 'limit',
}
const receipt = {
  ...row,
  job: [row.suite, row.id, row.cap],
  digest: 'bound',
  trace: [
    { emitted: 5, reasoning: 2, action: 'run', sequenceHash: 'private' },
    { emitted: 7, reasoning: 7, action: 'invalid', promptHash: 'private' },
  ],
}
test('only allowlisted counters reach the inspector and a cutoff stays distinct from a rejected action', () => {
  assert.deepEqual(completedTurns(receipt, row, 'bound'), [
    { emitted: 5, reasoning: 2, action: 'run' },
    { emitted: 7, reasoning: 7, action: 'limit' },
  ])
  for (const patch of [
    { digest: 'wrong' },
    { job: ['nl2repo', 'other', 4096] },
    { trace: [] },
    { trace: [receipt.trace[0], { ...receipt.trace[1], action: 'private' }] },
  ])
    assert.equal(completedTurns({ ...receipt, ...patch }, row, 'bound'), null)
  assert.equal(completedTurns(receipt, { ...row, generated: 13 }, 'bound'), null)
})
test('ungraded telemetry never estimates reasoning or accepts a mismatched turn count', () => {
  const log =
    'strata serve: prompt 350 tokens = 0 reused + 350 read in 13 ms (5 tok/s), 5 generated in 42 ms, private'
  const live = { ...row, inputs: 900 }
  assert.deepEqual(liveTurns(log, live), [{ emitted: 5 }, { emitted: 7, active: true }])
  assert.equal(liveTurns('', live), null)
  assert.equal(liveTurns(log, { ...live, generated: 4 }), null)
})
test('only planned pilot identifiers can reach the filesystem', async () => {
  for (const path of [
    'nl2repo/../4096',
    'constructor/cookiecutter/4096',
    'nl2repo/unknown/4096',
    'nl2repo/cookiecutter/123',
  ])
    assert.equal(await pilotTurns('/nonexistent', '/original-turns/' + path), null)
})

test('the live sample carries its own turn counts and keeps verifier holds out of graded rows', async (t) => {
  const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { pilotReport } = await import('./pilotTurns.js')
  const { default: nights } = await import('../benchmark/transfer-nights-v1.json', { with: { type: 'json' } })
  const root = await mkdtemp(join(tmpdir(), 'qw-turns-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  assert.equal(await pilotReport(root), null)
  const dir = join(root, '.bench-cache/original-night-v2')
  const job = join(dir, receipt.job.join('-'))
  await mkdir(job, { recursive: true })
  const save = (path, json) => writeFile(path, JSON.stringify(json))
  const feed = {
    pilot: nights.pilot,
    digest: receipt.digest,
    updated: Date.now(),
    state: 'running',
    rows: [],
    holds: [],
    current: {
      suite: row.suite,
      id: row.id,
      cap: row.cap,
      turns: 2,
      generated: 12,
      inputs: 800,
      phase: 'generating',
    },
  }
  const snapshot = () => save(join(dir, 'live.json'), feed)
  await snapshot()
  await save(join(dir, 'protocol.json'), { digest: receipt.digest })
  await save(join(dir, 'request.json'), { tag: 'current', digest: receipt.digest })
  await save(join(job, 'progress.json'), { tag: 'current', turns: 2, generated: 14 })
  await writeFile(join(job, 'engine.log'), 'strata serve: prompt 350 tokens = 350 read, 5 generated in 42 ms')
  assert.deepEqual((await pilotReport(root)).current.turnData, [{ emitted: 5 }, { emitted: 7, active: true }])
  await save(join(job, 'progress.json'), { tag: 'old', turns: 2, generated: 12 })
  assert.equal((await pilotReport(root)).current.turnData, null)
  feed.current = { ...row, phase: 'verifying' }
  await save(join(job, 'checkpoint.json'), receipt)
  await snapshot()
  const turns = completedTurns(receipt, row, feed.digest)
  assert.deepEqual((await pilotReport(root)).current.turnData, turns)
  feed.holds = [{ suite: row.suite, id: row.id, cap: row.cap, reason: 'infrastructure' }]
  feed.current = null
  await snapshot()
  assert.deepEqual(await pilotTurns(root, '/original-turns/nl2repo/cookiecutter/4096'), turns)
  assert.equal((await pilotReport(root)).rows.length, 0)
})
