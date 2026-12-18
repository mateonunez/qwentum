// Local, append-only research notes. Files cannot supply scores or worker commands.
import { createHash, randomBytes } from 'node:crypto'
import { link, lstat, mkdir, open, readdir, unlink } from 'node:fs/promises'
import { constants } from 'node:fs'
import { join } from 'node:path'
import { citationHref, proposalLimits } from '../src/home/intake.js'
import { checkExposure } from '../research/screen/exposure.mjs'
import { isDeepStrictEqual } from 'node:util'
import { freezeConfirmation } from '../research/screen/confirmation.js'
import { reviewSubmission } from '../src/home/confirmationReview.js'
import { digest } from '../src/home/campaign.js'
import { family, study as clock, clockRoster } from '../research/screen/clockFamily.js'
import recheck from '../benchmark/redux-pilot-v2.json' with { type: 'json' }
import release from '../benchmark/redux-clock-release-v1.json' with { type: 'json' }

const code = /^[a-z][a-z0-9-]{2,43}\.v[1-9]\d{0,3}$/
const existing = /^(?:P\d{3}(?:\.v[1-9]\d{0,5})?|P-local-[a-f0-9]{8}\.v[1-9]\d{0,5})$/
const hash = /^[a-f0-9]{64}$/
const section = 'research-inbox-v1'
const maxBytes = 16384
const text = (s, max = 600) =>
  typeof s === 'string' &&
  s.length > 0 &&
  s.trim() === s &&
  s.length <= max &&
  !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(s)
const fields = (item, keys) =>
  item &&
  typeof item === 'object' &&
  Object.keys(item).length === keys.length &&
  keys.every((k) => Object.hasOwn(item, k))
const pair = (v, max) => fields(v, ['it', 'en']) && text(v.it, max) && text(v.en, max)
const requireValue = (ok, field) => {
  if (!ok) throw Error('Invalid ' + field)
}
const sha = (s) => createHash('sha256').update(s).digest('hex')

function validate(mode, value) {
  const pattern = mode === 'assess' ? existing : code
  requireValue(text(value?.id, 50) && pattern.test(value.id), 'research revision')
  if (mode === 'review' || mode === 'assess') {
    requireValue(
      fields(value, ['id', 'sourceDigest', 'decision', 'reason', 'next']) &&
        text(value.sourceDigest, 64) &&
        hash.test(value.sourceDigest) &&
        ['develop', 'isolate', 'reject', 'hold'].includes(value.decision) &&
        pair(value.reason) &&
        pair(value.next),
      'independent review',
    )
    return
  }
  requireValue(
    mode === 'submit' &&
      fields(value, [
        'id',
        'parent',
        'goal',
        'source',
        'reference',
        'title',
        'mechanism',
        'control',
        'prediction',
        'falsifier',
        'cost',
      ]),
    'proposal fields',
  )
  requireValue(
    text(value.parent, 64) &&
      (/^(?:Original|[HRP]\d[\w.+-]*)$/.test(value.parent) || code.test(value.parent)) &&
      value.id !== value.parent &&
      text(value.reference, proposalLimits.reference) &&
      /^(?:Original|H\d[\w.+-]*)$/.test(value.reference),
    'lineage',
  )
  requireValue(
    ['quality', 'speed', 'exact'].includes(value.goal) &&
      text(value.source, 400) &&
      citationHref(value.source),
    'goal or citation',
  )
  for (const k of ['title', 'mechanism', 'control', 'prediction', 'falsifier', 'cost'])
    requireValue(pair(value[k], k === 'title' ? proposalLimits.title : 600), k)
}

async function folder(root, create = false, area = section) {
  let dir = root
  for (const part of ['.bench-cache', ...area.split('/')]) {
    dir = join(dir, part)
    if (create)
      await mkdir(dir, { mode: 0o700 }).catch((e) => {
        if (e.code !== 'EEXIST') throw e
      })
    const s = await lstat(dir)
    requireValue(
      s.isDirectory() && s.uid === process.getuid() && !(s.mode & (part === '.bench-cache' ? 0o022 : 0o077)),
      'research directory',
    )
  }
  return dir
}

