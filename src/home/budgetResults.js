import { pilotCaps, pilotTasks } from '../transfer.js'

export const suites = Object.keys(pilotTasks)
export const tasks = suites.flatMap((suite) =>
  pilotTasks[suite].map(({ id, title }) => ({
    suite,
    id,
    label: suite === 'terminal' ? title : suite === 'deepswe' ? id.split('-')[0] : id,
  })),
)
export const slots = pilotCaps.flatMap((cap) => tasks.map((task) => ({ ...task, cap })))
export const matches = (slot, item) =>
  slot.suite === item?.suite && slot.id === item.id && slot.cap === item.cap

// A file can pass the grader even when generation hit its limit.
export function attempt(feed, slot) {
  const match = (item) => matches(slot, item)
  const row = feed?.rows.find(match)
  if (row) return { state: row.end, row }
  if (match(feed?.current)) return { state: 'running', row: feed.current }
  const hold = feed?.holds.find(match)
  return hold ? { state: 'held', reason: hold.reason } : { state: 'pending' }
}

export function focusSlot(feed, suite) {
  const accepts = (item) => item && (!suite || item.suite === suite)
  if (accepts(feed?.current)) return feed.current
  return feed?.rows.findLast(accepts) ?? slots.find(accepts)
}

// Order is frozen by the pilot. A pending slot is not evidence that a worker started.
export function nextSlot(feed) {
  return feed && slots.find((slot) => attempt(feed, slot).state === 'pending')
}

export function summarize(rows) {
  const sum = (key) =>
    rows.length && rows.every((r) => Number.isFinite(r[key])) ? rows.reduce((a, r) => a + r[key], 0) : null
  const count = (end) =>
    rows.length && rows.every((r) => r.end) ? rows.filter((r) => r.end === end).length : null
  const limit = count('limit')
  const timeout = count('timeout')
  const reward = sum('reward')
  return {
    count: rows.length,
    solved: rows.length ? rows.filter((r) => r.reward === 1).length : null,
    score: reward != null ? reward / rows.length : null,
    failed:
      reward != null && count('submitted') != null
        ? rows.filter((r) => r.end === 'submitted' && r.reward === 0).length
        : null,
    limit,
    timeout,
    invalid: count('invalid'),
    cutoffs: limit == null ? null : limit + timeout,
    reasoning: sum('reasoning'),
    generated: sum('generated'),
    active: sum('active'),
    wall: sum('wall'),
  }
}

// Only like-for-like rows can be ranked. The Python review owns the recommendation.
export function compareBudgets(feed, suite) {
  const ids = pilotTasks[suite].map(({ id }) => id)
  const byCap = pilotCaps.map((cap) => ({
    cap,
    rows: feed?.rows.filter((r) => r.suite === suite && r.cap === cap) ?? [],
  }))
  const shared = ids.filter((id) => byCap.every(({ rows }) => rows.some((r) => r.id === id)))
  const complete = shared.length === ids.length
  const proposal = complete && feed?.state !== 'stale' ? feed?.budgets?.[suite]?.budget : null
  const stages = byCap.map(({ cap, rows }) => {
    const stats = summarize(rows)
    const excluded = stats.cutoffs != null && stats.cutoffs * 2 >= ids.length
    return {
      cap,
      ...stats,
      excluded,
      proposed: !excluded && proposal === cap,
      paired: summarize(rows.filter((r) => shared.includes(r.id))),
    }
  })
  if (shared.length)
    stages.sort(
      (a, b) =>
        Number(b.proposed) - Number(a.proposed) ||
        b.paired.score - a.paired.score ||
        b.paired.solved - a.paired.solved ||
        a.cap - b.cap,
    )
  return { stages, shared: shared.length, size: ids.length, complete }
}
