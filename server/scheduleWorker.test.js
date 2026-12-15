import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, realpath, rm, stat, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { armSchedule, schedulerAlive, waitForSchedule } from './scheduleWorker.mjs'

const id = 'a'.repeat(32)
const scheduled = { id, state: 'scheduled', digest: 'c'.repeat(64), start: 100, deadline: 200 }
async function fixture(t) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'schedule & <test> ')))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dir = join(root, '.bench-cache', 'ud-study-v1', 'schedules-v1', id)
  await mkdir(dir, { recursive: true, mode: 0o700 })
  return { root, dir, file: join(dir, 'once.plist') }
}

test('one local launchd job binds an opaque ID and the installed node with no shell or repeat', async t => {
  const { root, file } = await fixture(t)
  const domain = 'gui/' + process.getuid()
  const calls = []
  let probe = ['path = ' + file, 'state = running', 'pid = 3221']
  const fake = { platform: 'darwin', run: async (cmd, args) => {
    calls.push([cmd, ...args])
    return { stdout: probe.join('\n') }
  } }
  await armSchedule(root, id, fake)
  const xml = await readFile(file, 'utf8')
  assert.equal((await stat(file)).mode & 0o777, 0o600)
  assert.match(xml, /&amp; &lt;test&gt;/)
  assert.match(xml, /<key>RunAtLoad<\/key><true\/>/)
  assert.match(xml, /<key>KeepAlive<\/key><false\/>/)
  assert.match(xml, /<string>\/usr\/bin\/caffeinate<\/string><string>-s<\/string>/)
  assert.ok(xml.includes('<string>' + process.execPath + '</string>'))
  assert.ok(xml.includes('scheduleWorker.mjs</string><string>' + id + '</string>'))
  assert.doesNotMatch(xml, /Interval|--approve|\/bin\/sh/)
  await assert.rejects(armSchedule(root, id, fake), { code: 'EEXIST' })
  assert.deepEqual(calls, [
    ['/bin/launchctl', 'bootstrap', domain, file],
    ['/bin/launchctl', 'print', domain + '/local.qwentum.schedule.' + id],
  ])
  assert.equal(await schedulerAlive(root, id, fake), true)
  for (const index of [0, 1, 2]) {
    const saved = probe
    probe = saved.filter((_, i) => i !== index)
    assert.equal(await schedulerAlive(root, id, fake), false)
    probe = saved
  }
})

test('poll registration until live without repeating bootstrap, then fail closed on timeout', async t => {
  for (const ready of [true, false]) {
    const { root, file } = await fixture(t)
    let submissions = 0, polls = 0
    const run = async (_, [action]) => {
      if (action === 'bootstrap') return submissions++
      const state = ++polls >= 3 && ready ? 'running' : 'waiting'
      return { stdout: `path = ${file}\nstate = ${state}\npid = 3221` }
    }
    const pending = armSchedule(root, id, { platform: 'darwin', run, wait: async () => {} })
    if (ready) await pending
    else await assert.rejects(pending, /did not start/)
    assert.equal(submissions, 1)
    assert.equal(polls, ready ? 3 : 21)
  }
})

test('reject invalid identifiers, linked directories, unsupported platforms and failed registration', async t => {
  const { root, dir } = await fixture(t)
  const linked = 'b'.repeat(32)
  await symlink(dir, join(dir, '..', linked))
  let calls = 0
  const fake = { platform: 'darwin', run: async () => { calls++; throw Error('unavailable') } }
  for (const invalid of [linked, '../' + id, [id], id + '\n']) await assert.rejects(armSchedule(root, invalid, fake))
  await assert.rejects(armSchedule(root, id, { ...fake, platform: 'linux' }))
  assert.equal(calls, 0)
  await assert.rejects(armSchedule(root, id, fake), /unavailable/)
  assert.equal(await schedulerAlive(root, id, fake), false)
})

async function simulate(at, change = () => {}, { fail = false, initial = {} } = {}) {
  const events = []
  const record = { ...scheduled, ...initial }
  await waitForSchedule('fixture', id, {
    readSchedule: async () => record,
    dispatch: async (root, current) => {
      events.push([root, current, at])
      if (fail) throw Error('private')
    },
    failSchedule: async (root, current, state) => events.push([root, current, state]),
  }, {
    now: () => at,
    wait: async delay => {
      events.push(delay)
      at += change(record) ?? delay
    },
  })
  return events
}

test('wait on wall time then dispatch once within the approved minute', async () => {
  assert.deepEqual(await simulate(82613), [15000, 2387, ['fixture', id, 100000]])
  assert.deepEqual(await simulate(159999), [['fixture', id, 159999]])
  assert.deepEqual(await simulate(160000), [['fixture', id, 'missed']])
  assert.deepEqual(await simulate(99999, () => 120000), [1, ['fixture', id, 'missed']])
  assert.deepEqual(await simulate(100000, undefined, { fail: true }), [['fixture', id, 100000], ['fixture', id, 'failed']])
  assert.deepEqual(await simulate(111000, undefined, { initial: { deadline: 111 } }), [['fixture', id, 'missed']])
})

test('waiting for the store to commit never dispatches an arming record', async () => {
  const options = { initial: { state: 'arming' } }
  const activate = record => { record.state = 'scheduled' }
  assert.deepEqual(await simulate(100000, activate, options), [250, ['fixture', id, 100250]])
  assert.deepEqual(await simulate(100000, undefined, options), [...Array(80).fill(250), ['fixture', id, 'failed']])
  assert.deepEqual(await simulate(100000, record => { record.state = 'cancelled' }, options), [250])
})

test('cancelled and superseded IDs abstain, changed parameters fail closed', async () => {
  for (const data of [{ state: 'cancelled' }, { state: 'dispatched' }, { id: 'b'.repeat(32) }])
    assert.deepEqual(await simulate(99999, record => { Object.assign(record, data) }), [1])
  for (const data of [{ start: 101 }, { deadline: 90 }, { digest: 'b'.repeat(64) }])
    assert.deepEqual(await simulate(99999, record => { Object.assign(record, data) }), [1, ['fixture', id, 'failed']])
})
