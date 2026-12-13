// H10 decisions and paired outcomes use separate denominators when H1 is still running.
export function routingAudit(panel) {
  const rows = (name) => panel.arms.find((arm) => arm.name === name)?.rows ?? []
  const baseline = rows('H1')
  const result = { h1: 0, h2: 0, paired: 0, gains: 0, losses: 0, same: 0 }
  rows('H10').forEach((row, i) => {
    if (!row) return
    if (row.selected === 1) result.h1++
    if (row.selected === 2) result.h2++
    const ref = baseline[i]
    if (!ref) return
    result.paired++
    if (row.status === 'correct' && ref.status !== 'correct') result.gains++
    if (row.status !== 'correct' && ref.status === 'correct') result.losses++
    if (row.sequence && row.sequence === ref.sequence) result.same++
  })
  return result
}
