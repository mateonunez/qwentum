import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { makeDecoder } from './reasoning.js'
import manifest from '../benchmark/unified-plan.json' with { type: 'json' }
import profile from '../benchmark/bench-ud-v1.json' with { type: 'json' }

// The grade is authoritative. Never search the reasoning for a likely answer.
export function finalLetter(row, ids, decode) {
  if (!row.naturalEnd || row.end !== 'submitted' || !['correct', 'wrong'].includes(row.gpqaStatus) ||
      ids.length !== row.generated || ![248044, 248046].includes(ids.at(-1)) ||
      ids.indexOf(248069) !== row.reasoning || ids.lastIndexOf(248069) !== row.reasoning) return
  const answer = decode(ids.slice(row.reasoning + 1, -1), true).trim()
  return /^[\s*($\\\[\]{}]*(?:boxed\{)?([A-D])[\s*.$)\]{}!]*$/.exec(answer)?.[1]
}

let decoder
async function loadDecoder() {
  const data = await readFile(join(homedir(), '.local/share/qwentum/ud-iq3-xxs-v1/tokenizer.json'))
  if (createHash('sha256').update(data).digest('hex') !== profile.tokenizer) return null
  return makeDecoder(JSON.parse(data))
}

export async function localChoice(row, ids) {
  if (row.end !== 'submitted') return
  decoder ??= loadDecoder().catch(() => null)
  const decode = await decoder
  if (decode) return finalLetter(row, ids, decode)
}

// Only one already graded trace receives a reference. Verify the entire option order first.
export function referenceLetter(row, key, lanes = manifest.lanes) {
  const lane = lanes.find(l => row.suite === 'gpqa-' + l.name)
  const panel = key?.lanes?.[lane?.name]
  if (!row.gpqaStatus || !lane || !panel || panel.budget !== row.cap || lane.budget !== row.cap) return
  const letters = lane.ids.map(id => panel.choices?.[id])
  if (!letters.every(x => typeof x === 'string' && /^[A-D]$/.test(x))) return
  const hash = createHash('sha256').update(Buffer.from(letters.map(x => 'ABCD'.indexOf(x)))).digest('hex')
  if (hash === lane.targets) return letters[lane.ids.findIndex(id => row.id === 'E' + id)]
}
