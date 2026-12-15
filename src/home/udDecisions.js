import campaign from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import series from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import transfer from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }

// The display can include pending candidates. Selection always rereads private receipts.
export function pairedProgress(feed, target = feed?.digest) {
  if (!feed || ![series.digest, campaign.digest].includes(feed.digest)) return []
  const linked = target === campaign.digest && feed.digest === campaign.previous
  if (!linked && target !== feed.digest) return []
  const plan = target === campaign.digest ? campaign : series
  const progress = []
  for (const { suite, ids } of plan.lanes) {
    const rows = new Map()
    for (const row of feed.rows) {
      if (linked && !series.variants.includes(row.variant)) continue
      if (row.suite !== suite || !ids.includes(row.id) || !plan.variants.includes(row.variant)) continue
      const key = row.variant + '/' + row.id
      if (rows.has(key) || !['correct', 'wrong', 'invalid', 'unfinished'].includes(row.gpqaStatus)) return []
      rows.set(key, row)
    }
    for (const arm of plan.variants.slice(1)) {
      const pairs = ids.map((q) => [rows.get('Original/' + q), rows.get(arm + '/' + q)])
        .filter(([a, b]) => a && b)
      const count = (test) => pairs.filter(([a, b]) => test(a.gpqaStatus, b.gpqaStatus)).length
      const saving = (key) => {
        const sum = (index) => pairs.reduce((s, pair) => s + pair[index][key], 0)
        return sum(0) > 0 && Number.isFinite(sum(1)) ? 1 - sum(1) / sum(0) : null
      }
      const checked = pairs.filter(([, b]) => b.repeatScan !== undefined)
      if (!pairs.length) {
        progress.push({ arm, suite, matched: 0, expected: ids.length, decision: 'pending' })
        continue
      }
      const metrics = {
        lost: count((a, b) => a === 'correct' && b !== 'correct'),
        newWrong: count((a, b) => a !== 'wrong' && b === 'wrong'),
        newInvalid: count((a, b) => a !== 'invalid' && b === 'invalid'),
        longLoops: checked.length === pairs.length ? checked.filter(([, b]) => b.repeatScan).length : null,
        reasoningSavings: saving('reasoning'),
        tokenSavings: saving('generated'),
        activeSavings: saving('active'),
      }
      const failed = Object.entries(metrics).filter(([key, n]) =>
        n !== null && (key.endsWith('Savings') ? n < transfer.gates[key] : n > transfer.gates[key]),
      ).map(([key]) => key)
      const complete = pairs.length === ids.length && Object.values(metrics).every((n) => n !== null)
      progress.push({
        arm, suite, matched: pairs.length, expected: ids.length, ...metrics,
        corrected: count((a, b) => a === 'wrong' && b === 'correct'),
        recovered: count((a, b) => ['invalid', 'unfinished'].includes(a) && b === 'correct'),
        decision: !complete ? 'pending' : failed.length ? 'hold' : 'review',
      })
    }
  }
  return progress
}
