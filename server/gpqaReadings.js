// Optional, read-only view over reviewed format failures. Never used by a release check.
import { createHash } from 'node:crypto'
import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { referenceLetter } from './gpqaChoice.js'

export function readings(source, packet, key) {
  const { rule, entries, digest } = packet
  if (rule !== 'gpqa-choice-v1' || !Array.isArray(entries) ||
      createHash('sha256').update(JSON.stringify([rule, source, entries])).digest('hex') !== digest) return
  const byIndex = new Map(entries.map(item => [item[0], item]))
  if (byIndex.size !== entries.length) return
  return (row, hash) => {
    const item = byIndex.get(row.index)
    if (!item || row.gpqaStatus !== 'invalid' || !/^[0-9a-f]{64}$/.test(hash)) return
    const [, stream, id, arm, result, choice, reviewers] = item
    if (hash !== stream || id !== row.id || arm !== row.variant ||
        !Number.isSafeInteger(reviewers) || reviewers < 1) return
    if (choice === null && result === 'unclear') return { result, reviewers }
    if (!row.naturalEnd) return
    if (choice === null && ['conflict', 'disagreement'].includes(result)) return { result, reviewers }
    const expected = referenceLetter(row, key)
    if (!expected || typeof choice !== 'string' || !/^[A-D]$/.test(choice) ||
        result !== (choice === expected ? 'correct' : 'wrong')) return
    return { result, choice, reviewers }
  }
}

export async function localReadings(root, source) {
  if (!/^[a-f0-9]{64}$/.test(source)) return
  const folder = join(root, '.bench-cache')
  const file = join(folder, 'semantic-v1', source + '.json')
  const stat = await lstat(file)
  if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077 || stat.size > 1048576) return
  const [packet, key] = await Promise.all([file, join(folder, 'unified-answers.json')]
    .map(async path => JSON.parse(await readFile(path, 'utf8'))))
  return readings(source, packet, key)
}
