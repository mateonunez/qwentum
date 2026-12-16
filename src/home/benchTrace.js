// Grouped GPQA writes a trace every 128 tokens or at completion.
export function previousTrace(plan, feed, row) {
  if (plan.version !== 12 || !plan.capture || feed?.state !== 'running' ||
      !row || row !== feed.current || row.generated > 0) return null
  const last = feed.rows.at(-1)
  return last?.index === row.index - 1 && last.suite === row.suite && last.turns === 1 ? last : null
}

// The dashboard and local trace can advance at different instants. Never join attempts by index alone.
export function readTrace({ plan, feed, row, trace }) {
  const empty = (state) => ({ state, items: [], flags: [] })
  if (!row?.turns) return empty('waiting')
  if (trace?.error) return empty('unavailable')
  const data = trace?.data
  if (!data) return empty('loading')
  const running = feed?.state === 'running' && feed.current?.index === row.index && row.phase !== 'verifying'
  if (
    !row.tag ||
    !feed?.protocol ||
    !plan.digest ||
    data.digest !== plan.digest ||
    feed.digest !== plan.digest ||
    data.protocol !== feed.protocol ||
    data.index !== row.index ||
    data.tag !== row.tag ||
    !Array.isArray(data.turns) ||
    !data.turns.length
  )
    return empty(running ? 'syncing' : 'unavailable')

  const flags = []
  let generated = 0,
    reasoning = 0
  const items = data.turns.map((turn, i) => {
    generated += turn.emitted
    reasoning += turn.reasoning
    const flag = turn.action === 'invalid' || turn.action === 'limit' || turn.omitted > 0 || !!turn.clipped
    if (flag) flags.push(i)
    return {
      ...turn,
      text: plan.capture ? turn.text : undefined,
      flag,
      atBudget: turn.action === 'limit' && generated === row.cap,
    }
  })
  const aligned = generated === row.generated && reasoning === row.reasoning && items.length === row.turns
  if (!aligned && !running) return empty('unavailable')
  return { state: aligned ? 'ready' : 'syncing', items, flags }
}

export function nextFlag(flags, position) {
  return flags.find((i) => i > position) ?? flags[0]
}
