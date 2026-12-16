import divergence from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import { stageRows } from './stagePlan.js'
import { jobs, validate } from './contracts.js'
import { runCells } from './runResults.js'
import { futurePairs } from './futurePairs.js'
import pilot from '../../benchmark/transfer-pilot-v1.json' with { type: 'json' }
import original from '../../benchmark/transfer-nights-v1.json' with { type: 'json' }
import baseline from '../../benchmark/bench-baseline-v1.json' with { type: 'json' }
import metal from '../../benchmark/bench-ud-v1.json' with { type: 'json' }
import extended from '../../benchmark/bench-registry-v1.json' with { type: 'json' }

// Keep worker safety settings observable. Tests check these against bench_runner.py.
export const deadlines = Object.freeze({ 'gpqa-short': 600, 'gpqa-long': 1800, baseline: 600, terminal: 30500, deepswe: 13000, nl2repo: 13000 })
export const cutoffs = ['limit', 'turns', 'prefill', 'timeout']
const sum = (list, field) =>
  list.length && list.every((r) => Number.isFinite(r[field])) ? list.reduce((v, r) => v + r[field], 0) : null
export const minRate = (tokens, seconds) => (seconds > 0 ? Math.ceil((tokens * 10) / seconds) / 10 : null)

// Loops overlap outcome categories. Only count observed, graded traces in the loop denominator.
export function baselineHealth(cells) {
  const grades = cells.filter((c) => (c.job.suite === 'baseline' || c.job.suite.startsWith('gpqa-')) && c.graded)
  if (!grades.length) return null
  const scans = grades.filter((c) => Number.isSafeInteger(c.row.repeatTokens))
  const count = (state) => grades.filter((c) => c.state === state).length
  return {
    graded: grades.length,
    correct: count('solved'),
    wrong: count('failed'),
    invalid: count('invalid'),
    limit: count('limit'),
    scanned: scans.length,
    loops: scans.length ? scans.filter((c) => c.row.repeatTokens > 0).length : null,
    longest: scans.length ? Math.max(...scans.map((c) => c.row.repeatTokens)) : null,
  }
}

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
  const registry = frozen.version >= 4 ? metal : frozen.version === 2 ? original : extended
  return {
    schema: 'qwentum.results.v1',
    planDigest: frozen.digest,
    protocolDigest: feed.protocol,
    registryDigest: frozen.registry,
    ...(frozen.version === 5 && { originalPlanDigest: frozen.source }),
    ...(frozen.version === 7 && {
      split: frozen.split, sourceReceipt: frozen.sourceReceipt, candidates: frozen.candidates,
      controls: frozen.controls, afterClose: frozen.afterClose, observation: frozen.observation,
      proposal: frozen.proposal, screening: frozen.screen,
      comparisons: frozen.lanes.map(({ suite }) => {
        const totals = feed.coverage?.[suite]
        const keys = ['graded', 'comparable', 'terminal', 'history', 'fourth']
        const observed = totals && keys.every(k => Number.isSafeInteger(totals[k]) && totals[k] >= 0)
        return {
          suite, pairs: futurePairs(feed, suite),
          pairCoverage: observed ? Object.fromEntries(keys.map(k => [k, totals[k]])) : null,
        }
      }),
      autoTransfer: false,
    }),
    ...(frozen.previous && { previousPlanDigest: frozen.previous, developmentDigest: frozen.development }),
    ...(frozen.version === 6 && { qualificationDigest: frozen.source, policyDigest: frozen.policy }),
    ...(frozen.version === 8 && { pilotPlanDigest: frozen.source, policyDigest: frozen.policy, autoTransfer: false }),
    ...(frozen.version === 9 && {
      proposal: frozen.proposal, split: frozen.split, goal: frozen.goal, sourceReceipt: frozen.sourceReceipt,
      ...(frozen.afterLong ? { afterLong: frozen.afterLong, requiresShort: frozen.requiresShort } : { afterShort: frozen.afterShort }),
      comparators: frozen.comparators, coupling: frozen.coupling, commit: frozen.commit, autoTransfer: false,
    }),
    updatedAt: new Date(feed.updated).toISOString(),
    coverage: { graded: done, planned: trials.length, complete: done === trials.length },
    mode: frozen.mode,
    model: registry === metal ? metal.model : pilot.settings.model,
    ...(registry === metal && {
      runtime: metal.runtime,
      revision: metal.revision,
      weights: metal.shards.map((file) => file.sha256),
      contextWindow: frozen.planningOnly || frozen.version === 12 ? frozen.context : [5,7,9,10,11].includes(frozen.version) || frozen.digest === '83ade11b41e1e10e69c8ac2b6e58d64b0fd5a379d802a3e8ac088af2a4b95688' ? 6144 : metal.window,
      gpuLayers: frozen.version === 12 ? frozen.execution.gpuLayers : frozen.version >= 5 || frozen.digest === '83ade11b41e1e10e69c8ac2b6e58d64b0fd5a379d802a3e8ac088af2a4b95688' ? 31 : 'all',
    }),
    effort: pilot.settings.effort,
    decoding: registry === metal ? metal.decoding : pilot.settings.decoding,
    language: pilot.settings.language,
    context: frozen.context,
    turnCap: frozen.turnCap,
    ...(frozen.version === 12 && {cycle:frozen.cycle,requiresShort:frozen.requiresShort}),
    ...(frozen.version >= 10 && { stageRevision:frozen.revision,
      ...(frozen.stage && {stage:frozen.stage,evidence:frozen.evidence}),autoTransfer:false }),
    closeRows: frozen.version >= 10 ? Object.fromEntries([...new Set(frozen.variants.flatMap(id =>
      id === 'P119' ? ['Original','H16.3'] : [id]))].map(id => [id, stageRows[id]])) : frozen.version === 9 ? frozen.closeRows :
      Object.fromEntries(frozen.variants.map((id) => [id, (frozen.closeRows ?? registry.arms)[id]])),
    benchmarks: frozen.lanes.map(({ suite }) => ({
      suite,
      ...(suite.startsWith('gpqa-')
        ? { sourceDigest: '0926ee24949d02ed6748eb75a2611546c34479e30ddc42efd01d6f1681aaa48a',
            scoring: 'GPQA strict · high · natural stop' }
        : { sourceDigest: suite === 'baseline' ? baseline.sourceDigest : pilot.suites[suite].sourceDigest,
            scoring: suite === 'baseline' ? baseline.scoring : pilot.suites[suite].scoring }),
      attemptSeconds: deadlines[suite],
    })),
    trials: cells.map(({ job, graded, row }) => ({
      ...job,
      grade: graded
        ? {
            reward: row.reward,
            ...(job.suite.startsWith('gpqa-') && {
              repeatTokens: row.repeatTokens ?? null, gpqaStatus: row.gpqaStatus, naturalEnd: row.naturalEnd,
              ...(frozen.version === 7 && { closes: row.closes ?? null }),
              ...((frozen.version === 9 || (frozen.version >= 10 && row.variant === 'P119')) && {
                route: [divergence.reference, divergence.edited].includes(row.route) ? row.route : null,
                decisionIndex: Number.isSafeInteger(row.decisionIndex) && row.decisionIndex >= 0 &&
                  row.decisionIndex < row.generated ? row.decisionIndex : null,
              }),
              sequenceChecked: row.repeatScan !== undefined,
              repeatedSpan: row.repeatScan ? {
                start: row.repeatScan.start, length: row.repeatScan.length, period: row.repeatScan.period,
              } : null,
            }),
            ...(job.suite === 'baseline' && { repeatTokens: row.repeatTokens ?? null }),
            end: row.end,
            ...Object.fromEntries(measures.map((key) => [key, Number.isFinite(row[key]) ? row[key] : null])),
          }
        : null,
    })),
  }
}
