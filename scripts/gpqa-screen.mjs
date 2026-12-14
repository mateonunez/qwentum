// Rebuild the public screening projection without changing a published report.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { evidence, hash, json } from './evidence.mjs'

const file = 'src/home/gpqaIndex.json'
export function screeningIndex() {
  const { panels, scores } = evidence()
  const records = {}
  const cache = new Map()
  for (const [id, lanes] of Object.entries(scores)) {
    for (const [lane, score] of Object.entries(lanes)) {
      if (!score.digest) continue
      if (!cache.has(score.source)) cache.set(score.source, json(score.source))
      const panel = cache
        .get(score.source)
        .panels.find(
          (p) => p.budget === panels[lane].budget && hash(JSON.stringify(p.ids)) === panels[lane].order,
        )
      assert(panel && hash(JSON.stringify(panel.ids)) === panels[lane].order)
      const rows = panel.arms.find((a) => a.name === id).rows
      assert.equal(hash(JSON.stringify(rows)), score.digest)
      panels[lane].ids ??= panel.ids.map((n) => 'E' + n)
      const version = score.source.match(/temporal-(v\d+)\.json$/)?.[1]
      // Only status by position and cost totals. No answers, text, tokens or keys.
      const { digest, emitted, activeMs, reasoning } = score
      ;(records[id] ??= {})[lane] = {
        board: version ? version + '-' + lane : lane,
        digest,
        emitted,
        activeMs,
        reasoning,
        outcomes: rows
          .map((r) => ({ correct: 'C', wrong: 'W', unfinished: 'U', invalid: 'I' })[r.status])
          .join(''),
      }
    }
  }
  return { panels, records }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync(file, JSON.stringify(screeningIndex(), null, 2) + '\n')
