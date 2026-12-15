import { jobs, validate } from './contracts.js'
import { runCells } from './runResults.js'
import pilot from '../../benchmark/transfer-pilot-v1.json' with { type: 'json' }
import original from '../../benchmark/transfer-nights-v1.json' with { type: 'json' }
import extended from '../../benchmark/bench-registry-v1.json' with { type: 'json' }

// Keep worker safety settings observable. Tests check these against bench_runner.py.
export const deadlines = Object.freeze({ 'gpqa-short': 600, 'gpqa-long': 1800, baseline: 600, terminal: 30500, deepswe: 13000, nl2repo: 13000 })
export const cutoffs = ['limit', 'turns', 'prefill', 'timeout']
const sum = (list, field) =>
  list.length && list.every((r) => Number.isFinite(r[field])) ? list.reduce((v, r) => v + r[field], 0) : null
export const minRate = (tokens, seconds) => (seconds > 0 ? Math.ceil((tokens * 10) / seconds) / 10 : null)

export function scheduleSummary(list, feed) {
  const cells = runCells(list, feed)
  const graded = cells.filter((c) => c.graded).map((c) => c.row)
  const open = cells.filter((c) => !c.graded)
  const active = open.find((c) => c.state === 'running')
  const waiting = open.find((c) => c.state === 'held' || c.state === 'unverified')
  const limits = graded.filter((r) => cutoffs.includes(r.end))
  const work = sum(graded, 'generated')
  const wall = sum(graded, 'wall')
  return {
    cells,
    active,
    waiting,
    focus: active ?? waiting ?? open[0],
    next: open.find((c) => c.state === 'pending'),
    done: graded.length,
    held: open.filter((c) => c.state === 'held' || c.state === 'unverified').length,
    total: list.length,
    cap: sum(list, 'cap'),
    wall,
    work,
    tools: sum(graded, 'toolSeconds'),
    verification: sum(graded, 'verifySeconds'),
    model: sum(graded, 'active'),
    limited: limits.length,
    limitCredits: limits.filter((r) => r.reward > 0).length,
    rate: wall > 0 && work > 0 ? work / wall : null,
  }
}

// An explicit planning scenario, never an ETA or a change to the worker.
export function budgetScenario(list, rate) {
  const cap = sum(list, 'cap')
  const valid = Number.isFinite(rate) && rate > 0 && Number.isFinite(cap / rate)
  const rows = [...new Set(list.map((j) => j.suite))].map((suite) => {
    const trials = list.filter((j) => j.suite === suite)
    const seconds = deadlines[suite]
    const max = Math.max(...trials.map((j) => j.cap))
    return {
      suite,
      count: trials.length,
      seconds,
      max,
      minimum: minRate(max, seconds),
      atRisk: valid ? trials.filter((j) => j.cap / rate > seconds).length : null,
    }
  })
  return { cap, rows, seconds: valid && cap !== null ? cap / rate : null }
}

const identity = /^[0-9a-f]{64}$/
const measures = [
  'generated',
  'inputs',
  'reasoning',
  'turns',
  'active',
  'wall',
  'toolSeconds',
  'verifySeconds',
  'expected',
  'passed',
]
// A reviewed measurement export never serializes a worker object, free text, a trace or a launch token.
export async function resultSummary(plan, feed) {
  const frozen = await validate(plan)
  if (
    !feed ||
    feed.digest !== frozen.digest ||
    typeof feed.protocol !== 'string' ||
    !identity.test(feed.protocol) ||
    !Number.isSafeInteger(feed.updated)
  )
    throw Error('Missing execution identity')
  const trials = jobs(frozen)
  const { cells, done } = scheduleSummary(trials, feed)
  if (!done || done !== feed.rows.length || (feed.state === 'complete' && done !== trials.length))
    throw Error('Inconsistent grades')
  const registry = frozen.version === 2 ? original : extended
  return {
    schema: 'qwentum.results.v1',
    planDigest: frozen.digest,
    protocolDigest: feed.protocol,
    registryDigest: frozen.registry,
    updatedAt: new Date(feed.updated).toISOString(),
    coverage: { graded: done, planned: trials.length, complete: done === trials.length },
    mode: frozen.mode,
    model: pilot.settings.model,
    effort: pilot.settings.effort,
    decoding: pilot.settings.decoding,
    language: pilot.settings.language,
    context: frozen.context,
    turnCap: frozen.turnCap,
    closeRows: Object.fromEntries(frozen.variants.map((id) => [id, registry.arms[id]])),
    benchmarks: frozen.lanes.map(({ suite }) => ({
      suite,
      sourceDigest: pilot.suites[suite].sourceDigest,
      scoring: pilot.suites[suite].scoring,
      attemptSeconds: deadlines[suite],
    })),
    trials: cells.map(({ job, graded, row }) => ({
      ...job,
      grade: graded
        ? {
            reward: row.reward,
            end: row.end,
            ...Object.fromEntries(measures.map((key) => [key, Number.isFinite(row[key]) ? row[key] : null])),
          }
        : null,
    })),
  }
}
