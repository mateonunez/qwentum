// Input is the top K ordinary token masses in descending order, before normalization.
// The CLOSE mass must be on the same scale. Ordinary tokens win exact ties.
export function nucleusWindow(weights, close, p = 0.95) {
  if (!Array.isArray(weights) || weights.length < 2 || !Number.isFinite(p) || !(p > 0 && p < 1) ||
      !Number.isFinite(close) || close < 0) return null
  const sums = [0]
  for (const [i, x] of weights.entries()) {
    if (!Number.isFinite(x) || x <= 0 || (i > 0 && x > weights[i - 1])) return null
    sums.push(sums[i] + x)
  }
  const total = sums.at(-1)
  if (!Number.isFinite(total + close)) return null
  const n = sums.findIndex((s, j) => j > 0 && s >= p * total)
  const before = sums[n]
  const next = weights[n] ?? 0
  const base = sums.at(-2)
  const lower = before / p - base
  const excluded = close <= Math.max(next, Math.min(weights[n - 1], lower))
  const extra = close > lower && close <= next
  const rank = weights.filter((v) => v >= close).length
  const ordinary = excluded ? n + Number(extra) :
    Math.max(rank, sums.findIndex((s) => s >= p * base - (1 - p) * close))
  const retained = excluded ? 0 : close
  const denominator = sums[ordinary] + retained
  // With CLOSE absent on both sides, the adjacent CDF shifts are disjoint.
  const risk = extra ? next / (before + next) *
    sums.slice(1, n + 1).reduce((a, x) => a + x / before, 0) : 0
  return { n, lower, upper: next, extra, ordinary, rank, closeProbability: retained / denominator,
    risk: excluded ? risk : null, denominator }
}

// Synthetic example only. Compare the same uniform draw before and after the edit.
export function example(mass) {
  const weights = [60, 25, 11, 3, ...Array(16).fill(1 / 16)]
  const draw = 0.61
  const state = nucleusWindow(weights, mass)
  if (!state) return null
  const bars = weights.slice(0, state.ordinary).map((w, i) => ({
    label: 'T' + (i + 1), probability: w / state.denominator,
  }))
  if (state.closeProbability) bars.splice(state.rank, 0, { label: 'CLOSE', probability: state.closeProbability })
  let cdf = 0
  const selected = bars.find((bar) => (cdf += bar.probability) > draw).label
  return { ...state, bars, selected, draw }
}
