import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'
import { decode, defaults, exportMatrix, measure } from '../src/physics.js'

const raw = readFileSync(new URL('../public/qwen4.bf16', import.meta.url))
const data = decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
const p = { ...defaults, phi: 347 }
const edit = () => exportMatrix(data, p, measure(data, p))
const command = () =>
  execFileSync(process.execPath, [fileURLToPath(new URL('edit.mjs', import.meta.url))], {
    maxBuffer: 2097152,
  })
const expected = command()
function sample(fn, warmup, n) {
  const ms = []
  for (let i = -warmup; i < n; i++) {
    const start = performance.now()
    const result = fn()
    const elapsed = performance.now() - start
    assert.ok(expected.equals(Buffer.from(result)))
    if (i >= 0) ms.push(elapsed)
  }
  return ms
}
console.log(
  JSON.stringify({
    node: process.version,
    residentMs: sample(edit, 20, 101),
    processMs: sample(command, 1, 15),
  }),
)
