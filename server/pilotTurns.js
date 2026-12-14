import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import pilot from '../benchmark/transfer-pilot-v1.json' with { type: 'json' }
import nights from '../benchmark/transfer-nights-v1.json' with { type: 'json' }

const read = async (path) => JSON.parse(await readFile(path, 'utf8'))
const count = (n) => Number.isSafeInteger(n) && n >= 0
const sum = (items, key) => items.reduce((total, item) => total + item[key], 0)

// Only numeric observations and a fixed action vocabulary leave the private directory.
// Never return a prompt, output, shell command, token IDs, hash or raw log line.
export function completedTurns(receipt, row, digest) {
  const { trace, job } = receipt
  if (
    !count(row.generated) ||
    !count(row.reasoning) ||
    row.generated > row.cap ||
    !digest ||
    receipt.digest !== digest ||
    !Array.isArray(job) ||
    job[0] !== row.suite ||
    job[1] !== row.id ||
    job[2] !== row.cap ||
    !Array.isArray(trace) ||
    !trace.length ||
    trace.length !== row.turns ||
    receipt.generated !== row.generated ||
    receipt.reasoning !== row.reasoning ||
    receipt.end !== row.end ||
    !trace.every(
      (turn) =>
        count(turn.emitted) &&
        count(turn.reasoning) &&
        turn.reasoning <= turn.emitted &&
        ['run', 'submit', 'invalid'].includes(turn.action),
    ) ||
    sum(trace, 'emitted') !== row.generated ||
    sum(trace, 'reasoning') !== row.reasoning
  )
    return null
  return trace.map(({ emitted, reasoning, action }, i) => ({
    emitted,
    reasoning,
    action: i === trace.length - 1 && row.end === 'limit' ? 'limit' : action,
  }))
}

// The live engine reports emitted counts at turn boundaries. Reasoning is
// available only in the checkpoint, so never infer it from the generated count.
export function liveTurns(log, row) {
  if (
    !count(row.inputs) ||
    !count(row.turns) ||
    !row.turns ||
    !count(row.generated) ||
    row.generated > row.cap
  )
    return null
  const lines = Array.from(
    log.matchAll(/^strata serve: prompt (\d+) tokens = .*?, (\d+) generated in \d+ ms/gm),
  )
  if (lines.length < row.turns - 1) return null
  const done = lines
    .slice(0, row.turns - 1)
    .map(([, input, output]) => ({ inputs: Number(input), emitted: Number(output) }))
  if (sum(done, 'inputs') >= row.inputs || sum(done, 'emitted') > row.generated) return null
  return [
    ...done.map(({ emitted }) => ({ emitted })),
    { emitted: row.generated - sum(done, 'emitted'), active: true },
  ]
}

// Live generation and its bars must come from the same five-second sample.
// Archive details are fetched separately, and only for the selected attempt.
export async function pilotReport(root) {
  const feed = await read(join(root, '.bench-cache/original-night-v2/live.json')).catch((error) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  const current = feed?.current
  if (current && feed.state === 'running' && current.turns > 0) {
    const path = '/original-turns/' + [current.suite, current.id, current.cap].join('/')
    current.turnData = await pilotTurns(root, path, feed).catch(() => null)
  }
  return feed
}

export async function pilotTurns(root, url, snapshot) {
  const [, suite, id, amount] = /^\/original-turns\/(\w+)\/([\w-]+)\/(\d+)$/.exec(url) ?? []
  const cap = Number(amount)
  if (
    !Object.hasOwn(pilot.suites, suite) ||
    !pilot.suites[suite].ids.includes(id) ||
    !pilot.settings.caps.includes(cap)
  )
    return null
  const dir = join(root, '.bench-cache/original-night-v2')
  const feed = snapshot ?? (await read(join(dir, 'live.json')))
  if (
    !feed.digest ||
    feed.pilot !== nights.pilot ||
    feed.digest !== (await read(join(dir, 'protocol.json'))).digest
  )
    return null
  const matches = (item) => item?.suite === suite && item.id === id && item.cap === cap
  const row = feed.rows.find(matches)
  const folder = join(dir, [suite, id, cap].join('-'))
  if (row?.variant === 'Original')
    return completedTurns(await read(join(folder, 'result.json')), row, feed.digest)
  if (feed.holds?.some((r) => matches(r) && r.reason === 'infrastructure')) {
    // The generation may have succeeded even when grading was interrupted.
    const checkpoint = await read(join(folder, 'checkpoint.json'))
    return completedTurns(checkpoint, { ...checkpoint, suite, id, cap }, feed.digest)
  }
  const current = feed.current
  if (
    feed.state !== 'running' ||
    !matches(current) ||
    !Number.isFinite(feed.updated) ||
    Math.abs(Date.now() - feed.updated) > 45000
  )
    return null
  if (current.phase === 'verifying')
    return completedTurns(await read(join(folder, 'checkpoint.json')), current, feed.digest)
  if (current.phase !== 'generating') return null
  const progress = await read(join(folder, 'progress.json'))
  const request = await read(join(dir, 'request.json'))
  if (
    !progress.tag ||
    progress.tag !== request.tag ||
    request.digest !== feed.digest ||
    !count(progress.turns) ||
    !count(progress.generated) ||
    current.turns > progress.turns ||
    progress.generated < current.generated
  )
    return null
  return liveTurns(await readFile(join(folder, 'engine.log'), 'utf8'), current)
}
