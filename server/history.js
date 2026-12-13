import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// Matches confirmation_followup.stamp(list[int]), including the Python separators.
export const sequenceHash = ids => createHash('sha256').update('[' + ids.join(', ') + ']').digest('hex')

// Only the Vite dashboard stores complete messages. Never read or change the runner's files.
export function localHistory(root) {
  const dir = join(root, '.bench-cache', 'response-history')
  const filename = (lane, q, sha) => join(dir, lane + '-' + q + '-' + sha + '.json')
  async function check(path) {
    const stat = await lstat(path)
    if (stat.uid !== process.getuid() || (stat.mode & 0o077) || stat.isSymbolicLink())
      throw Error('Expected private response history')
  }
  return {
    async save(frame, ids) {
      if (!frame.done || !['short', 'long'].includes(frame.lane) ||
          frame.emitted !== ids.length || !ids.length || (!frame.naturalEnd && ids.length !== frame.budget)) return
      await mkdir(dir, { recursive: true, mode: 0o700 })
      await check(dir)
      const { lane, question, arm, budget, started } = frame
      const target = filename(lane, question, sequenceHash(ids))
      const tmp = join(dir, randomUUID())
      await writeFile(tmp, JSON.stringify({ meta: [lane, arm, question, budget, started], ids }), {
        mode: 0o600, flag: 'wx',
      })
      await rename(tmp, target)
    },
    async read(url) {
      const match = /^\/history\/(short|long)\/(\d{1,4})\/([a-f0-9]{64})$/.exec(url)
      if (!match) return null
      const [, lane, q, sha] = match
      const path = filename(lane, q, sha)
      try {
        await check(dir)
        await check(path)
        const { meta, ids } = JSON.parse(await readFile(path, 'utf8'))
        if (meta[0] !== lane || meta[2] !== Number(q) || sequenceHash(ids) !== sha)
          throw Error('Mismatched response history')
        return [meta, 0, ids, true, 0]
      } catch (e) {
        if (e.code === 'ENOENT') return null
        throw e
      }
    },
  }
}
