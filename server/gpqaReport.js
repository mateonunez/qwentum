// Private Home reports. Only return validated counters and the requested trace.
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { runArms, runJobs, validateRun } from '../src/home/gpqaRun.js'

const states = [
  'preparing',
  'running',
  'short',
  'paused',
  'pressure',
  'power',
  'storage',
  'complete',
  'error',
]
const hex = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
function check(ok) {
  if (!ok) throw Error('Rejected GPQA report')
}
const read = async (p) => JSON.parse(await readFile(p, 'utf8'))
const base = (root) => join(root, '.bench-cache', 'gpqa-home-v1')
const count = (v) => Number.isSafeInteger(v) && v >= 0
const matches = (actual, job) => actual && job && Object.keys(job).every((k) => actual[k] === job[k])

export function checkedEdits(plan, measurements) {
  return Object.fromEntries(
    plan.entries
      .filter((e) => e.formula)
      .flatMap((e) => [e.id, e.control])
      .map((id) => {
        const { norm, changed } = measurements[id]
        check(Number.isFinite(norm) && norm > 0 && count(changed) && changed > 0 && changed <= 2048)
        return [id, { norm, changed }]
      }),
  )
}

export function checkedHashes(plan, hashes) {
  const entries = runArms(plan.entries).map((arm) => [arm, hashes[arm]])
  check(
    entries.every(([, hash]) => hex(hash)) &&
      new Set(entries.map(([, hash]) => hash)).size === entries.length,
  )
  return Object.fromEntries(entries)
}

export function checkedGPQA(plan, binding, raw) {
  const jobs = runJobs(plan)
  const { digest, protocol, updated, session, state, generated, receipt } = raw
  const hashes = checkedHashes(plan, binding.hashes)
  check(
    digest === plan.digest && hex(protocol) && protocol === binding.digest && count(updated) && hex(receipt),
  )
  check(typeof session === 'string' && /^[a-f0-9]{32}$/.test(session) && states.includes(state))
  const rows = raw.rows.map((r, i) => {
    const job = jobs[i]
    check(matches(r, job) && r.protocol === protocol && r.rowHash === hashes[job.arm])
    const { status, emitted, reasoning, ms, wallMs, setupMs, firstMs, sequence, ended, rowHash } = r
    check(
      ['correct', 'wrong', 'invalid', 'unfinished'].includes(status) &&
        typeof ended === 'boolean' &&
        hex(sequence),
    )
    check(count(emitted) && emitted > 0 && emitted <= job.cap && count(reasoning) && reasoning <= emitted)
    check(ended || (emitted === job.cap && ['unfinished', 'invalid'].includes(status)))
    check(
      [ms, wallMs, setupMs, firstMs].every(Number.isFinite) &&
        firstMs > 0 &&
        ms >= firstMs &&
        wallMs >= ms &&
        setupMs >= 0,
    )
    return {
      ...job,
      status,
      emitted,
      reasoning,
      ms,
      wallMs,
      setupMs,
      firstMs,
      sequence,
      ended,
      rowHash,
      protocol,
    }
  })
  const current = raw.current ? jobs[rows.length] : null
  check(!raw.current || matches(raw.current, current))
  check(count(generated) && generated <= (current?.cap ?? 0))
  check(state !== 'complete' || rows.length === jobs.length)
  check(state !== 'short' || rows.length === jobs.findIndex((j) => j.lane === 'long'))
  return { digest, protocol, updated, session, state, generated, receipt, rows, current }
}
export async function gpqaSnapshot(root, digest) {
  check(hex(digest))
  const dir = join(base(root), digest)
  const raw = await read(join(dir, 'live.json')).catch((err) => {
    if (err.code === 'ENOENT') return null
    throw err
  })
  if (!raw) return {}
  const plan = await validateRun(await read(join(dir, 'plan.json')))
  check(plan.digest === digest)
  return { dir, plan, live: checkedGPQA(plan, await read(join(dir, 'protocol.json')), raw) }
}

export async function gpqaTrace({ dir, plan, live }, index) {
  check(live && index <= live.rows.length)
  const job = runJobs(plan)[index],
    row = live.rows[index]
  check(job && (row || matches(live.current, job)))
  const record = await read(join(dir, 'trace-' + index + '.json'))
  check(matches(record.job, job) && record.protocol === live.protocol)
  check(row ? record.sequence === row.sequence : record.session === live.session)
  check(typeof record.text === 'string' && record.text.length <= 1048576)
  return { index, digest: plan.digest, text: record.text }
}

export async function gpqaHistory(root) {
  const folders = await readdir(base(root), { withFileTypes: true }).catch((err) => {
    if (err.code === 'ENOENT') return []
    throw err
  })
  const items = []
  let invalid = 0
  for (const folder of folders) {
    if (!folder.isDirectory() || !hex(folder.name)) continue
    try {
      const { plan, live } = await gpqaSnapshot(root, folder.name)
      if (live) items.push({ plan, updated: live.updated, state: live.state, done: live.rows.length })
    } catch {
      invalid++
    }
  }
  return { items: items.sort((a, b) => b.updated - a.updated), invalid }
}
