import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { EventEmitter } from 'node:events'
import { nativePlan, runJobs } from '../src/home/gpqaRun.js'
import { benchDashboard } from './benchDashboard.js'
import { checkedEdits, checkedGPQA, gpqaHistory, gpqaTrace } from './gpqaReport.js'
import { defaultPlan, seal } from '../src/home/contracts.js'

test('Formula preview exposes bounded Q8 aggregates for exactly the candidate and its control', () => {
  const plan = { entries: [{ id: 'p', control: 's', formula: {} }] }
  const p = { changed: 1651, norm: 0.12015 }
  assert.deepEqual(checkedEdits(plan, { p: { ...p, raw: 'private' }, s: p, other: p }), { p, s: p })
  for (const s of [undefined, { ...p, changed: 2049 }, { ...p, norm: Infinity }, { ...p, norm: 0 }])
    assert.throws(() => checkedEdits(plan, { p, s }))
})

const plan = await nativePlan(
  [{ id: 'H29', reference: 'Original', control: 'H37', strength: 100, revision: null }],
  'quality',
)
const { digest } = plan
const protocol = 'a'.repeat(64),
  session = 'a'.repeat(32)
const hashes = { Original: '1'.repeat(64), H37: '2'.repeat(64), H29: '3'.repeat(64) }
const binding = { digest: protocol, hashes }
const jobs = runJobs(plan)
const row = {
  ...jobs[0],
  status: 'correct',
  emitted: 9,
  reasoning: 6,
  firstMs: 2,
  ms: 20,
  wallMs: 35,
  setupMs: 1,
  ended: true,
  sequence: 'f'.repeat(64),
  protocol,
  rowHash: hashes.Original,
}
const raw = {
  digest,
  protocol,
  updated: Date.now(),
  state: 'running',
  session,
  receipt: 'e'.repeat(64),
  rows: [row],
  current: jobs[1],
  generated: 2,
}
async function harness(t) {
  const root = await mkdtemp(join(tmpdir(), 'qw-gpqa-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const calls = []
  const child = new EventEmitter()
  const handler = benchDashboard(root, {
    async inspect(_, file, gpqa) {
      return {
        ready: true,
        digest: JSON.parse(await readFile(file)).digest,
        protocol,
        hashes,
        completed: 0,
        holds: [],
      }
    },
    async start(_, file, id, p, gpqa, until) {
      calls.push([id, p, gpqa, until])
      return child
    },
  })
  async function send(url, data, origin = 'http://localhost') {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(data ?? {}))]), {
      url: '/bench/' + url,
      method: data ? 'POST' : 'GET',
      headers: { host: 'localhost', origin, 'content-type': 'application/json' },
    })
    const reply = {
      setHeader() {},
      writeHead(s) {
        this.status = s
      },
      end(s) {
        this.data = JSON.parse(s)
      },
    }
    await handler(req, reply)
    return reply
  }
  return { root, send, child, calls }
}
test('GPQA needs a same-origin one-use ticket for this exact digest and stopping point, sharing the pilot worker', async (t) => {
  const { send, calls, child } = await harness(t)
  const data = { plan, until: 'short' }
  assert.equal((await send('gpqa/check', data, 'http://other')).status, 400)
  assert.equal((await send('gpqa/check', { plan, until: 'other' })).status, 400)
  const { ticket, ready } = (await send('gpqa/check', data)).data
  assert.ok(ticket && ready)
  assert.deepEqual(calls, [])
  const confirm = { approve: digest, ticket, until: 'short' }
  assert.equal((await send('start', confirm)).status, 400)
  assert.equal((await send('gpqa/start', { ...confirm, until: 'long' })).status, 400)
  assert.equal((await send('gpqa/start', confirm)).status, 200)
  assert.deepEqual(calls, [[digest, protocol, true, 'short']])
  assert.equal((await send('gpqa/' + digest)).data.pending, true)
  assert.equal((await send((await seal(defaultPlan())).digest)).data.gpqaWorker, digest)
  assert.equal((await send('check', { plan: await seal(defaultPlan()) })).data.ready, false)
  child.emit('exit', 0)
  assert.equal((await send('gpqa/start', confirm)).status, 400)
})
test('Project only paired observations and reject invalid state, token ceilings and row drift', () => {
  const report = checkedGPQA(plan, binding, { ...raw, rows: [{ ...row, secret: true }] })
  assert.equal(report.rows[0].secret, undefined)
  for (const change of [
    { state: 'complete' },
    { state: 'short' },
    { digest: protocol },
    { current: jobs[0] },
    { generated: 1025 },
  ])
    assert.throws(() => checkedGPQA(plan, binding, { ...raw, ...change }))
  for (const change of [
    { question: 'E28' },
    { rowHash: hashes.H29 },
    { emitted: 2048 },
    { reasoning: 11 },
    { status: 'missing' },
    { ms: 0 },
    { ended: false },
  ])
    assert.throws(() => checkedGPQA(plan, binding, { ...raw, rows: [{ ...row, ...change }] }))
})
test('Resume discovery from disk, restrict traces to matching attempts and pause only the current session', async (t) => {
  const { root, send } = await harness(t)
  const dir = join(root, '.bench-cache', 'gpqa-home-v1', digest)
  const put = (file, data) => writeFile(join(dir, file + '.json'), JSON.stringify(data))
  await mkdir(dir, { recursive: true })
  await put('plan', plan)
  await put('protocol', binding)
  await put('live', { ...raw, updated: Date.now() })
  assert.equal((await gpqaHistory(root)).items[0].done, 1)
  const prefix = 'gpqa/' + digest + '/turns/'
  assert.equal((await send(prefix + 0)).status, 400)
  await put('trace-0', { protocol, sequence: row.sequence, text: 'fixture', job: jobs[0] })
  assert.equal((await send(prefix + 0)).data.text, 'fixture')
  await put('trace-1', { protocol, session: 'old', text: 'stale', job: jobs[1] })
  await assert.rejects(gpqaTrace({ dir, plan, live: raw }, 1))
  assert.equal((await send('gpqa/pause', { digest, session: 'other' })).status, 400)
  assert.equal((await send('gpqa/pause', { digest, session })).status, 200)
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'stop.json'))), { digest, session })
})
