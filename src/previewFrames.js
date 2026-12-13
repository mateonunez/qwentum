// Look for a periodic suffix in the displayed text, independently of tokenizer boundaries.
// The prefix function on the reversed string gives the shortest period at each length.
export function repeatedTail(text) {
  if (!text || text.length < 128) return null
  const chars = Array.from(text).reverse()
  const borders = new Uint32Array(chars.length)
  let best = null
  for (let i = 1; i < chars.length; i++) {
    let k = borders[i - 1]
    while (k && chars[i] !== chars[k]) k = borders[k - 1]
    if (chars[i] === chars[k]) k++
    borders[i] = k
    const period = i + 1 - k
    if (i >= 127 && i + 1 >= 3 * period) best = { period, length: i + 1 }
  }
  if (!best || !chars.slice(0, best.period).some((c) => /[\p{L}\p{N}]/u.test(c))) return null
  return { ...best, copies: Math.floor(best.length / best.period) }
}

// A network chunk can end in the middle of a multi-byte character or a JSON line.
export async function consumePreview(stream, accept) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return
      const lines = (pending + value).split('\n')
      pending = lines.pop()
      for (const line of lines) if (line) accept(JSON.parse(line))
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

// The key comes from the local dashboard only. A preview is never a graded row.
export function previewChoices(frame, key, plan) {
  const panel = key?.plan === plan ? key?.lanes?.[frame?.lane] : null
  const expected = panel && panel.budget === frame.budget ? panel.choices?.[frame.question] : null
  const correct = /^[A-D]$/.test(expected) ? expected : null
  const model =
    frame?.closes === 1
      ? (frame.answer?.trim().match(/^[\s*($\[\]{}]*(?:boxed\{)?([A-D])[\s*.$)\]{}!]*$/)?.[1] ?? null)
      : null
  const graded = !!(correct && model && frame.done && frame.naturalEnd)
  return { model, correct, matches: graded ? correct === model : null }
}
