// Cost is measured in serial token steps. The draft selector never receives the unseen suffix.
export function unitSketch(row) {
  if (row.length !== 64 || !row.every(Number.isFinite)) throw Error('Missing 64D state')
  const norm = Math.sqrt(row.reduce((s, v) => s + v * v, 0))
  if (!norm) throw Error('Zero state')
  return row.map((v) => v / norm)
}

// h[t] has already selected x[t]. A donor may only offer tokens through x[t].
export function donors(prefix, states) {
  const t = prefix.length - 1
  const pool = []
  for (let j = t - 1; j >= 0; j--) {
    if (prefix[j] !== prefix[t]) continue
    let depth = 1
    while (j >= depth && prefix[j - depth] === prefix[t - depth]) depth++
    const similarity = states[j].reduce((s, v, k) => s + v * states[t][k], 0)
    pool.push({ j, depth, similarity, draft: prefix.slice(j + 1, Math.min(j + 5, t + 1)) })
  }
  if (!pool.length) return null
  const text = pool.reduce((a, b) => b.depth > a.depth ? b : a)
  const lexical = [...pool].sort((a, b) => b.depth - a.depth).slice(0, 4)
  // Stable sort preserves recency on ties.
  pool.sort((a, b) => b.similarity - a.similarity)
  const compact = pool.find((p) => p.depth === text.depth)
  const shortlist = [text, ...pool.filter((p) => p !== text).slice(0, 3)]
  return { text, compact, shortlist, lexical }
}

function hits(x, t, donor) {
  let k = 0
  while (k < donor.draft.length && x[t + 1 + k] === donor.draft[k]) k++
  return k
}

export function replay(tokens, coordinates) {
  const n = tokens.length
  if (n < 2 || coordinates.length < n - 1)
    throw Error('Incomplete replay')
  const states = coordinates.slice(0, n - 1).map(unitSketch)
  const offers = states.map((_, t) => donors(tokens.slice(0, t + 1), states.slice(0, t + 1)))
  const out = { tokens: n }
  for (const policy of ['text', 'compact']) {
    let checks = 0
    let accepted = 0
    for (let t = 0; t < n - 1; t++) {
      const offer = offers[t]?.[policy]
      if (!offer || offer.depth < 3) continue
      checks++
      const k = hits(tokens, t, offer)
      accepted += k
      t += k
    }
    out[policy] = { checks, accepted }
  }

  // Hindsight only. Give a hypothetical memory selector free access to the true
  // continuation and allow it to abstain, even where the text policy would check.
  function best(pool, price) {
    const oracle = new Float64Array(n + 1)
    for (let t = n - 2; t >= 0; t--) {
      oracle[t] = oracle[t + 1]
      for (const d of offers[t]?.[pool] ?? []) {
        const k = hits(tokens, t, d)
        // Shortening a draft can enable a more profitable next decision.
        for (let a = 1; a <= k; a++)
          oracle[t] = Math.max(oracle[t], a - price + oracle[t + 1 + a])
      }
    }
    return oracle[0]
  }
  out.bounds = [0.5, 1].map((price) => ({
    price, lexical: best('lexical', price), shortlist: best('shortlist', price),
  }))
  return out
}

export function summary(groups, price = 1) {
  if (!groups.length) throw Error('Missing groups')
  const sum = (get) => groups.reduce((s, g) => s + get(g), 0)
  const net = (g, k) => g[k].accepted - price * g[k].checks
  const tokens = sum((g) => g.tokens)
  const text = sum((g) => net(g, 'text'))
  const compact = sum((g) => net(g, 'compact'))
  const bound = (g, key) => {
    const value = g.bounds.find((b) => b.price === price)?.[key]
    if (!Number.isFinite(value)) throw Error('Missing bound')
    return value
  }
  const ceiling = sum((g) => bound(g, 'shortlist'))
  const lexical = sum((g) => bound(g, 'lexical'))
  const remaining = tokens - text
  return { tokens, text, compact, ceiling, remaining, lexical, upperPct: 100 * (ceiling - text) / remaining }
}

export function closeAudit(panel, variants) {
  // The Long panel intentionally omits deferred H25.3-L. Never fill missing cells with zeros.
  const arms = variants.map((id) => panel.arms.find((a) => a.name === id)).filter(Boolean)
  if (!arms.length || !panel.ids.length) throw Error('No observed arms')
  const missing = variants.filter((name) => !arms.some((a) => a.name === name))
  const rows = arms.flatMap((a) => a.rows)
  if (arms.some((a) => a.rows.length !== panel.ids.length) ||
      rows.some((r) => !r?.sequence || !r.status || !Number.isInteger(r.reasoning)))
    throw Error('Incomplete panel')
  const collisions = []
  let shared = 0
  for (const [i, id] of panel.ids.entries()) {
    const finished = arms.map((a) => a.rows[i]).filter((r) => r.status !== 'unfinished')
    for (const group of Object.values(Object.groupBy(finished, (r) => r.reasoning))) {
      if (group.length < 2) continue
      shared++
      if (new Set(group.map((r) => r.sequence)).size > 1)
        collisions.push({ id, reasoning: group[0].reasoning, count: group.length })
    }
  }
  const invalid = rows.filter((r) => r.status === 'invalid')
  if (invalid.some((r) => !Number.isInteger(r.closeCount))) throw Error('Missing closure count')
  const repeated = invalid.filter((r) => r.closeCount > 1)
  return {
    questions: panel.ids.length, arms: arms.length, missing, invalid: invalid.length,
    repeated: repeated.length, shared, collisions,
  }
}

export function development(traces, stops) {
  if (traces.length !== stops.length || !traces.length) throw Error('Unmatched H37 groups')
  const all = []
  const capped = []
  const censored = []
  for (const [i, { x, h }] of traces.entries()) {
    all.push({ group: i + 1, ...replay(x, h) })
    const step = stops[i]
    if (step === null) {
      censored.push(i + 1)
      continue
    }
    if (!Number.isInteger(step) || step < 1 || step > x.length) throw Error('Invalid H37 stop')
    // The intervention can alter the continuation. End at the first positive CLOSE margin.
    capped.push({ group: i + 1, ...replay(x.slice(0, step).concat(248069), h) })
  }
  return { all, capped, censored }
}
