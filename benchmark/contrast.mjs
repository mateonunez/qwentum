import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { decode, defaults, exportMatrix, bf16, mix, sha } from '../src/physics.js'

const raw = readFileSync(new URL('../public/qwen4.bf16', import.meta.url))
if (createHash('sha256').update(raw).digest('hex') !== sha) throw Error('Unexpected raw weights')
const data = decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
const phi = Number(process.argv[2])
if (!Number.isInteger(phi) || phi < 0 || phi >= 360) throw Error('Invalid phase')
const { a, b, theta } = defaults
const pair = [data.columns[a], data.columns[b]]
const plus = mix(...pair, theta, phi)
const minus = mix(...pair, theta, (phi + 180) % 360)
const rounded = pair.map((w, j) => w.map((v, i) => bf16(v + (plus[j][i] - minus[j][i]))))
process.stdout.write(Buffer.from(exportMatrix(data, defaults, { rounded })))
