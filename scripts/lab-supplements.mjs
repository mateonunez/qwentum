import { evidence, json } from './evidence.mjs'
import { pathToFileURL } from 'node:url'

// Only index complete, previously unpublished panels. Never replace a catalog receipt.
export function supplements() {
  const { scores } = evidence()
  const extra = {}
  for (const record of json('public/docs/catalog.json').records) {
    for (const [lane, { source, digest, n, series }] of Object.entries(scores[record.id] ?? {})) {
      if (!digest || record.panels?.[lane]?.digest) continue
      ;(extra[record.id] ??= {})[lane] = { source, digest, n, series }
    }
  }
  return extra
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(supplements(), null, 2))