const pathFor = (dir, mode, id) => join(dir, id + '.' + mode + '.json')
async function privateText(name, limit) {
  const file = await open(name, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await file.stat()
    requireValue(
      info.isFile() && info.size <= limit && !(info.mode & 0o077) && info.uid === process.getuid(),
      'private document',
    )
    return await file.readFile('utf8')
  } finally {
    await file.close()
  }
}

// Expose counts only for the exact proposed selection. The trusted digest covers
// the source revisions, eligibility rules, split and private exposure ledger.
export async function confirmationPool(root) {
  try {
    const dir = await folder(root, false, 'confirmation-pool-v1')
    const raw = await privateText(join(dir, 'pool.json'), 128 * 1024)
    requireValue(sha(raw) === '0a406efbbf466cc9a9c213b110295c2eefacafdbbcadbba6f3a44b6937c97d78', 'pool')
    const pool = JSON.parse(raw)
    requireValue(checkExposure(pool).ok, 'exposure')
    return {
      name: 'MMLU-Redux 2.0',
      validation: pool.validation.length,
      repeat: pool.repeat.length,
      selection: pool.selection,
    }
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function optionalStudy(root, id) {
  try {
    return await folder(root, false, id)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

function progress(live, expected, total) {
  const { digest: seal, state, completed, updated } = live
  requireValue(seal === expected && Number.isSafeInteger(completed) && completed >= 0 &&
    completed <= total && Number.isSafeInteger(updated) &&
    ['running', 'preparing', 'pressure', 'power', 'storage', 'loop', 'paused', 'review', 'watchdog', 'complete'].includes(state) &&
    (state !== 'complete' || completed === total), 'clock progress')
  const stale = ['running', 'preparing'].includes(state) && Math.abs(Date.now() - updated) > 60000
  return { state: stale ? 'stale' : state, completed }
}

// Decisions gets aggregate progress. The local pilot reader can also verify individual receipts.
async function pilotSummary(root, parent, seal, reader, previous) {
  const dir = previous ? join(family.id, recheck.id) : join(family.id, 'r' + parent.design.revision, 'pilot')
  const pilot = await optionalStudy(root, dir)
  if (!pilot) return null
  const load = async name => JSON.parse(await privateText(join(pilot, name), maxBytes))
  const { seal: pilotSeal, ...packet } = await load('plan.json')
  if (previous) {
    const roster = clockRoster(recheck.picked)
    requireValue(isDeepStrictEqual(packet.spec, recheck) && !recheck.confirmationEnabled &&
      isDeepStrictEqual(roster.variants, recheck.arms) && packet.previous === previous.seal &&
      packet.previousChain === previous.chain && packet.runtime === parent.design.implementation &&
      packet.comparison?.trials === roster.trials && packet.comparison.enabled === false &&
      packet.trials === recheck.trials && packet.groups?.length === recheck.groups, 'pilot revision')
    const seeds = new Set([...parent.validation, ...parent.repeat, ...previous.groups].map(r => r.seed))
    const counts = Object.keys(clock.sources).map(s => packet.groups.filter(r => r.subject === s).length)
    requireValue(counts.every(n => n === 3 || n === 4) && counts.reduce((x,y) => x+y) === recheck.groups &&
      packet.groups.every(r => Number.isSafeInteger(r.seed) && r.seed > 0 && !seeds.has(r.seed) && seeds.add(r.seed)),
      'pilot strata or seed reuse')
    parent = {...parent, design:{...parent.design, arms:roster.variants, picked:roster.picked},
      panels:Object.fromEntries(Object.entries(recheck.clocks).map(([k,clocks]) => [k,{clocks}]))}
  }
  const groups = previous ? recheck.groups : 12
  const total = groups * parent.design.arms.length * Object.keys(clock.caps).length
  const used = new Set([...parent.validation, ...parent.repeat, ...parent.exposed, ...(previous?.groups ?? [])].map(x => x.group))
  requireValue(packet.id === (previous ? recheck.id : 'redux-pilot-v1') && packet.parent === seal && packet.trials === total &&
    packet.autoStart === false && packet.autoTransfer === false && await digest(packet) === pilotSeal &&
    packet.groups?.length === groups && packet.groups.every(({group}) =>
      hash.test(group) && !used.has(group) && used.add(group)), 'pilot plan')
  if (!await optionalStudy(root, join(dir, 'run'))) return reader ? null : { groups, total, state:'prepared', completed:0 }
  const live = await load('run/live.json')
  const result = { groups, total, ...progress(live, pilotSeal, total) }
  if (reader) {
    // Resolve each directory separately. Never follow a symlink into confirmation.
    const read = async (index, file) => {
      requireValue(Number.isInteger(index) && index >= 0 && index < total, 'pilot slot')
      const slot = await folder(root, false, join(dir, 'run', String(index)))
      return privateText(join(slot, file), 1024 * 1024)
    }
    return reader({ parent, packet, pilotSeal, live, state:result.state, read })
  }
  if (result.state !== 'complete') return result
  const { parity, loops, measuredMs, budgets } = live.checks
  const timed = parent.design.picked.filter(id => family.members[id].goal === 'speed')
  requireValue(parity === true && Number.isSafeInteger(loops) && loops >= 0 && loops <= total &&
    fields(budgets, Object.keys(clock.caps)) && Object.values(budgets).every(b =>
      fields(b, ['ms', 'gaps']) && Number.isSafeInteger(b.ms) && b.ms > 0 &&
      fields(b.gaps, timed) && timed.every(id => Number.isFinite(b.gaps[id]))) &&
    measuredMs === budgets.short.ms + budgets.long.ms, 'pilot checks')
  return { ...result, checks: { parity, loops, measuredMs, budgets } }
}

// The pilot stays on its original roster. Only aggregate changes to the question set leave the Mac.
async function reviewedPanel(root, load, parent, seal) {
  const sub = 'r' + parent.design.revision + '/'
  if (!await optionalStudy(root, family.id + '/' + sub + 'reviewed')) return null
  const plan = await load(sub + 'reviewed/plan.json')
  const saved = await load(sub + 'reviewed/seal.json')
  const selection = await load(sub + 'reviewed/selection.json')
  const pilot = await load(sub + 'pilot/plan.json')
  const audit = plan.design?.panelReview
  const excluded = new Set(plan.exposed.map(r => r.group))
  const removed = []
  const phases = ['validation', 'repeat']
  const changes = {}
  requireValue(plan.id === family.id && plan.design.previous === seal &&
    plan.design.revision === parent.design.revision + 1 &&
    isDeepStrictEqual(plan.design.picked, parent.design.picked) &&
    (await freezeConfirmation(plan)) === saved.seal && audit?.digest === await digest(selection) &&
    selection.parent === seal && selection.pilot === pilot.seal && audit.pilot === pilot.seal &&
    pilot.groups.every(row => excluded.has(row.group)) &&
    parent.exposed.every(row => excluded.has(row.group)), 'reviewed panel')
  for (const phase of phases) {
    const before = removed.length
    parent[phase].forEach((row, i) => {
      const current = plan[phase][i]
      if (isDeepStrictEqual(row, current)) return
      requireValue(row.subject === current.subject && excluded.has(row.group) &&
        isDeepStrictEqual(selection.reviews[current.group], [true, true, true]), 'question substitution')
      removed.push(row.group)
    })
    changes[phase] = removed.length - before
  }
  requireValue(removed.length > 0 && removed.length === audit.replaced &&
    isDeepStrictEqual(removed.sort(), selection.retired) && await digest(removed) === audit.retired &&
    Object.keys(selection.reviews).length === audit.reviewed, 'review counts')
  return { plan, seal:saved.seal, stats:{...changes, revision:plan.design.revision, reviewed:audit.reviewed} }
}

// Roster revisions are planning records, never additional measurements.
export async function clockStudy(root, pilotReader, historical = false) {
  const current = await optionalStudy(root, family.id)
  const revisions = current ? (await readdir(current)).filter(k => /^r[0-9]+$/.test(k)) : []
  const grouped = revisions.length > 0
  const dir = grouped ? current : await optionalStudy(root, clock.id)
  if (!dir) return null
  const load = async name => JSON.parse(await privateText(join(dir, name), 16 * 1024 * 1024))
  const spec = grouped ? family : clock
  let plan, seal = null
  const history = []
  for (let i = 1; i <= (revisions.length || 1); i++) {
    const sub = grouped ? 'r' + i + '/' : ''
    if (grouped) await folder(root, false, join(family.id, 'r' + i))
    plan = await load(sub + 'plan.json')
    const saved = await load(sub + 'seal.json')
    requireValue(plan.id === spec.id && isDeepStrictEqual(plan.design?.spec, spec) &&
      (!grouped || (plan.design.previous === seal && plan.design.revision === i)) &&
      (await freezeConfirmation(plan)) === saved.seal, 'clock seal')
    seal = saved.seal
    if (grouped) history.push({revision:i, picked:plan.design.picked})
  }
  const summary = grouped ? { revision:history.length, picked:plan.design.picked, seal, history,
    total:clockRoster(plan.design.picked).trials } : {
    total:(plan.validation.length + plan.repeat.length) * clock.arms.length * Object.keys(clock.caps).length,
  }
  const { total } = summary
  const next = grouped && !historical && await optionalStudy(root, join(family.id, recheck.id))
  if (pilotReader && !next) return grouped ? pilotSummary(root, plan, seal, pilotReader) : null
  if (grouped) {
    summary.pilot = await pilotSummary(root, plan, seal)
    const panel = await reviewedPanel(root, load, plan, seal)
    if (sha(seal) === release.retiredSealHash) {
      requireValue(panel && sha(panel.seal) === release.reviewedSealHash, 'retired confirmation panel')
    }
    if (panel) {
      requireValue(summary.pilot, 'pilot required for panel review')
      summary.panel = panel.stats
      plan = panel.plan
      summary.seal = seal = panel.seal
    }
    if (next) {
      requireValue(panel && panel.stats.revision === recheck.panelRevision && summary.pilot?.state === 'complete',
        'missing reviewed pilot parent')
      const previous = await load('r' + summary.revision + '/pilot/plan.json')
      const {chain} = await load('r' + summary.revision + '/pilot/run/live.json')
      requireValue(hash.test(chain) && previous.seal === plan.design.panelReview.pilot, 'previous pilot')
      const pilot = await pilotSummary(root, plan, seal, pilotReader, {...previous,chain})
      if (pilotReader) return pilot
      summary.pilot = {...pilot, revision:recheck.revision,
        estimateMs:Math.round(summary.pilot.checks.measuredMs * pilot.total / summary.pilot.total)}
      summary.proposal = { revision:recheck.revision, picked:recheck.picked, clocks:recheck.clocks,
        total:clockRoster(recheck.picked).trials, enabled:false }
    }
  }
  try {
    const run = await lstat(join(dir, 'run'))
    requireValue(run.isDirectory() && run.uid === process.getuid() && !(run.mode & 0o077), 'clock directory')
  } catch (error) {
    if (error.code === 'ENOENT') return { state: 'prepared', ...summary, completed: 0 }
    throw error
  }
  const { state, completed } = progress(await load('run/live.json'), seal, total)
  if (summary.panel) {
    const review = await load('run/review.json')
    const pilot = await load('r' + summary.revision + '/pilot/run/live.json')
    requireValue(summary.pilot.state === 'complete' && review.seal === seal &&
      review.registry === plan.registry && review.exposure === plan.exposure &&
      review.pilot === plan.design.panelReview.pilot && review.pilotChain === pilot.chain &&
      hash.test(review.pilotChain) && hash.test(review.digest) && review.operator === await digest(release) &&
      /^[0-9A-F]{40}([0-9A-F]{24})?$/.test(review.signer), 'confirmation admission')
  }
  if (state !== 'complete') return { state, ...summary, completed }
  const data = await load('run/trials.json')
  requireValue(isDeepStrictEqual(data.attestation, await load('run/review.json')), 'clock review')
  const report = await reviewSubmission(plan, data)
  requireValue(
    report.results.every(result => (!grouped || result.diagnostic) && result.tests.every(x => x.clock)),
    'clock observations',
  )
  return { state, ...summary, completed, report }
}

// Recompute on demand from a fixed pair of private files. A caller cannot
// supply a path or a precomputed decision. Only aggregates can leave the Mac.
export async function localConfirmation(root) {
  let dir
  try {
    dir = await folder(root, false, 'confirmation-review-v3')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  const loadFile = async (name) => JSON.parse(await privateText(join(dir, name), 64 * 1024 * 1024))
  const manifest = await loadFile('plan.json')
  const data = await loadFile('trials.json')
  return reviewSubmission(manifest, data)
}

async function load(dir, mode, id, key = id) {
  const raw = await privateText(pathFor(dir, mode, key), maxBytes)
  const note = JSON.parse(raw)
  requireValue(note?.id === id, 'note identity')
  validate(mode, note)
  return { ...note, digest: sha(raw) }
}

// Only the CLI calls this function. Same-directory hard links prevent concurrent replacements.
export async function appendNote(root, mode, note) {
  validate(mode, note)
  const raw = JSON.stringify(note) + '\n'
  requireValue(Buffer.byteLength(raw) <= maxBytes, 'size')
  const dir = await folder(root, true)
  const { id } = note
  // Only the browser can match a personal proposal. Keep each content digest separate.
  const key = mode === 'assess' ? id + '.' + note.sourceDigest : id
  if (mode === 'review') {
    const original = await load(dir, 'submit', id)
    requireValue(note.sourceDigest === original.digest, 'source digest')
  } else if (mode === 'submit') {
    const [base, version] = id.split('.v')
    if (+version > 1) requireValue(note.parent === base + '.v' + (Number(version) - 1), 'parent revision')
    if (code.test(note.parent)) await load(dir, 'submit', note.parent)
  }
  const temp = join(dir, '.' + randomBytes(16).toString('hex'))
  const handle = await open(temp, 'wx', 0o600)
  try {
    await handle.writeFile(raw)
    await handle.sync()
    await link(temp, pathFor(dir, mode, key))
  } finally {
    await handle.close()
    await unlink(temp)
  }
  return { id, digest: sha(raw) }
}

export async function researchInbox(root) {
  let dir
  try {
    dir = await folder(root)
  } catch (error) {
    if (error.code === 'ENOENT') return { items: [], invalid: 0 }
    throw error
  }
  const names = new Set(await readdir(dir))
  const ids = [...names]
    .filter((n) => n.endsWith('.submit.json'))
    .map((n) => n.slice(0, -12))
    .sort()
  const opinions = [...names].filter(n => n.endsWith('.assess.json')).sort()
  requireValue(ids.length + opinions.length <= 2000, 'inbox size')
  const items = []
  const assessments = []
  let invalid = 0
  for (const name of opinions) {
    try {
      const key = name.slice(0, -'.assess.json'.length)
      const id = key.slice(0, key.lastIndexOf('.'))
      const note = await load(dir, 'assess', id, key)
      requireValue(key === id + '.' + note.sourceDigest, 'assessment identity')
      assessments.push(note)
    } catch {
      invalid++
    }
  }
  for (const id of ids) {
    try {
      requireValue(code.test(id), 'file name')
      const proposal = await load(dir, 'submit', id)
      let review = null
      if (names.has(id + '.review.json')) {
        review = await load(dir, 'review', id)
        requireValue(review.sourceDigest === proposal.digest, 'source digest')
      }
      items.push({ ...proposal, review })
    } catch {
      invalid++
    }
  }
  return assessments.length ? { items, invalid, assessments } : { items, invalid }
}
