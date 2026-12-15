// Loopback-only control surface. Never accept executable paths, shell commands or arbitrary task IDs.
import { lstat, readFile, mkdir, open, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { udOverview } from './udStudy.js'
import { researchInbox, confirmationPool, localConfirmation } from './researchInbox.js'
import campaign from '../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import budget from '../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import future from '../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import series from '../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import metal from '../benchmark/bench-ud-v1.json' with { type: 'json' }
import baseline from '../benchmark/bench-baseline-plan.json' with { type: 'json' }
import pilot from '../benchmark/bench-ud-pilot.json' with { type: 'json' }
import { createHash, randomBytes } from 'node:crypto'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { checkedEdits, checkedHashes, gpqaHistory, gpqaSnapshot, gpqaTrace } from './gpqaReport.js'
import { runJobs, validateRun } from '../src/home/gpqaRun.js'
import { jobs, validate } from '../src/home/contracts.js'

const sha = /^[a-f0-9]{64}$/
const states = [
  'checking',
  'running',
  'preparing',
  'paused',
  'complete',
  'power',
  'storage',
  'pressure',
  'watchdog',
  'review',
  'error',
  'interrupted',
  'stopped',
  'blocked',
]
const counters = ['generated', 'reasoning', 'inputs', 'turns', 'expected', 'passed']
const seconds = ['active', 'wall', 'toolSeconds', 'verifySeconds']
const labels = ['phase', 'reason', 'end', 'tag']
const token = () => randomBytes(24).toString('hex')
const check = (ok) => {
  if (!ok) throw Error('Rejected')
}
const count = (n) => Number.isSafeInteger(n) && n >= 0
const json = async (file) => JSON.parse(await readFile(file, 'utf8'))
const base = (root) => join(root, '.bench-cache', 'bench-v2')

// Only count bytes at the fixed local paths. File presence cannot authorize a run.
export async function installProgress(dir) {
  async function size(name) {
    try {
      const file = await lstat(join(dir, name))
      check(file.isFile())
      return file.size
    } catch (e) {
      if (e.code === 'ENOENT') return null
      throw e
    }
  }
  let bytes = 0, total = 0, complete = true
  for (const part of metal.shards) {
    const final = await size(part.file)
    const present = final ?? await size(part.file + '.part') ?? 0
    check(present <= part.bytes)
    complete &&= final === part.bytes
    total += part.bytes
    bytes += present
  }
  return { bytes, total, staged: complete && (await size('receipt.json')) > 0 }
}

export function checkedReport(plan, live) {
  const list = jobs(plan)
  check(
    live.digest === plan.digest &&
      sha.test(live.protocol) &&
      states.includes(live.state) &&
      count(live.updated),
  )
  check(typeof live.session === 'string' && /^[a-f0-9]{12,128}$/.test(live.session))
  const seen = new Set()
  function row(r, graded = false) {
    const job = list[r.index]
    check(job && Object.keys(job).every((k) => job[k] === r[k]) && !seen.has(r.index))
    seen.add(r.index)
    const result = { ...job }
    for (const k of [...counters, ...seconds])
      if (r[k] != null) {
        check(counters.includes(k) ? count(r[k]) : Number.isFinite(r[k]) && r[k] >= 0)
        result[k] = r[k]
      }
    for (const k of labels)
      if (r[k] != null) {
        check(typeof r[k] === 'string' && r[k].length <= 160)
        result[k] = r[k]
      }
    if (graded) {
      check(
        r.generated > 0 &&
          r.active > 0 &&
          r.wall >= r.active &&
          count(r.turns) &&
          r.turns > 0 &&
          typeof r.tag === 'string',
      )

      check(['submitted', 'invalid', 'limit', 'turns', 'prefill', 'timeout'].includes(r.end))
      check(
        Number.isFinite(r.reward) &&
          r.reward >= 0 &&
          r.reward <= 1 &&
          count(r.generated) &&
          count(r.reasoning),
      )
      if (job.suite.startsWith('gpqa-')) {
        const status = { submitted: r.reward ? 'correct' : 'wrong', invalid: 'invalid', limit: 'unfinished' }
        check(r.gpqaStatus === status[r.end] && typeof r.naturalEnd === 'boolean')
        check(r.naturalEnd || r.generated === job.cap)
        result.gpqaStatus = r.gpqaStatus
        result.naturalEnd = r.naturalEnd
      }
      if (job.suite === 'baseline' || job.suite.startsWith('gpqa-')) {
        check(count(r.repeatTokens) && r.repeatTokens <= r.reasoning)
        check(['submitted', 'invalid', 'limit'].includes(r.end) && [0, 1].includes(r.reward))
        check(r.reward === 0 || r.end === 'submitted')
        result.repeatTokens = r.repeatTokens
      }
      result.reward = r.reward
    }
    check(!(r.generated > job.cap || r.reasoning > r.generated))
    return result
  }
  const rows = live.rows.map((r) => row(r, true)),
    holds = live.holds.map((r) => row(r))
  const current = live.current ? row(live.current) : null
  check(live.state !== 'complete' || rows.length === list.length)
  return {
    digest: plan.digest,
    protocol: live.protocol,
    state: live.state,
    session: live.session,
    updated: live.updated,
    rows,
    holds,
    current,
  }
}

export function checkedTurns(plan, live, index, data) {
  const row =
    live.rows.find((r) => r.index === index) ?? (live.current?.index === index ? live.current : null)
  check(
    row?.tag &&
      data.tag === row.tag &&
      data.index === index &&
      data.protocol === live.protocol &&
      data.digest === plan.digest,
  )
  check(Array.isArray(data.turns) && data.turns.length <= 256)
  let sum = 0,
    thought = 0
  const turns = data.turns.map(({ emitted, reasoning, action, text, omitted, clipped, first, seconds }) => {
    check(count(emitted) && emitted <= plan.turnCap && count(reasoning) && reasoning <= emitted)
    check(['run', 'submit', 'limit', 'invalid', 'generating'].includes(action))
    sum += emitted
    thought += reasoning
    check(!plan.capture || typeof text === 'string')
    if (seconds != null) check(Number.isFinite(seconds) && seconds > 0)
    if (first != null) check(Number.isFinite(first) && first >= 0 && first <= seconds)
    return {
      emitted,
      reasoning,
      action,
      ...(plan.capture ? { text } : {}),
      ...(seconds != null ? { seconds } : {}),
      ...(first != null ? { first } : {}),
      ...(count(omitted) ? { omitted, clipped: clipped === true } : {}),
    }
  })
  check(
    sum <= row.cap &&
      (live.current === row && live.state === 'running' && row.phase !== 'verifying'
        ? sum >= row.generated && thought >= row.reasoning
        : sum === row.generated && thought === row.reasoning && turns.length === row.turns),
  )
  return { index, tag: row.tag, protocol: live.protocol, digest: plan.digest, turns }
}

// Matches benchmark/repetition.py. This second detector runs only on finished, local sequences.
export function longRepeat(ids, limit) {
  let best = null
  for (let period = 1; period * 3 <= limit; period++) {
    let count = period
    for (let i = period; i < limit; i++) {
      count = ids[i] === ids[i - period] ? count + 1 : period
      if (count >= 128 && count >= 3 * period && count > (best?.length ?? 0)) {
        best = { period, length: count, start: i + 1 - count }
      }
    }
  }
  return best
}

const repeatCache = new Map()
async function scanCompleted(dir, plan, live, row) {
  const key = JSON.stringify([dir, plan.digest, live.protocol, row.index, row.tag])
  if (!repeatCache.has(key)) {
    const data = await json(join(dir, String(row.index), 'reasoning.json'))
    checkedTurns(plan, live, row.index, data)
    check(data.turns.length === 1)
    const { tokenIds, sequenceHash } = data.turns[0]
    check(Array.isArray(tokenIds) && tokenIds.length === row.generated && tokenIds.every(count))
    check(createHash('sha256').update(JSON.stringify(tokenIds)).digest('hex') === sequenceHash)
    if (repeatCache.size >= 4096) repeatCache.clear()
    const scan = { repeatScan: longRepeat(tokenIds, row.reasoning) }
    if (plan.digest === future.digest) scan.closes = tokenIds.filter(id => id === 248069).length
    repeatCache.set(key, scan)
  }
  Object.assign(row, repeatCache.get(key))
}

// Only report counts of covered pairs. Never return the observed alternatives or answer keys.
async function passiveCoverage(dir, live) {
  const panels = {}
  for (const row of live.rows) {
    if (row.variant !== future.observation.arm) continue
    const result = await optional(join(dir, String(row.index), 'result.json'))
    check(result?.tag === row.tag && result.protocol === live.protocol && result.job.index === row.index &&
      result.job.cap === row.cap && result.reward === row.reward && count(row.closes) &&
      result.job.id === row.id && result.job.variant === row.variant && result.job.suite === row.suite &&
      result.gpqaStatus === row.gpqaStatus && result.closes === row.closes)
    const totals = panels[row.suite] ??= { graded: 0, comparable: 0, terminal: 0, history: 0, fourth: 0 }
    totals.graded++
    if (result.coverage === null) continue
    check(['correct', 'wrong'].includes(row.gpqaStatus))
    totals.comparable++
    for (const k of ['terminal', 'history', 'fourth']) {
      check(typeof result.coverage?.[k] === 'boolean')
      if (result.coverage[k]) totals[k]++
    }
  }
  return panels
}

async function optional(file) {
  try {
    const stat = await lstat(file)
    check(stat.isFile() && stat.uid === process.getuid() && !(stat.mode & 0o077) && stat.size <= 262144)
    return await json(file)
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    return null
  }
}

// Return bounded development counters only. A research receipt can never supply campaign grades.
async function udResearch(dir) {
  const root = join(dir, 'future-native')
  const ref = await optional(join(root, 'current.json'))
  if (!ref) return null
  check(ref.source === campaign.digest && typeof ref.study === 'string' && sha.test(ref.study) && count(ref.expires))
  const folder = join(root, ref.study)
  const status = await optional(join(folder, 'state.json'))
  if (!status) return ref.expires > Date.now() ? { phase: 'planned' } : null
  const stages = { preparing: 0, calibration: 6, pilot: 18, serial: 1, text: 1, signs: 1, repeat: 1, complete: 0, review: 0 }
  check(status.study === ref.study && typeof status.phase === 'string' && Object.hasOwn(stages, status.phase))
  const { phase, completed, total, updated } = status
  check(total === stages[phase] && count(completed) && completed <= total && count(updated)
    && count(status.deadline) && updated <= Math.ceil(Date.now() / 1000))
  if (phase === 'complete') {
    const receipt = await optional(join(folder, 'complete.json'))
    check(receipt?.study === ref.study && ['calibration', 'pilot', 'exact'].every(k =>
      typeof receipt.outputs?.[k] === 'string' && sha.test(receipt.outputs[k])))
  } else if (Date.now() > status.deadline * 1000 || Date.now() - updated * 1000 > 1800_000) {
    return { phase: 'review' }
  }
  return { phase, completed, total }
}

// A queue pointer can select a view, never grant permission or supply grades.
export async function udCampaign(root) {
  const dir = join(root, '.bench-cache', 'ud-study-v1')
  const [handoff, plan, second] = await Promise.all([
    optional(join(dir, 'handoff.json')), optional(join(dir, 'tasks.json')),
    optional(join(dir, 'runs', campaign.digest, 'protocol.json')),
  ])
  if (handoff) check(handoff.source === series.digest && handoff.next === campaign.digest &&
    ['waiting', 'screening', 'transfer', 'review', 'finished'].includes(handoff.state) &&
    count(handoff.updated))
  if (second) check(typeof second.digest === 'string' && sha.test(second.digest))
  if (plan) check(plan.version === 6 && (await validate(plan)).digest === plan.digest && second)
  const waiting = handoff?.state === 'waiting' && Date.now() - handoff.updated > 45000
  const research = second && await udResearch(dir).catch(() => ({ phase: 'unavailable' }))
  return { state: waiting ? 'stale' : handoff?.state ?? null, extended: !!second, tasks: plan,
    ...(research && { research }) }
}

async function snapshot(root, digest) {
  check(typeof digest === 'string' && sha.test(digest))
  const local = [series.digest, campaign.digest, future.digest, budget.digest].includes(digest) ||
    (await optional(join(root, '.bench-cache', 'ud-study-v1', 'tasks.json')))?.digest === digest
  const dir = local
    ? join(root, '.bench-cache', 'ud-study-v1', 'runs', digest)
    : join(base(root), digest)
  const raw = await json(join(dir, 'live.json')).catch((e) => {
    if (e.code === 'ENOENT') return null
    throw e
  })
  if (!raw) return {}
  const plan = await validate(await json(join(dir, 'plan.json')))
  check(plan.digest === digest && (await json(join(dir, 'protocol.json'))).digest === raw.protocol)
  check(local === (plan.version >= 5))
  const live = checkedReport(plan, raw)
  if (plan.capture && plan.lanes[0].suite.startsWith('gpqa-')) {
    for (const row of live.rows) {
      // A missing private trace leaves this separate diagnostic unmeasured.
      await scanCompleted(dir, plan, live, row).catch(() => {})
    }
  }
  if (digest === future.digest) live.coverage = await passiveCoverage(dir, live).catch(() => null)
  return { dir, plan, live }
}

async function save(root, plan, gpqa) {
  const dir = join(root, '.bench-cache', 'bench-plans')
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const file = join(dir, (gpqa ? 'gpqa-' : '') + plan.digest + '.json')
  try {
    await writeFile(file, JSON.stringify(plan) + '\n', { flag: 'wx', mode: 0o600 })
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
  }
  check((await (gpqa ? validateRun : validate)(await json(file))).digest === plan.digest)
  return file
}

const uv = '/opt/homebrew/bin/uv'
function command(root, file, gpqa) {
  const args = [
    'run',
    '--offline',
    '--no-project',
    '--python',
    '3.12',
    '--index-url',
    'https://pypi.org/simple',
    '--with',
    'numpy==2.5.5',
    '--with',
    'tokenizers==0.23.3',
    'python',
    '-B',
    '-u',
    gpqa ? 'benchmark/home_gpqa.py' : 'benchmark/bench_runner.py',
    '--plan',
    file,
  ]
  const env = {
    HOME: process.env.HOME,
    LANG: 'en_US.UTF-8',
    PATH: '/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin',
    OMP_NUM_THREADS: '1',
    OPENBLAS_NUM_THREADS: '1',
    VECLIB_MAXIMUM_THREADS: '1',
  }
  return { args, options: { cwd: root, env } }
}
async function inspect(root, file, gpqa) {
  const { args, options } = command(root, file, gpqa)
  const result = await promisify(execFile)(uv, [...args, '--check'], { ...options, timeout: 60000 }).catch(
    (err) => {
      if (err.stdout) return err
      throw err
    },
  )
  const report = JSON.parse(result.stdout)
  if (result.code) report.ready = false
  return report
}
async function start(root, file, digest, protocol, gpqa, until) {
  const { args, options } = command(root, file, gpqa)
  if (gpqa) args.push('--until', until)
  const log = await open(file + '.log', 'a', 0o600)
  try {
    const child = spawn(uv, [...args, '--run', '--approve', digest, '--protocol', protocol], {
      ...options,
      stdio: ['ignore', log.fd, log.fd],
      detached: true,
    })
    await new Promise((ok, fail) => {
      child.once('spawn', ok)
      child.once('error', fail)
    })
    child.unref()
    return child
  } finally {
    await log.close()
  }
}
async function body(req) {
  check(
    req.headers['content-type'] === 'application/json' && req.headers.origin === 'http://' + req.headers.host,
  )
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    check(size <= 32768)
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

// Tokens are process-local, single-use, short-lived and specific to the checked plan.
export function benchDashboard(root, services = { inspect, start }) {
  let grant,
    worker,
    launching = false,
    last
  return async (req, res) => {
    const send = (data, status = 200) => {
      res.writeHead(status)
      res.end(JSON.stringify(data))
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    try {
      if (req.url === '/bench/confirmation-review' && req.method === 'GET')
        return send({ report: await localConfirmation(root) })
      if (req.url === '/bench/research-inbox' && req.method === 'GET') {
        const [inbox, pool] = await Promise.allSettled([researchInbox(root), confirmationPool(root)])
        return send({ ...inbox.value, pool: pool.value ?? null, poolError: pool.status === 'rejected',
          inboxError: inbox.status === 'rejected' })
      }
      if (req.url === '/bench/ud-campaign' && req.method === 'GET')
        return send(await udCampaign(root))
      if (req.url === '/bench/ud-development' && req.method === 'GET')
        return send({ summary: await udOverview(root) })
      const gpqa = req.url.startsWith('/bench/gpqa/')
      const url = gpqa ? req.url.replace('/bench/gpqa/', '/bench/') : req.url
      const get = gpqa ? gpqaSnapshot : snapshot
      if (gpqa && url === '/bench/runs' && req.method === 'GET')
        return send({ ...(await gpqaHistory(root)), worker: worker?.gpqa ? worker.digest : null })
      const route = /^\/bench\/([a-f0-9]{64})(?:\/turns\/(0|[1-9]\d{0,3}))?$/.exec(url)
      if (route && req.method === 'GET') {
        const [, digest, index] = route
        const { dir, plan, live } = await get(root, digest)
        if (index == null) {
          const showInstall = !gpqa && !live && [baseline.digest, pilot.digest].includes(digest)
          const installation = showInstall
            ? await installProgress(join(homedir(), '.local/share/qwentum', metal.id)).catch(() => null)
            : null
          return send({
            ...(installation && { installation }),
            ...(gpqa && plan ? { plan } : {}),
            live: live ?? null,
            pending: worker?.digest === digest,
            other: worker && worker.digest !== digest ? worker.digest : null,
            ...(worker?.gpqa ? { gpqaWorker: worker.digest } : {}),
            failed: last?.digest === digest && last.failed,
          })
        }
        check(live)
        if (gpqa) return send(await gpqaTrace({ dir, plan, live }, +index))
        return send(checkedTurns(plan, live, +index, await json(join(dir, index, 'reasoning.json'))))
      }
      check(req.method === 'POST')
      const data = await body(req)
      if (url === '/bench/pause') {
        const { dir, live } = await get(root, data.digest)
        check(
          live &&
            live.session === data.session &&
            ['running', 'preparing', 'power', 'checking'].includes(live.state) &&
            Date.now() - live.updated < 45000,
        )
        const tmp = join(dir, 'stop-' + token() + '.tmp')
        await writeFile(tmp, JSON.stringify({ digest: data.digest, session: live.session }), {
          flag: 'wx',
          mode: 0o600,
        })
        await rename(tmp, join(dir, 'stop.json'))
        return send({ requested: true })
      }
      if (url === '/bench/check') {
        const plan = await (gpqa ? validateRun : validate)(data.plan)
        // The sealed series uses its own operator CLI. Never write it into bench-v2.
        check(gpqa || plan.version < 5)
        const until = gpqa ? data.until : null
        if (gpqa) check(['short', 'long'].includes(until))
        const file = await save(root, plan, gpqa)
        const result = await services.inspect(root, file, gpqa)
        check(result.digest === plan.digest && Array.isArray(result.holds))
        let proof = {}
        if (gpqa && result.ready === true) {
          const expected = runJobs(plan).filter((j) => until === 'long' || j.lane === 'short').length
          check(count(result.completed) && result.completed < expected)
          proof = {
            hashes: checkedHashes(plan, result.hashes),
            completed: result.completed,
            diagnostics: checkedEdits(plan, result.diagnostics),
          }
        }
        const ready =
          result.ready === true && sha.test(result.protocol) && !result.holds.length && !worker && !launching
        grant = ready
          ? {
              file,
              gpqa,
              until,
              digest: plan.digest,
              protocol: result.protocol,
              ticket: token(),
              expires: Date.now() + 120000,
            }
          : null
        return send({
          ...proof,
          ready,
          ticket: grant?.ticket,
          protocol: result.protocol,
          holds: result.holds.map(({ suite, id, reason }) => ({ suite, id, reason })),
          busy: !!worker || launching,
        })
      }
      check(
        url === '/bench/start' &&
          grant &&
          grant.gpqa === gpqa &&
          (!gpqa || data.until === grant.until) &&
          grant.ticket === data.ticket &&
          grant.digest === data.approve &&
          Date.now() < grant.expires &&
          !worker &&
          !launching,
      )
      const { file, digest, protocol, until } = grant
      grant = null
      launching = true
      try {
        const child = await services.start(root, file, digest, protocol, gpqa, until)
        last = null
        worker = { digest, gpqa }
        child.once('exit', (code) => {
          worker = null
          last = { digest, failed: code !== 0 }
        })
        return send({ requested: true })
      } finally {
        launching = false
      }
    } catch {
      send({ error: 'unavailable' }, 400)
    }
  }
}
