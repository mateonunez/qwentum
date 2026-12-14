// Private input reader. Print aggregate development diagnostics only. Run from the repository root.
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { closeAudit, development } from './phaseMemory.js'
import registry from '../../benchmark/bench-registry-v1.json' with { type: 'json' }
import stop from './stop-result.json' with { type: 'json' }
import blocks from './blocks-result.json' with { type: 'json' }

function digest(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}
const file = resolve(process.argv[2] ?? '')
const archive = digest(file)
if (archive !== blocks.archive || archive !== stop.archive || stop.rows.H37 !== registry.arms.H37)
  throw Error('Unexpected development inputs')

// Only the pinned archive is supported. Both arrays have a 128-byte NPY header.
function data(name, size) {
  const b = execFileSync('unzip', ['-p', file, name + '.npy'], { maxBuffer: 64 * 1024 ** 2 })
  if (b.length !== size * 8 + 128 || b.readUInt16LE(8) !== 118) throw Error('Invalid NPY shape')
  return b.subarray(128)
}

const x = data('seq', 6 * 513)
const h = data('h', 6 * 513 * 2048)
const traces = Array.from({ length: 6 }, (_, i) => ({
  x: Array.from({ length: 512 }, (_, t) => Number(x.readBigInt64LE(8 * (513 * i + t)))),
  h: Array.from({ length: 512 }, (_, t) =>
    Array.from({ length: 64 }, (_, k) => h.readDoubleLE(8 * ((513 * i + t) * 2048 + 16 + 32 * k)))),
}))
const panels = JSON.parse(execFileSync(process.execPath, ['research/watch.mjs', '--panels'], {
  encoding: 'utf8', maxBuffer: 16 * 1024 ** 2,
}))
const report = {
  family: 'phase-memory-v1', split: 'development', archive,
  implementation: digest('research/screen/phaseMemory.js'),
  registry: digest('benchmark/bench-registry-v1.json'),
  stops: digest('research/screen/stop-result.json'),
  close: Object.fromEntries(panels.map((p) => [p.name, closeAudit(p, registry.rotation)])),
  ...development(traces, stop.perTrace.map((r) => r.steps[2])),
}
console.log(JSON.stringify(report, null, 2))
