import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import campaign from '../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import { taskDraft, seal } from '../src/home/contracts.js'
import { udCampaign } from './benchDashboard.js'

test('local handoff admits only bound plans and never exports private worker metadata', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ud-queue-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dir = join(root, '.bench-cache', 'ud-study-v1')
  const runs = join('runs', campaign.digest)
  const save = (name, value) => writeFile(join(dir, name + '.json'), JSON.stringify(value), { mode: 0o600 })
  assert.deepEqual(await udCampaign(root), { state: null, extended: false, tasks: null })
  await mkdir(join(dir, runs), { recursive: true })
  const pointer = { source: campaign.previous, next: campaign.digest, state: 'waiting', updated: 1, session: 'secret' }
  await save('handoff', pointer)
  assert.deepEqual(await udCampaign(root), { state: 'stale', extended: false, tasks: null })
  await save('handoff', { ...pointer, next: campaign.previous })
  await assert.rejects(udCampaign(root))
  await save('handoff', { ...pointer, updated: Date.now() })
  assert.equal((await udCampaign(root)).state, 'waiting')
  const tasks = await seal(taskDraft())
  await save('tasks', tasks)
  await assert.rejects(udCampaign(root))
  await save(join(runs, 'protocol'), { digest: 'c'.repeat(64) })
  await save('handoff', { ...pointer, state: 'transfer' })
  assert.deepEqual(await udCampaign(root), { state: 'transfer', extended: true, tasks })
  await save('tasks', { ...tasks, turnCap: 1 })
  await assert.rejects(udCampaign(root))
})

test('development progress is local, ungraded and independent of the approved campaign', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ud-research-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dir = join(root, '.bench-cache', 'ud-study-v1')
  const study = 'b'.repeat(64)
  const base = join('future-native', study)
  const save = (name, value) => writeFile(join(dir, name + '.json'), JSON.stringify(value), { mode: 0o600 })
  await mkdir(join(dir, base), { recursive: true })
  await save('future-native/current', { study, source: campaign.digest, expires: Date.now() + 60000 })
  assert.equal((await udCampaign(root)).research, undefined)
  const runs = join('runs', campaign.digest)
  await mkdir(join(dir, runs), { recursive: true })
  await save(join(runs, 'protocol'), { digest: 'c'.repeat(64) })
  const read = async () => {
    const { research, ...visible } = await udCampaign(root)
    assert.deepEqual(visible, { state: null, extended: true, tasks: null })
    return research
  }
  assert.deepEqual(await read(), { phase: 'planned' })
  const updated = Math.floor(Date.now() / 1000)
  const state = { study, phase: 'pilot', completed: 3, total: 18, updated, deadline: updated + 1800, secret: 'private' }
  const set = patch => save(join(base, 'state'), { ...state, ...patch })
  await set({})
  assert.deepEqual(await read(), { phase: 'pilot', completed: 3, total: 18 })
  await set({ updated: updated - 1900 })
  assert.deepEqual(await read(), { phase: 'review' })
  for (const patch of [{ study: campaign.digest }, { phase: 'unknown' }, { total: 19 }, { completed: 19 }]) {
    await set(patch)
    assert.deepEqual(await read(), { phase: 'unavailable' })
  }
  const done = { phase: 'complete', completed: 0, total: 0 }
  await set(done)
  const outputs = { calibration: study, pilot: study }
  await save(join(base, 'complete'), { study, outputs })
  assert.deepEqual(await read(), { phase: 'unavailable' })
  await save(join(base, 'complete'), { study, outputs: { ...outputs, exact: study } })
  assert.deepEqual(await read(), done)
})
