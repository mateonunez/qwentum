export function totals(rows) {
  const count = (state) => rows.filter((r) => r.status === state).length
  return {
    n: rows.length,
    correct: count('correct'),
    wrong: count('wrong'),
    unfinished: count('unfinished'),
    invalid: count('invalid'),
    emitted: rows.reduce((s, r) => s + r.emitted, 0),
    ms: rows.reduce((s, r) => s + r.ms, 0),
    delivered: rows.filter((r) => (r.fallback ?? r).status === 'correct').length,
    extraMs: rows.reduce((s, r) => s + (r.fallback?.ms ?? 0), 0),
    extraTokens: rows.reduce((s, r) => s + (r.fallback?.emitted ?? 0), 0),
    fallback: rows.filter((r) => !!r.fallback).length,
  }
}

export function paired(before, after, withFallback = false) {
  const n = Math.min(before.length, after.length)
  const rows = [before.slice(0, n), after.slice(0, n)]
  const [a, b] = rows.map(totals)
  const score = (r) => (withFallback && r.fallback ? r.fallback : r).status
  const corrected = rows[1].filter((r, i) => score(r) === 'correct' && score(before[i]) === 'wrong').length
  const delivered = rows[1].filter(
    (r, i) => score(r) === 'correct' && !['correct', 'wrong'].includes(score(before[i])),
  ).length
  const lost = rows[1].filter((r, i) => score(r) !== 'correct' && score(before[i]) === 'correct').length
  const tokens = (r) => r.emitted + (withFallback ? r.extraTokens : 0)
  const ms = (r) => r.ms + (withFallback ? r.extraMs : 0)
  return {
    n,
    corrected,
    delivered,
    lost,
    tokens: tokens(b) - tokens(a),
    ms: ms(b) - ms(a),
    tokenRatio: n ? tokens(b) / tokens(a) - 1 : null,
    timeRatio: n ? ms(b) / ms(a) - 1 : null,
  }
}
