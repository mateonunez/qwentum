// Append research-only records from stdin. Never accept a command, model or job.
import { fileURLToPath } from 'node:url'
import { appendNote, researchInbox } from '../server/researchInbox.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const mode = process.argv[2]
try {
  if (mode === 'list') {
    const { items, invalid, assessments = [] } = await researchInbox(root)
    console.log(
      JSON.stringify(
        {
          invalid,
          assessments: assessments.map(({ id, sourceDigest, digest, decision }) => ({
            id, sourceDigest, digest, decision,
          })),
          items: items.map(({ id, digest, title, review }) => ({
            id,
            digest,
            title,
            decision: review?.decision ?? null,
          })),
        },
        null,
        2,
      ),
    )
  } else if (['submit', 'review', 'assess'].includes(mode)) {
    let raw = ''
    for await (const chunk of process.stdin.setEncoding('utf8')) {
      raw += chunk
      if (Buffer.byteLength(raw) > 16384) throw Error('Invalid size')
    }
    console.log(JSON.stringify(await appendNote(root, mode, JSON.parse(raw))))
  } else throw Error('Usage: node scripts/scout.mjs list | submit | review | assess')
} catch (error) {
  console.error(
    error.code === 'EEXIST'
      ? 'Revision already recorded'
      : error.message.startsWith('Invalid ') && !(error instanceof SyntaxError)
        ? error.message
        : mode
          ? 'Cannot process the research note'
          : error.message,
  )
  process.exitCode = 1
}
