// Read only the technical rehearsal. The confirmation runner and its keys are never consulted.
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { study } from '../research/screen/clockFamily.js'
import { clockStudy } from './researchInbox.js'
import { localChoice } from './gpqaChoice.js'

const check = ok => { if (!ok) throw Error('Invalid pilot receipt') }
const sha = text => createHash('sha256').update(text).digest('hex')
const tag = value => /^qw-clock-[0-9a-f]{16}$/.test(value)

// Match transfer.stamp, including Python float spelling and ASCII escapes.
function stamp(raw, field) {
  const data = JSON.parse(raw, (_, value, ctx) => {
    if (typeof value === 'number') return JSON.rawJSON(ctx.source)
    if (!value || Array.isArray(value) || typeof value !== 'object') return value
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
  })
  if (!field) delete data.seal
  return sha(JSON.stringify(field ? data[field] : data).replace(/[\x7f-\uffff]/g,
    ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0')))
}

export function pilotLayout(parent, packet, pilotSeal) {
  const variants = parent.design.arms
  const ids = packet.groups.map((_, i) => 'Q' + String(i + 1).padStart(2, '0'))
  const jobs = [], expected = []
  const lanes = Object.entries(study.caps).map(([lane, cap]) => {
    const suite = 'redux-' + lane
    packet.groups.forEach(({id, seed}, i) => {
      const first = (jobs.length / variants.length) % variants.length
      for (const variant of [...variants.slice(first), ...variants.slice(0, first)]) {
        const job = {index:jobs.length, suite, id:ids[i], variant, cap}
        jobs.push(job)
        expected.push({...job, id, seed, phase:'pilot', clock:parent.panels[lane].clocks[variant] ?? -1})
      }
    })
    return {suite, ids, caps:[cap]}
  })
  check(stamp(JSON.stringify(expected)) === packet.jobs && jobs.length === packet.trials)
  return {expected, jobs, plan:{digest:pilotSeal, variants, lanes, context:study.context,
    pilotRevision:packet.spec?.revision ?? 1, clocks:lanes.map(({suite}) => parent.panels[suite.slice(6)].clocks.FixedClock),
    capture:true, turnCap:Math.max(...Object.values(study.caps))}}
}

async function completed(read, job, expected, protocol, cache) {
  const raw = await read(job.index, 'result.json')
  const result = JSON.parse(raw)
  const { seal, tag:attempt, end, reward, gpqaStatus, reasoning, generated, inputs, repeatTokens,
    active, wall, toolSeconds, verifySeconds, turns, turnsHash } = result
  check(result.protocol === protocol && isDeepStrictEqual(result.job, expected) && tag(attempt))
  const key = sha(raw)
  if (cache.has(key)) return cache.get(key)
  const grade = { correct:'submitted', wrong:'submitted', invalid:'invalid', unfinished:'limit' }
  check(typeof turnsHash === 'string' && stamp(raw) === seal && Object.hasOwn(grade, gpqaStatus) && grade[gpqaStatus] === end &&
    reward === Number(gpqaStatus === 'correct') && turns === 1 &&
    [reasoning, generated, inputs, repeatTokens].every(n => Number.isSafeInteger(n) && n >= 0) &&
    generated > 0 && generated <= job.cap && reasoning <= generated && repeatTokens <= reasoning &&
    [active,wall,verifySeconds].every(Number.isFinite) && active > 0 && wall >= active + verifySeconds &&
    verifySeconds >= 0 && toolSeconds === 0)
  const row = {...job, tag:attempt, end, reward, gpqaStatus, reasoning, generated, inputs, repeatTokens,
    active, wall, toolSeconds, verifySeconds, turns}
  const record = {row, seal, turnsHash}
  const trace = await traceAt(read, job.index, protocol, attempt, turnsHash)
  const ids = trace.turns[0].tokenIds
  check(Array.isArray(ids) && ids.length === generated && trace.turns[0].reasoning === reasoning &&
    trace.turns[0].emitted === generated && sha(JSON.stringify(ids)) === trace.turns[0].sequenceHash)
  row.modelChoice = await localChoice(result, ids)
  if (cache.size >= 256) cache.clear()
  cache.set(key, record)
  return record
}

async function traceAt(read, index, protocol, attempt, turnsHash) {
  const raw = await read(index, 'reasoning.json')
  const trace = JSON.parse(raw)
  check(trace.digest === protocol && trace.protocol === protocol && trace.tag === attempt &&
    trace.index === index && trace.turns?.length === 1 &&
    (turnsHash === undefined || stamp(raw, 'turns') === turnsHash))
  return trace
}

export function pilotReader(checkedTurns, studyReader = clockStudy) {
  const cache = new Map()
  return async (root, digest, index, historical = false) => studyReader(root, async ({parent, packet, pilotSeal, live, state, read}) => {
    check(!digest || digest === pilotSeal)
    const {plan, jobs, expected} = pilotLayout(parent, packet, pilotSeal)
    const feed = {state, digest:pilotSeal, protocol:pilotSeal, updated:live.updated, rows:[], holds:[], current:null}
    let chain = '', selected
    for (let i=0; i<live.completed; i++) {
      const record = await completed(read, jobs[i], expected[i], pilotSeal, cache)
      feed.rows.push(record.row)
      chain = sha(JSON.stringify([chain, record.seal]))
      if (i === index) selected = record
    }
    check(chain === live.chain)
    if (digest) {
      check(selected)
      const trace = await traceAt(read, index, pilotSeal, selected.row.tag, selected.turnsHash)
      return checkedTurns(plan, feed, index, trace)
    }
    if (live.current && state !== 'stale') {
      const {index:i, tag:attempt} = live.current
      check(i === live.completed && jobs[i] && tag(attempt))
      const row = feed.current = {...jobs[i], tag:attempt, phase:'starting'}
      try {
        const trace = await traceAt(read, i, pilotSeal, attempt)
        const turn = trace.turns[0]
        Object.assign(row, {generated:turn.emitted, reasoning:turn.reasoning, turns:1, phase:'generating'})
        feed.trace = checkedTurns(plan, feed, i, trace)
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    }
    return {plan, jobs, feed}
  }, historical)
}
