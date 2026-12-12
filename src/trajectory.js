// Require two distinct observations, including the terminal one.
export function timing(points) {
  const first = points.findIndex((p) => p.margin > 0)
  const start = points.findLastIndex((p) => p.margin <= 0) + 1
  const stable = start < points.length - 1 ? points[start].t : null
  return {
    first: first < 0 ? null : points[first].t,
    stable,
    crossed: stable != null && start > 0,
    final: points.at(-1)?.margin > 0,
  }
}

export function predict({ times, coeff }, phi) {
  const rad = (phi * Math.PI) / 180
  return times.map((t, i) => {
    const gaps = coeff[0][i].map(
      (bias, k) => bias + Math.cos(rad) * coeff[1][i][k] + Math.sin(rad) * coeff[2][i][k],
    )
    return { t, margin: Math.min(...gaps) }
  })
}

export function change(before, after) {
  if (before == null) return after == null ? 'none' : 'new'
  if (after == null) return 'lost'
  return after < before ? 'earlier' : after > before ? 'later' : 'same'
}

export function matched(original, rows) {
  const result = {
    n: 0,
    positive: 0,
    stable: 0,
    earlier: 0,
    later: 0,
    new: 0,
    lost: 0,
    same: 0,
    none: 0,
    corrections: 0,
    regressions: 0,
  }
  rows.forEach((row, i) => {
    if (!row.finished || !original[i]?.finished) return
    const base = timing(original[i].points)
    const actual = timing(row.points)
    result.n++
    result.positive += Number(actual.final)
    result.stable += Number(actual.stable != null)
    result[change(base.stable, actual.stable)]++
    if (base.final !== actual.final) result[actual.final ? 'corrections' : 'regressions']++
  })
  return result
}
