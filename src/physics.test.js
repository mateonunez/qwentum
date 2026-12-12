import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { decode, defaults, exportMatrix, measure, mix, sha } from './physics.js'

const raw = readFileSync(new URL('../public/qwen4.bf16', import.meta.url))
const data = decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-12, `${x} != ${y}`)

test('verified BF16 slice and the two quadratures of both ports', () => {
  assert.equal(createHash('sha256').update(raw).digest('hex'), sha)
  assert.throws(() => decode(new ArrayBuffer(16)))
  const m = measure(data, defaults)
  assert.deepEqual(
    m.before.map((w) => [w[8], w[9]]),
    [
      [0.059814453125, 0.09033203125],
      [0.038330078125, 0.09326171875],
    ],
  )
  assert.deepEqual(
    m.rounded.map((w) => [w[8], w[9]]),
    [
      [-0.023681640625, 0.0908203125],
      [-0.036865234375, 0.1083984375],
    ],
  )
  assert.equal(m.changed, 4086)
  near(m.relativeError, 0.0016303048978566063)
  near(m.projected, -0.10611974463395304)
  near(measure(data, { ...defaults, phi: 347 }).projected, -0.012737450235712888)
})

test('projected change matches a full down projection on a fixed synthetic input', () => {
  const m = measure(data, defaults)
  const h = data.columns.map((_, j) => Math.sin(j))
  const output = (columns) =>
    data.u.reduce((sum, u, i) => sum + u * columns.reduce((v, w, j) => v + h[j] * w[i], 0), 0)
  const updated = data.columns.slice()
  updated[defaults.a] = m.rounded[0]
  updated[defaults.b] = m.rounded[1]
  near(output(updated) - output(data.columns), m.deltaU[0] * h[defaults.a] + m.deltaU[1] * h[defaults.b])
})

test('inverse and energy before rounding, identity at zero', () => {
  for (const [theta, phi] of [
    [0, 12],
    [23, 79],
    [45, 90],
    [90, 360],
  ]) {
    const m = measure(data, { ...defaults, theta, phi })
    if (!theta) assert.equal(m.changed, 0)
    near(m.original, m.total)
    const recovered = mix(...m.after, -theta, phi)
    m.before.forEach((v, j) => v.forEach((x, i) => near(x, recovered[j][i])))
  }
})

test('BF16 download is a copy with exactly two updated columns', () => {
  const m = measure(data, defaults)
  const copy = Buffer.from(exportMatrix(data, defaults, m))
  assert.equal(copy.length, 2097152)
  assert.ok(raw.subarray(0, copy.length).equals(Buffer.from(data.matrix)))
  let changed = 0
  for (let i = 0; i < copy.length; i += 2) {
    if (copy.readUInt16LE(i) === raw.readUInt16LE(i)) continue
    changed++
    const col = (i / 2) % 512
    assert.ok(col === 233 || col === 466)
  }
  assert.equal(changed, 4086)
  assert.equal(copy.readUInt16LE((512 * 8 + 233) * 2), 0xbcc2)
})

test('reflection, Grover mask and Hadamard quadrature', () => {
  const w = measure(data, { ...defaults, mode: 'mirror' })
  near(w.original, w.total)
  near(
    w.after[0].reduce((s, x, i) => s + x * data.u[i], 0),
    -w.dot,
  )
  const g = measure(data, { ...defaults, mode: 'grover' })
  assert.deepEqual(g.hits, [228, 233, 466])
  assert.equal(g.probability.toFixed(5), '0.99854')
  near(measure(data, { ...defaults, mode: 'test' }).probability, 0.5)
})
