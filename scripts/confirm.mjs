// Model-free review. Read private local JSON files, write only the digest
// or aggregate report to stdout. Keep the seal and audit artifacts private.
// node scripts/confirm.mjs freeze plan.json
// node scripts/confirm.mjs score plan.json trials.json
import { readFileSync, statSync } from 'node:fs'
import { confirmFamily, freezeConfirmation } from '../research/screen/confirmation.js'

function read(path) {
  try {
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || !statSync(path).isFile()) throw Error()
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw Error('Expected a local JSON file')
  }
}

if (import.meta.main) {
  try {
    const [mode, ...files] = process.argv.slice(2)
    if (mode === 'freeze' && files.length === 1) console.log(await freezeConfirmation(read(files[0])))
    else if (mode === 'score' && files.length === 2)
      console.log(JSON.stringify(await confirmFamily(read(files[0]), read(files[1])), null, 2))
    else throw Error('Usage: node scripts/confirm.mjs freeze plan.json | score plan.json trials.json')
  } catch (error) {
    console.error(error instanceof TypeError ? 'Malformed confirmation packet' : error.message)
    process.exitCode = 1
  }
}
