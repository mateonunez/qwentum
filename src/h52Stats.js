export function comparisonStatus(forecast, rows, index) {
  if (!forecast) return 'pending'
  const [base] = forecast.predictions
  if (
    !forecast.valid ||
    (rows[0] && (base.prefix !== rows[0].prefix || rows[0].closed !== (base.stop != null)))
  )
    return 'invalid'
  const pred = forecast.predictions[index]
  const actual = rows[index]
  if (pred.stop == null && base.stop != null) return 'beyond'
  if (!actual || !rows[0]) return 'pending'
  if ((actual.closed ? actual.reasoning : null) !== pred.stop || actual.prefix !== pred.prefix) return 'miss'
  return pred.stop == null ? 'noStop' : 'hit'
}

export function pairedStats(cases, i) {
  const pairs = cases.filter((q) => q.rows[0] && q.rows[i])
  const loss = pairs.filter((q) => q.rows[0].status === 'correct' && q.rows[i].status !== 'correct').length
  const gain = pairs.filter((q) => q.rows[0].status !== 'correct' && q.rows[i].status === 'correct').length
  const delta = (k) => {
    const sum = (j) => pairs.reduce((acc, q) => acc + q.rows[j][k], 0)
    if (!i || !pairs.length || !sum(0)) return null
    return 100 * (sum(i) / sum(0) - 1)
  }
  return { n: pairs.length, loss, gain, tokens: delta('emitted'), time: delta('ms') }
}
