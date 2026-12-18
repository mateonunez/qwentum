// Loopback-only control surface. Never accept executable paths, shell commands or arbitrary task IDs.
import { link, lstat, readFile, readdir, mkdir, open, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { shortPlan, emptyDraft, validDraft, validNomination, selectionBoard, comparePanel, longDraft } from '../src/home/cohort.js'
import { linkedPanel } from '../src/home/divergence.js'
import { pilotReader } from './pilotReport.js'
import { localChoice, referenceLetter } from './gpqaChoice.js'
import { localReadings } from './gpqaReadings.js'
import { udOverview } from './udStudy.js'
import { researchInbox, confirmationPool, localConfirmation, clockStudy } from './researchInbox.js'
import { clockRoster, family as clockFamily } from '../research/screen/clockFamily.js'
import { changeSchedule, scheduleView } from './runSchedules.js'
import target from '../benchmark/ud-official-128-v1.json' with { type: 'json' }
import campaign from '../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import budget from '../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import future from '../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import divergence from '../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import divergenceLong from '../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import series from '../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import metal from '../benchmark/bench-ud-v1.json' with { type: 'json' }
import baseline from '../benchmark/bench-baseline-plan.json' with { type: 'json' }
import pilot from '../benchmark/bench-ud-pilot.json' with { type: 'json' }
import { createHash, randomBytes } from 'node:crypto'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { checkedEdits, checkedHashes, gpqaHistory, gpqaSnapshot, gpqaTrace } from './gpqaReport.js'
import { runJobs, validateRun } from '../src/home/gpqaRun.js'
import { currentEvidence, eligible, prerequisite, revisionChoices, stageDraft, stagePaths, stageReady, stageSource } from '../src/home/stagePlan.js'
import { jobs, seal, validate } from '../src/home/contracts.js'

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
async function scanCompleted(dir, plan, live, row, reviewed) {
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
    if (plan.version === 9 || ([10,11,12].includes(plan.version) && row.variant === 'P119')) {
      const result = await optional(join(dir, String(row.index), 'result.json'))
      check(result?.tag === row.tag && result.protocol === live.protocol && result.turnsHash &&
        result.gpqaStatus === row.gpqaStatus && result.generated === row.generated &&
        ['index', 'variant', 'id', 'cap', 'suite'].every(k => result.job[k] === row[k]) &&
        Array.isArray(result.observation) && result.observation.length === 4)
      const [index, original, edited, take] = result.observation
      const closed = token => [248044, 248046, 248069].includes(token)
      check(count(index) && index < row.generated && [original, edited].every(id => count(id) && id < 248320) &&
        take === Number(!closed(original) && edited === 248069) &&
        (original !== edited || closed(original) || index === row.cap - 1) &&
        tokenIds[index] === (take ? edited : original))
      // Expose neither candidate tokens nor the answer key.
      scan.route = take ? divergence.edited : divergence.reference
      scan.decisionIndex = index
    }
    if (plan.registry === shortPlan.registry && sha.test(data.turns[0].promptHash)) {
      const choice = await localChoice(row, tokenIds).catch(() => null)
      if (choice) scan.modelChoice = choice
    }
    repeatCache.set(key, { scan, sequenceHash })
  }
  const { scan, sequenceHash } = repeatCache.get(key)
  Object.assign(row, scan)
  const reading = reviewed?.(row, sequenceHash)
  if (reading) row.reading = reading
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

const rounds = root => join(root, '.bench-cache', 'ud-study-v1')

function gradeDigest(rows) {
  // Flat outcome records only. Use the same key order as the local Python receipts.
  return createHash('sha256').update(JSON.stringify(rows, [...new Set(rows.flatMap(Object.keys))].sort())).digest('hex')
}

async function pairSummary(dir, live) {
  const out = { graded: 0, eligible: 0, base: 0, wall: 0 }
  for (const id of ['fourth', 'terminal']) out[id] = { correct: 0, fixed: 0, lost: 0, inputs: 0, seconds: 0 }
  for (const row of live.rows.filter(r => r.variant === 'Original')) {
    const result = await json(join(dir, String(row.index), 'result.json'))
    const d = result.diagnostic
    check(result.tag === row.tag && result.protocol === live.protocol && result.job.index === row.index &&
      result.job.id === row.id && result.job.variant === row.variant && result.gpqaStatus === row.gpqaStatus &&
      typeof d?.eligible === 'boolean' && Number.isFinite(result.diagnosticWall) && result.diagnosticWall >= 0)
    out.graded++
    if (!d.eligible) continue
    check(d.baseCorrect === !!row.reward && ['correct','wrong'].includes(row.gpqaStatus))
    out.eligible++
    out.base += Number(d.baseCorrect)
    out.wall += result.diagnosticWall
    for (const id of ['fourth','terminal']) {
      const probe = d[id]
      check(typeof probe.correct === 'boolean' && count(probe.inputs) && probe.inputs > 0 &&
        Number.isFinite(probe.seconds) && probe.seconds > 0)
      out[id].correct += Number(probe.correct)
      out[id].fixed += Number(!d.baseCorrect && probe.correct)
      out[id].lost += Number(d.baseCorrect && !probe.correct)
      out[id].inputs += probe.inputs
      out[id].seconds += probe.seconds
    }
  }
  return out
}

export async function selectionFile(root) {
  const selection = await optional(join(rounds(root), 'round-selection-v1.json')) ?? emptyDraft
  check(validDraft(selection))
  return selection
}

export async function saveSelection(root, data) {
  const dir = rounds(root)
  check(Object.keys(data).length === 2 && validDraft(data.next) && validDraft(data.previous) &&
    JSON.stringify(await selectionFile(root)) === JSON.stringify(data.previous) &&
    !(await optional(join(dir, 'round-long-v1.json'))))
  check((await validate(await json(join(dir, 'runs', campaign.digest, 'plan.json')))).digest === campaign.digest)
  // An armed first Long round is already approved even before its first receipt.
  // An operator may still save a separate revision alongside it.
  if ((await readdir(dir)).some(name => name === 'schedules-v1' || name.startsWith('local.qwentum.gpqa-long-'))) {
    const board = await roundView(root)
    check(!(await scheduleView(root,board)).some(s => s.stage === 'long' && s.revision === 1 &&
      ['scheduled','starting','inactive'].includes(s.state)))
  }
  const tmp = join(dir, 'selection-' + token() + '.tmp')
  await writeFile(tmp, JSON.stringify(data.next) + '\n', { flag: 'wx', mode: 0o600 })
  await rename(tmp, join(dir, 'round-selection-v1.json'))
  return data.next
}

// A prior run can still own the model. Surface only a checked active status,
// never use it to populate the current round or infer a new approval.
async function previousActivity(root) {
  const priorTask = await optional(join(rounds(root), 'tasks.json'))
  const targets = [
    ['ud-tasks',priorTask], ['ud-tasks-128',budget], ['ud-future-short',divergence],
    ['ud-future-long',divergenceLong], ['ud-future',future], ['ud-all',campaign], ['ud-study',series],
  ]
  for (const [page, plan] of targets) {
    if (!plan || !sha.test(plan.digest)) continue
    const file = join(rounds(root),'runs',plan.digest,'live.json')
    // Old reports may exceed the size of a plan. Only revalidate an active one.
    const stat = await lstat(file).catch(e => { if (e.code !== 'ENOENT') throw e })
    if (!stat || Date.now() - stat.mtimeMs > 45000) continue
    const { live } = await snapshot(root, plan.digest)
    if (live && ['running','preparing','checking','power'].includes(live.state)) {
      return { page, state:live.state, current:live.current, updated:live.updated, digest:live.digest }
    }
  }
  return null
}

// Reuse the checks in Decisions. Home only needs progress, even after results are available.
async function studyProgress(root) {
  const study = await clockStudy(root)
  if (!study) return null
  const { state, completed, total, panel, pilot } = study
  return {
    state, completed, total:study.proposal?.total ?? total, panelRevision:panel?.revision,
    ...(study.proposal ? {proposed:true} : {}),
    pilot:pilot && { state:pilot.state, completed:pilot.completed, total:pilot.total, groups:pilot.groups },
  }
}

// Keep untrusted attempts, scripts, questions, traces and secret labels out of the roster API.
export async function roundView(root) {
  const draft = await selectionFile(root)
  const frozen = await optional(join(rounds(root), 'round-long-v1.json')) ?? null
  if (frozen) check((await validate(frozen)).id === 'ud-screen-long-01')
  const history = await Promise.all(Object.entries(shortPlan.sources).map(async ([name, digest]) => {
    const { live } = await snapshot(root, digest)
    if (!live || live.gradeDigest !== shortPlan.grades[name]) return null
    return live
  }))
  const [selection, parent, route] = history
  const linked = linkedPanel(parent, route)
  const short = (await snapshot(root, shortPlan.digest)).live ?? null
  const long = frozen ? (await snapshot(root, frozen.digest)).live ?? null : null
  const valid = !!(selection?.state === 'complete' && linked)
  const board = selectionBoard({ selection: selection?.rows, futureRows: parent?.rows,
    linked: linked?.feed.rows, short, long, draft, frozen })
  if (frozen) {
    check(valid && short?.state === 'complete' && frozen.shortGrades === short.gradeDigest &&
      JSON.stringify(frozen.winners) === JSON.stringify(board.winners))
    check(['include','exclude'].every(k => JSON.stringify(frozen.selection[k]) === JSON.stringify(draft[k])))
  }
  let nomination = null
  if (frozen && long?.state === 'complete' && !long.holds.length && !long.current) {
    // Bind decisions to grades, protocols and the specific task profile. No pilot jobs are created.
    const evidence = createHash('sha256').update(JSON.stringify([shortPlan.digest, short.protocol, short.gradeDigest,
      frozen.digest, long.protocol, long.gradeDigest, target.digest, board.review])).digest('hex')
    const file = await optional(join(rounds(root), 'nomination-' + evidence + '.json'))
    check(!file || validNomination(file, evidence, board.review))
    nomination = file ?? { evidence, candidates: [] }
  }
  const status = live => live && ({ state: live.state, session: live.session, current: live.current, done: live.rows.length,
    updated: live.updated, diagnostic: live.diagnostic, digest: live.digest, held: !!live.holds.length })
  const readyLong = valid && !frozen && short?.state === 'complete' && !short.holds.length &&
    !short.current && board.variants.length > 1 ? await seal(longDraft(board.winners,draft,short.gradeDigest)) : null
  const groups = [], repeats = []
  const dir = join(rounds(root),'groups-v1')
  const files = await readdir(dir).catch(e => { if (e.code !== 'ENOENT') throw e; return [] })
  const grades = [short?.gradeDigest, long?.gradeDigest, frozen?.digest]
  for (const file of files.filter(f => /^(short|long|official)-[1-9]\d{0,3}\.json$/.test(f))
    .sort((a,b) => a.length - b.length || a.localeCompare(b))) {
    const plan = await validate(await optional(join(dir,file)))
    check([11,12].includes(plan.version) && file === groupFile(plan))
    const { live } = plan.planningOnly ? {} : await snapshot(root,plan.digest)
    groups.push({ plan, report:status(live) })
    grades.push(plan.digest, live?.state === 'complete' ? live.gradeDigest : null)
    if (live?.state === 'complete' && !live.current && !live.holds.length) {
      const results = Object.fromEntries(plan.picked.map(id => [id,comparePanel(live.rows,id,plan.lanes[0])]))
      check(Object.values(results).every(r => r?.complete))
      repeats.push({stage:plan.stage,revision:plan.revision,results,version:plan.version,
        reference:comparePanel(live.rows,'Original',plan.lanes[0])})
    }
  }
  for (const {plan} of groups) if (plan.requiresShort) {
    check(groups.some(({plan:p}) => p.stage === 'short' && p.version === 12 &&
      p.revision === plan.requiresShort.revision && p.digest === plan.requiresShort.digest))
  }
  const revisionKey = createHash('sha256').update(JSON.stringify([shortPlan.digest,target.digest,draft,grades])).digest('hex')
  const view = { ...board, groups, repeats, readyLong, revisionKey, nomination, short:status(short), long:status(long),
    valid, measured:!!selection || !!parent }
  if (prerequisite(view,'short') !== null) return view
  const {byId, reference, baseline, winners, review} = board
  return { ...currentEvidence(view), archive:{byId, reference, baseline, winners, review} }
}

const groupFile = plan => plan.stage + '-' + plan.revision + '.json'

// The browser supplies registration IDs, never paths, executable code, results or budgets.
// Each save creates one immutable operator packet. Publishing it does not touch the worker.
export async function saveGroup(root, data) {
  check(Object.keys(data).sort().join() === 'evidence,picked,stage' && Object.hasOwn(stagePaths,data.stage))
  return publishGroup(root, data, currentEvidence(await roundView(root)))
}

export async function publishGroup(root, data, board) {
  const { stage, picked, evidence } = data
  check(board.valid && evidence === board.revisionKey && Array.isArray(picked) && (stage === 'official' || picked.length))
  const n = (revisionChoices(board,stage).at(-1)?.plan.revision ?? 1) + 1
  const qualified = eligible(stage,board).filter(id => picked.includes(id))
  const plan = await seal(stageDraft(stage,n,picked,qualified,evidence,prerequisite(board,stage)))
  check(plan.source === stageSource(stage))
  const dir = join(rounds(root),'groups-v1')
  await mkdir(dir,{recursive:true,mode:0o700})
  const stat = await lstat(dir)
  check(stat.isDirectory() && stat.uid === process.getuid() && !(stat.mode & 0o077))
  const tmp = join(dir,token() + '.tmp')
  await writeFile(tmp,JSON.stringify(plan) + '\n',{flag:'wx',mode:0o600})
  try { await link(tmp,join(dir,groupFile(plan))) } finally { await unlink(tmp) }
  return plan
}

async function snapshot(root, digest, display = false) {
  check(typeof digest === 'string' && sha.test(digest))
  const candidate = await optional(join(rounds(root),'runs',digest,'plan.json'))
  if ([11,12].includes(candidate?.version)) {
    const item = await validate(candidate)
    check(!item.planningOnly && item.digest === digest &&
      (await validate(await optional(join(rounds(root),'groups-v1',groupFile(item))))).digest === digest)
  }
  const local = [11,12].includes(candidate?.version) || [series.digest, campaign.digest, future.digest, budget.digest, divergence.digest, divergenceLong.digest, shortPlan.digest].includes(digest) ||
    (await optional(join(rounds(root), 'round-long-v1.json')))?.digest === digest ||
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
  if ([10,11,12].includes(plan.version) || Object.values(shortPlan.sources).includes(digest)) live.gradeDigest = gradeDigest(raw.rows)
  if (digest === shortPlan.digest) live.diagnostic = await pairSummary(dir, live).catch(() => null)
  if (plan.version === 9) {
    const ref = await optional(join(dir, 'parent.json'))
    check(ref?.plan === future.digest && /^[a-f0-9]{32}$/.test(ref.session) && sha.test(ref.grades))
    live.parentSession = ref.session
    live.parentGrades = ref.grades
  }
  if (digest === future.digest) {
    // Resuming Long rotates the session. Bind to the exact original ordered Short
    // grades before enriching the public projection with derived diagnostics.
    for (const lane of future.lanes) {
      const rows = raw.rows.filter(r => r.suite === lane.suite)
      if (rows.length === lane.ids.length * future.variants.length) {
        const keys = [...new Set(rows.flatMap(Object.keys))].sort()
        live[lane.suite === 'gpqa-short' ? 'shortGrades' : 'longGrades'] =
          createHash('sha256').update(JSON.stringify(rows, keys)).digest('hex')
      }
    }
  }
  if (plan.capture && plan.lanes[0].suite.startsWith('gpqa-')) {
    const reviewed = display ? await localReadings(root, digest).catch(() => undefined) : undefined
    for (const row of live.rows) {
      // A missing private trace leaves this separate diagnostic unmeasured.
      await scanCompleted(dir, plan, live, row, reviewed).catch(() => {})
    }
  }
  if (digest === future.digest) live.coverage = await passiveCoverage(dir, live).catch(() => null)
  if (digest === future.digest) {
    const order = await optional(join(root, '.bench-cache', 'ud-study-v1', 'short-supplement.json')).catch(() => null)
    if (order?.plan === divergence.digest && order.parent === digest && order.session === live.session &&
        order.protocol === live.protocol && count(order.deadline) && order.deadline * 1000 > Date.now() &&
        ['running', 'preparing', 'power'].includes(live.state) && !live.holds.length &&
        live.rows.every(r => r.suite === 'gpqa-short') && (!live.current || live.current.suite === 'gpqa-short'))
      live.supplement = { plan: order.plan, deadline: order.deadline }
  }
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
function offline(root, script, extras = [], python = '3.12') {
  const args = [
    'run',
    '--offline',
    '--no-project',
    '--python',
    python,
    '--index-url',
    'https://pypi.org/simple',
    '--with',
    'numpy==2.5.5',
    '--with',
    'tokenizers==0.23.3',
    ...extras,
    'python',
    '-B',
    '-u',
    ...script,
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
function command(root, file, gpqa, group = null) {
  return offline(root, group ? ['benchmark/ud_group.py','--panel',group.stage,'--revision',String(group.revision),
    ...(group.session ? ['--resume-session',group.session] : [])] :
    [gpqa ? 'benchmark/home_gpqa.py' : 'benchmark/bench_runner.py','--plan',file])
}

// Only registered IDs and a matching prior seal cross the planning boundary.
// The dashboard has no command for approving or resuming confirmation.
async function saveConfirmation(root, input) {
  check(input && Object.keys(input).sort().join() === 'expected,picked' && sha.test(input.expected))
  const { picked, trials } = clockRoster(input.picked)
  const previous = await clockStudy(root)
  check(previous?.state === 'prepared' && !previous.panel && previous.seal === input.expected &&
    (!previous.pilot || previous.pilot.state === 'prepared') &&
    previous.picked.join() !== picked.join())
  const {args, options} = offline(root,
    ['benchmark/ud_clocks.py', '--expected', previous.seal, '--save', ...picked],
    ['--with', 'pyarrow==25.0.1'], clockFamily.python)
  options.env.PATH = dirname(process.execPath) + ':' + options.env.PATH
  const {stdout} = await promisify(execFile)(uv, args, {...options,timeout:120000})
  const receipt = JSON.parse(stdout)
  const next = await clockStudy(root)
  check(receipt.launched === false && next?.state === 'prepared' && next.seal === receipt.seal &&
    next.revision === previous.revision + 1 && next.total === trials && next.picked.join() === picked.join())
  return next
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
async function nativeCheck(root, group) {
  const {args, options} = command(root,null,false,group)
  const {stdout} = await promisify(execFile)(uv,args,{...options,timeout:120000})
  return JSON.parse(stdout)
}

export function groupRelease(board, digest, {future = false} = {}) {
  check(board.valid && sha.test(digest))
  const item = board.groups.find(g => g.plan.digest === digest)
  const plan = item?.plan ?? board.frozen ?? board.readyLong
  const report = item ? item.report : board.long
  check(plan && plan.digest === digest && !plan.planningOnly && plan.lanes.length === 1 &&
    ['gpqa-short','gpqa-long'].includes(plan.lanes[0].suite))
  check(stageReady(board,plan))
  check(!report || ['paused','pressure','storage','watchdog'].includes(report.state))
  // Read-only preparation of a later revision may happen while a different
  // group runs. Dispatch always calls this again with the strict default.
  check(future || ![board.short,board.long,...board.groups.map(g => g.report)].some(r =>
    r && ['running','preparing','checking','power'].includes(r.state)))
  return {stage:plan.stage ?? 'long',revision:plan.revision,session:report?.session ?? null,
    digest, jobs:jobs(plan).length}
}

async function start(root, file, digest, protocol, gpqa, until, group) {
  const { args, options } = command(root, file, gpqa, group)
  if (gpqa) args.push('--until', until)
  const log = await open(file + '.log', 'a', 0o600)
  try {
    const release = group ? ['--approve',protocol,'--deadline',String(until)] :
      ['--run','--approve',digest,'--protocol',protocol]
    const child = spawn(uv, [...args, ...release], {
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

export const groupServices = { board:roundView, release:groupRelease, nativeCheck, start }

// Tokens are process-local, single-use, short-lived and specific to the checked plan.
export function benchDashboard(root, services = { inspect, start, nativeCheck }) {
  const scheduling = { ...groupServices, ...services }
  async function immediateGroup(digest, deadline) {
    const board = await roundView(root)
    const windows = await scheduleView(root,board,scheduling)
    check(!windows.some(s => s.stage !== 'official' && ['scheduled','starting','inactive'].includes(s.state) &&
      (s.digest === digest || s.start < deadline && s.deadline > Date.now()/1000)))
    return groupRelease(board,digest)
  }
  const technicalPilot = pilotReader(checkedTurns)
  let savingSelection = false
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
      if (['/bench/round','/bench/overview'].includes(req.url) && req.method === 'GET') {
        const board = await roundView(root)
        try { board.schedules = await scheduleView(root,board,scheduling) }
        catch { board.scheduleError = true }
        if (req.url === '/bench/round') return send(board)
        const [previous, clock] = await Promise.all([
          previousActivity(root).catch(() => ({ state:'unavailable' })),
          studyProgress(root).catch(() => ({ state:'unavailable' })),
        ])
        return send({ ...board, previous, clock })
      }
      if (req.url === '/bench/schedule' && req.method === 'POST') {
        check(!savingSelection && !launching)
        savingSelection = true
        try {
          const input = await body(req)
          return send(await changeSchedule(root,input,scheduling))
        } catch (error) {
          const code = error.reason ?? 'unavailable'
          return send({error:code},code === 'conflict' ? 409 : 400)
        } finally { savingSelection = false }
      }
      if (['/bench/round','/bench/groups','/bench/confirmation'].includes(req.url) && req.method === 'POST') {
        check(!savingSelection)
        savingSelection = true
        try {
          if (req.url === '/bench/confirmation') return send(await saveConfirmation(root, await body(req)))
          const store = req.url === '/bench/groups' ? saveGroup : saveSelection
          const draft = await store(root, await body(req))
          return send({ draft })
        } finally {
          savingSelection = false
        }
      }
      const pilotRoute = /^\/bench\/technical-pilot(\/v1)?(?:\/([a-f0-9]{64})\/turns\/(0|[1-9]\d{0,2}))?$/.exec(req.url)
      if (pilotRoute && req.method === 'GET')
        return send(await technicalPilot(root, pilotRoute[2], Number(pilotRoute[3]), !!pilotRoute[1]))
      if (req.url === '/bench/confirmation-review' && req.method === 'GET')
        return send({ report: await localConfirmation(root) })
      if (req.url === '/bench/research-inbox' && req.method === 'GET') {
        const [inbox, pool, clock] = await Promise.allSettled([researchInbox(root), confirmationPool(root), clockStudy(root)])
        return send({ ...inbox.value, pool: pool.value ?? null, poolError: pool.status === 'rejected',
          clock: clock.value ?? null, clockError: clock.status === 'rejected', inboxError: inbox.status === 'rejected' })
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
        const { dir, plan, live } = await get(root, digest, !gpqa && index == null)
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
        const trace = checkedTurns(plan, live, +index, await json(join(dir, index, 'reasoning.json')))
        const row = live.rows.find(r => r.index === +index)
        if (row?.gpqaStatus && plan.registry === shortPlan.registry && trace.turns.length === 1) {
          const key = await json(join(root, '.bench-cache/unified-answers.json')).catch(() => null)
          trace.turns[0].referenceLetter = referenceLetter(row, key)
        }
        return send(trace)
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
      if (url === '/bench/groups/check') {
        check(!gpqa && !worker && !launching && Object.keys(data).sort().join() === 'deadline,digest' &&
          Number.isSafeInteger(data.deadline) && data.deadline > Date.now()/1000)
        const group = await immediateGroup(data.digest,data.deadline)
        const result = await services.nativeCheck(root,group)
        check(result.launched === false && result.jobs === group.jobs && result.plan === group.digest &&
          sha.test(result.approval) && !worker && !launching && data.deadline > Date.now()/1000)
        grant = {group, gpqa:false, digest:group.digest, protocol:result.approval, until:data.deadline,
          ticket:token(), expires:Date.now()+120000}
        return send({ticket:grant.ticket,ready:true,holds:[],deadline:grant.until})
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
          !launching && !savingSelection,
      )
      const { file, digest, protocol, until, group } = grant
      grant = null
      launching = true
      try {
        if (group) {
          check(until === data.deadline && until > Date.now()/1000 &&
            JSON.stringify(await immediateGroup(digest,until)) === JSON.stringify(group))
        }
        const output = group ? join(rounds(root),'group-' + digest) : file
        const child = await services.start(root, output, digest, protocol, gpqa, until, group)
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
