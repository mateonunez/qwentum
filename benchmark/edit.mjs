import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { decode, defaults, exportMatrix, measure, sha } from '../src/physics.js'

const raw = readFileSync(new URL('../public/qwen4.bf16', import.meta.url))
if (createHash('sha256').update(raw).digest('hex') !== sha) throw Error('Unexpected raw weights')
const data = decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
const phi = Number(process.argv[2] ?? 347)
if (!Number.isInteger(phi) || phi < 0 || phi >= 360) throw Error('Invalid phase')
const p = { ...defaults, phi }
const m = measure(data, p)
if (phi === 347 && m.changed !== 4086) throw Error('Unexpected patch')
process.stdout.write(Buffer.from(exportMatrix(data, p, m)))
