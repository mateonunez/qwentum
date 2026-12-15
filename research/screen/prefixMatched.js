// prefix-matched-routing.v1. Offline negative control, never a choice in the live decoder.
import { readDivergence } from './firstDivergence.js'

const close = 248069
const eos = new Set([248044, 248046])

// Input is the native filtered order at a shared prefix, before either draw.
// Do not sort again. The two distributions may give different ranks to the same token.
function intervals(row) {
  if (!Array.isArray(row) || !row.length || row.length > 20) return null
  let sum = 0
  const seen = new Set()
  const output = []
  for (const token of row) {
    if (!Number.isSafeInteger(token?.id) || token.id < 0 || token.id >= 248320 ||
        seen.has(token.id) || !Number.isFinite(token.mass) || token.mass <= 0) return null
    seen.add(token.id)
    sum += token.mass
    output.push({ id:token.id, end:sum })
  }
  if (!Number.isFinite(sum)) return null
  for (const item of output) item.end /= sum
  return output
}

// Sweep one common uniform in O(k). r controls the edit rate conditional on an ordinary split.
// Missing distributions and a zero-mass conditioning event do not identify r.
export function splitMass(original, edited) {
  const a = intervals(original), b = intervals(edited)
  if (!a || !b) return null
  let left = 0, right = 0, start = 0, take = 0, keep = 0
  while (left < a.length && right < b.length) {
    const x = a[left], y = b[right]
    const end = Math.min(x.end, y.end)
    if (x.id !== close && !eos.has(x.id) && x.id !== y.id && !eos.has(y.id)) {
      if (y.id === close) take += end - start
      else keep += end - start
    }
    start = end
    if (x.end === end) left++
    if (y.end === end) right++
  }
  const total = take + keep
  return { total, take, r:total > 0 ? take / total : null }
}

// Aggregate bounds only. The replay has grade transitions, not the ordered distributions.
// A tied binary grade cannot discriminate the two rules on strict accuracy, whatever r is.
export function informativeCeiling(replay, suite) {
  const groups = readDivergence(replay)?.panels?.[suite]?.['H16.3']
  if (!groups) return null
  let possible = 0
  for (const bin of [groups.close, groups.continue]) {
    bin.transitions.forEach((count, i) => {
      if ((Math.floor(i / 4) === 0) !== (i % 4 === 0)) possible += count
    })
  }
  return possible
}
