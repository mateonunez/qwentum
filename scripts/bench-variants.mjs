// Lightweight read model for the Home selector, including panels completed after the library edition.
// Run `node scripts/bench-variants.mjs` to update it. Does not modify the cited catalog or the registry.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { evidence, json } from './evidence.mjs'
import { variants } from '../src/home/contracts.js'

export function indexVariants() {
  const { panels, scores } = evidence()
  const { records } = json('public/docs/catalog.json')
  const entries = {}
  for (const id of [...variants, 'H33.1']) {
    const method = records.find((r) => r.id === id && r.kind === 'method')
    if (!method) throw Error('Missing catalog method ' + id)
    const observed = {}
    for (const lane of ['short', 'long']) {
      const p = scores[id]?.[lane]
      if (!p?.digest || p.n !== panels[lane].n) continue
      const { paired, ...totals } = p
      observed[lane] = { ...totals, vsOriginal: paired.Original ?? null }
    }
    entries[id] = { title: method.title, summary: method.summary, panels: observed }
  }
  return { panels, entries }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync('src/home/variantIndex.json', JSON.stringify(indexVariants(), null, 2) + '\n')
