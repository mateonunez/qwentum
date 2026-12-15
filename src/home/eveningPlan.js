import calibration from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import screening from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import archive from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import routed from '../../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import { linkedPanel } from './divergence.js'
import { jobs, taskDraft } from './contracts.js'
import { budgetReadings, projectBudget } from './officialBudget.js'
import { deadlines, minRate } from './runReport.js'
import { runCells } from './runResults.js'

const zone = 'Europe/Rome'
const hour = 3600000
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  hourCycle: 'h23',
})

function wallHour(ms) {
  const p = Object.fromEntries(clock.formatToParts(ms).map(({ type, value }) => [type, Number(value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour)
}

// The two boundaries are outside the clock-change hour. Resolve each offset separately.
function night(now) {
  const wall = wallHour(now)
  const midnight = Math.floor((wall - 8 * hour) / (24 * hour)) * 24 * hour
  const utc = (ms) => ms - (wallHour(ms) - ms)
  const start = utc(midnight + 20 * hour)
  const end = utc(midnight + 32 * hour)
  return {
    zone,
    start: '20:00',
    end: '08:00',
    windowSeconds: (end - start) / 1000,
    remainingSeconds: Math.floor((end - Math.max(start, now)) / 1000),
  }
}

// A successful local lookup can establish zero progress. The public build cannot.
function observation(plan, record) {
  if (!plan || !record?.loaded || record.error) return null
  const { feed } = record
  if (feed === null && !record.pending && !record.failed) return { state: 'planned', rows: [] }
  if (feed?.digest !== plan.digest || feed.state === 'stale' || !Array.isArray(feed.rows)) return null
  const cells = runCells(jobs(plan), feed)
  const count = cells.filter((c) => c.graded).length
  if (count !== feed.rows.length || (feed.state === 'complete' && count !== cells.length)) return null
  return feed
}

const status = (state, reason = null) => ({ state, reason })
const missing = status('unknown', 'missing')
const approval = status('review', 'approval')
const review = status('held', 'review')
const sum = (values) => (values.every(Number.isFinite) ? values.reduce((a, b) => a + b, 0) : null)

function planned(id, route, list, report, costs, gate) {
  const { suite, cap } = list[0]
  const deadline = deadlines[suite]
  const cells = runCells(list, report)
  const open = cells.filter((c) => !c.graded)
  const done = report ? list.length - open.length : null
  const prices = report ? open.map(({ job }) => costs(job)) : []
  const seconds = report ? sum(prices) : null
  let decision = gate
  if (!report) decision = missing
  else if (report.state === 'review' || report.holds?.length) decision = review
  else if (!open.length) decision = status('complete')
  else if (gate.reason === 'short') decision = gate
  else if (report.state === 'power') decision = status('waiting', 'power')
  else if (
    open.some((c) => c.state === 'running') ||
    (['running', 'preparing'].includes(report.state) && !report.current && gate === approval)
  )
    decision = status('active')
  else if (['paused', 'storage', 'pressure'].includes(report.state)) decision = status('held', 'resume')
  else if (!['planned', 'running', 'preparing'].includes(report.state)) decision = review
  else if (prices.some((price) => price >= deadline)) decision = status('held', 'time')
  else if (seconds === null && gate === approval) decision = missing
  return {
    id,
    suite,
    route,
    cap,
    done,
    total: list.length,
    seconds,
    deadline,
    required: minRate(cap, deadline),
    ...decision,
  }
}

// Each new restore and mask inherits the wall time of its own parent on that question.
// The parent price omits any new overhead. These are never scores for the new methods.
function parentPrices(previous) {
  if (previous?.state !== 'complete' || previous.holds?.length || screening.source !== archive.digest)
    return null
  const parents = new Map(
    Object.entries(screening.candidates).flatMap(([arm, parent]) => [
      [arm, parent],
      [screening.controls[arm], parent],
    ]),
  )
  const key = ({ suite, id, cap }, arm) => JSON.stringify([suite, id, cap, arm])
  const prices = new Map(previous.rows.map((r) => [key(r, r.variant), r.wall]))
  return (job) => {
    const parent = parents.get(job.variant) ?? job.variant
    const price = prices.get(key(job, parent))
    return screening.closeRows[job.variant] === archive.closeRows[parent] &&
      Number.isFinite(price) &&
      price > 0
      ? price
      : null
  }
}

// A planning scenario only. The two releases require separate approvals and exclusive access.
export function eveningPlan({ pilot, handoff, tasks, budget, previous, future, divergence, divergenceLong, now = Date.now() } = {}) {
  const window = night(now)
  const source = pilot?.digest === calibration.source ? observation(pilot, tasks) : null
  const readings = source ? budgetReadings(pilot, source) : []
  const [coq, coding] = readings
  const cap = calibration.lanes[0].caps[0]
  const trial = coq ? projectBudget(coq, cap) : null
  const idle = ['paused', 'complete'].includes(source?.state) && !source.holds?.length
  const eligible = handoff === 'finished' && idle && coq?.grade?.reward === 0 && coq.rate
  const baseline = planned(
    'coq',
    'ud-tasks-128',
    jobs(calibration),
    observation(calibration, budget),
    () => trial?.seconds,
    eligible ? approval : status('waiting', 'pilot'),
  )

  const prior = observation(archive, previous)
  const price = parentPrices(prior)
  const report = observation(screening, future)
  const list = jobs(screening)
  const panel = (id, gate) =>
    planned(
      id,
      'ud-future-' + id,
      list.filter((j) => j.suite === 'gpqa-' + id),
      report,
      (j) => price?.(j),
      gate,
    )
  const short = panel('short', price ? approval : missing)
  const long = panel(
    'long',
    short.state === 'complete' ? (price ? approval : missing) : status('waiting', 'short'),
  )
  const steps = [baseline, short, long]
  const shortCheck = linkedPanel(report, divergence?.feed)
  if (shortCheck?.suite === 'gpqa-short') {
    short.done += shortCheck.cells.length
    short.total += shortCheck.cells.length
    // Conservative route proxy, excluding the unknown cost of comparing the two draws.
    const routePrice = job => {
      if (!price) return null
      const costs = [routed.reference, routed.edited].map(variant =>
        prior.rows.find(r => r.suite === job.suite && r.id === job.id && r.cap === job.cap &&
          r.variant === variant && archive.closeRows[variant] === routed.closeRows[variant])?.wall)
      return costs.every(n => Number.isFinite(n) && n > 0) ? Math.max(...costs) : null
    }
    const ready = long.state === 'complete' && report.state === 'complete'
    const native = ready ? observation(routed, divergenceLong) : {state:'planned', rows:[]}
    const next = planned('p119', 'ud-future-long', jobs(routed), native, routePrice,
      ready ? approval : status('waiting','long'))
    if (next.state === 'complete' && !linkedPanel(report,native)) {
      Object.assign(next, {done:null, seconds:null}, review)
    }
    steps.push(next)
  }
  const seconds = sum(steps.map((step) => step.seconds))

  const estimate = coding ? projectBudget(coding, cap) : null
  const deadline = deadlines.deepswe
  const later = [
    {
      id: 'deepswe',
      suite: 'deepswe',
      route: 'ud-tasks-deepswe',
      cap,
      done: null,
      total: null,
      seconds: estimate?.seconds ?? null,
      deadline,
      required: minRate(cap, deadline),
      ...status('held', estimate?.state === 'over' ? 'time' : 'revision'),
    },
    planned(
      'nl2repo',
      'ud-tasks-nl2repo',
      jobs(taskDraft()).filter((j) => j.suite === 'nl2repo'),
      source,
      () => null,
      status('waiting', 'pilot'),
    ),
    {
      id: 'final',
      suite: null,
      route: 'ud-tasks',
      cap: null,
      done: null,
      total: null,
      seconds: null,
      deadline: null,
      required: null,
      ...status('held', 'confirmation'),
    },
  ]
  // The tool supervisor requests a pause 20 seconds before the absolute cutoff.
  const fits =
    seconds === null
      ? null
      : seconds < window.remainingSeconds &&
        steps.every((step) => step.reason !== 'time') &&
        (baseline.done === baseline.total || baseline.seconds + 20 < window.remainingSeconds)
  return { ...window, steps, later, seconds, fits, autoStart: false }
}
