// Chart coordinates are derived from the replay. A null first hit means right censoring.
export function stopSegments(trace) {
  const intervals = [...trace.intervals].sort((a, b) => a.from - b.from)
  let at = 0
  const bands = []
  for (const x of intervals) {
    if (x.from > at) bands.push({ from: at, to: x.from, step: null })
    bands.push(x)
    at = x.to
  }
  if (at < 1) bands.push({ from: at, to: 1, step: null })
  return bands
}

export function savings(policy, price, tokens) {
  const { accepted, attempts } = policy.total
  return (100 * (accepted - price * attempts)) / tokens
}

export function changes(target, observed) {
  if (!Array.isArray(observed) || target.length !== observed.length || observed.includes(undefined)) return null
  return observed.filter((v, i) => v === target[i]).length
}
