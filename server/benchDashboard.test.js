import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable } from 'node:stream'
import { EventEmitter } from 'node:events'
import { benchDashboard, checkedReport, checkedTurns } from './benchDashboard.js'
import { defaultPlan, jobs, seal, currentRegistry } from '../src/home/contracts.js'

const plan = await seal(defaultPlan())
const { digest } = plan
const protocol = 'b'.repeat(64),
  session = 'e'.repeat(32)
const job = jobs(plan)[0]
const tag = 'qw-pilot-' + session.slice(0, 16)
const row = {
  ...job,
  generated: 12,
  reasoning: 10,
  reward: 0,
  end: 'limit',
  tag,
  active: 5,
  wall: 7,
  turns: 1,
}
const live = {
  digest,
  session,
  protocol,
  state: 'running',
  rows: [row],
  current: null,
  holds: [],
  updated: Date.now(),
}
const trace = {
  index: 0,
  tag,
  protocol,
  digest,
  turns: [{ emitted: 12, reasoning: 10, action: 'limit', text: 'fixture', private: 'excluded' }],
}
test('the dashboard drops private fields, rejects cross-plan, inconsistent and duplicate grades', () => {
  const report = checkedReport(plan, { ...live, rows: [{ ...row, secret: 123 }] })
  assert.deepEqual(report.rows, [row])
  for (const entry of [
    { id: 'wrong' },
    { index: 2 },
    { variant: 'H37' },
    { cap: 0 },
    { generated: job.cap + 1 },
    { reasoning: 13 },
    { wall: -1 },
    { reward: NaN },
    { reward: null },
    { end: 'blocked' },
  ])
    assert.throws(() => checkedReport(plan, { ...live, rows: [{ ...row, ...entry }] }))
  for (const field of [
    { digest: protocol },
    { current: job },
    { holds: [job] },
    { state: 'complete' },
    { rows: [row, row] },
  ])
    assert.throws(() => checkedReport(plan, { ...live, ...field }))
})
test('turns require the identical attempt and correct counts and respect capture', async () => {
  const report = checkedReport(plan, live)
  assert.deepEqual(checkedTurns(plan, report, 0, trace).turns, [
    { emitted: 12, reasoning: 10, action: 'limit', text: 'fixture' },
  ])
  for (const field of [
    { tag: 'stale' },
    { protocol: digest },
    { index: 1 },
    { turns: [] },
    { turns: [{ ...trace.turns[0], emitted: 13 }] },
  ])
    assert.throws(() => checkedTurns(plan, report, 0, { ...trace, ...field }))
  const hidden = await seal({ ...defaultPlan(), capture: false })
  const hiddenReport = checkedReport(hidden, { ...live, digest: hidden.digest })
  assert.equal(
    checkedTurns(hidden, hiddenReport, 0, { ...trace, digest: hidden.digest }).turns[0].text,
    undefined,
  )
  const running = checkedReport(plan, {
    ...live,
    rows: [],
    current: { ...job, phase: 'generating', tag, generated: 4, reasoning: 4 },
  })
  assert.equal(checkedTurns(plan, running, 0, trace).turns.length, 1)
})

async function harness(t) {
  const root = await mkdtemp(join(tmpdir(), 'bench-dashboard-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const calls = []
  const handler = benchDashboard(root, {
    async inspect(_, file) {
      calls.push('inspect')
      assert.equal(JSON.parse(await readFile(file)).digest, digest)
      return { ready: true, digest, protocol, holds: [] }
    },
    async start(_, file, d, p) {
      calls.push(['start', d, p])
      return new EventEmitter()
    },
  })
  async function send(url, data, origin = 'http://localhost') {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(data ?? {}))]), {
      url: '/bench/' + url,
      method: data ? 'POST' : 'GET',
      headers: { origin, host: 'localhost', 'content-type': 'application/json' },
    })
    const result = {
      setHeader() {},
      writeHead(s) {
        this.status = s
      },
      end(s) {
        this.data = JSON.parse(s)
      },
    }
    await handler(req, result)
    return result
  }
  return { calls, send, root }
}
test('only explicit same-origin approval of a preflighted digest can dispatch a job, once', async (t) => {
  const { send, calls } = await harness(t)
  assert.equal((await send('check', { plan }, 'http://foreign')).status, 400)
  assert.equal((await send('check', { plan: { ...plan, revision: 8 } })).status, 400)
  assert.equal((await send('check', { plan, padding: '0'.repeat(50000) })).status, 400)
  assert.equal((await send('start', { approve: digest })).status, 400)
  assert.deepEqual(calls, [])
  const { ticket } = (await send('check', { plan })).data
  assert.ok(ticket)
  assert.equal((await send('start', { approve: protocol, ticket })).status, 400)
  assert.deepEqual(calls, ['inspect'])
  assert.equal((await send('start', { approve: digest, ticket })).status, 200)
  assert.equal((await send('start', { approve: digest, ticket })).status, 400)
  assert.deepEqual(calls, ['inspect', ['start', digest, protocol]])
})
test('empty reports remain empty and stop requests bind to the current session', async (t) => {
  const { send, root, calls } = await harness(t)
  assert.equal((await send(digest)).data.live, null)
  const dir = join(root, '.bench-cache', 'bench-v2', digest)
  await mkdir(join(dir, '0'), { recursive: true })
  for (const [name, obj] of [
    ['live', live],
    ['plan', plan],
    ['protocol', { digest: protocol }],
    ['0/reasoning', trace],
  ])
    await writeFile(join(dir, name + '.json'), JSON.stringify(obj))
  assert.equal((await send(digest)).data.live.rows.length, 1)
  assert.equal((await send(digest + '/turns/0')).data.turns[0].text, 'fixture')
  assert.equal((await send('pause', { digest, session: 'stale' })).status, 400)
  assert.equal((await send('pause', { digest, session })).status, 200)
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'stop.json'))), { digest, session })
  assert.deepEqual(calls, [])
})

test('dashboard binds each registered row to its own trial in an extended comparison', async () => {
  const p = await seal({
    ...defaultPlan(),
    ...currentRegistry,
    mode: 'comparison',
    revision: 2,
    variants: ['Original', 'H29', 'H31.4', 'H25.3-E'],
  })
  const rows = jobs(p).map((trial) => ({ ...row, ...trial }))
  const report = { ...live, digest: p.digest, state: 'complete', rows }
  assert.deepEqual(checkedReport(p, report).rows, rows)
  for (const variant of ['H29', 'H33.1', 'Original']) {
    assert.throws(() =>
      checkedReport(p, { ...report, rows: rows.map((r) => (r.index === 2 ? { ...r, variant } : r)) }),
    )
  }
})

test('turn timings are optional, measured from generation start, and separate from trace capture', async () => {
  const hidden = await seal({ ...defaultPlan(), capture: false })
  const report = checkedReport(hidden, { ...live, digest: hidden.digest })
  const read = (timing) =>
    checkedTurns(hidden, report, 0, {
      ...trace,
      digest: hidden.digest,
      turns: [{ ...trace.turns[0], ...timing }],
    }).turns[0]
  assert.deepEqual(read({ first: 0.19, seconds: 2.5 }), {
    emitted: 12,
    reasoning: 10,
    action: 'limit',
    first: 0.19,
    seconds: 2.5,
  })
  assert.equal(Object.hasOwn(read({}), 'first'), false)
  for (const timing of [
    { first: 0.3 },
    { seconds: -1 },
    { first: 4, seconds: 1 },
    { first: NaN, seconds: 10 },
  ])
    assert.throws(() => read(timing))
})
