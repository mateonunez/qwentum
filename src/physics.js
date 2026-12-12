export const source =
  'https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/model-00032-of-00033.safetensors'
export const tensor = 'model.language_model.layers.39.mlp.shared_expert.down_proj.weight'
export const sha = 'b97910d059fa5add35088715cc5f2822818f2dba70a1c1ef3c8b77033f34d93e'
export const defaults = { mode: 'waves', a: 233, b: 466, pair: 4, theta: 45, phi: 90, k: 10, threshold: 0.1 }
export const names = {
  waves: 'Interferenza dei pesi',
  mirror: 'Riflessione di Householder',
  grover: 'Amplificazione di Grover',
  test: 'Test di Hadamard',
}
export const rad = Math.PI / 180
const buffer = new DataView(new ArrayBuffer(4))

// BF16 stores the upper half of a float32 word. Round to nearest, ties to even.
export function bf16(x) {
  buffer.setFloat32(0, x)
  const bits = buffer.getUint32(0)
  buffer.setUint32(0, (bits + 0x7fff + ((bits >>> 16) & 1)) & 0xffff0000)
  return buffer.getFloat32(0)
}

export function decode(bytes) {
  const size = 2048 * 512
  const data = new DataView(bytes)
  if (data.byteLength !== 2 * (size + 13 * 2048)) throw Error('Dati BF16 incompleti')
  function read(i) {
    buffer.setUint32(0, data.getUint16(i * 2, true) << 16)
    return buffer.getFloat32(0)
  }
  const columns = Array.from({ length: 512 }, (_, j) =>
    Float64Array.from({ length: 2048 }, (_, i) => read(i * 512 + j)),
  )
  const u = new Float64Array(2048)
  for (let t = 0; t < 13; t++) {
    for (let i = 0; i < 2048; i++) u[i] += read(size + t * 2048 + i) * (t < 5 ? 1 / 5 : -1 / 8)
  }
  const norm = Math.hypot(...u)
  for (let i = 0; i < 2048; i++) u[i] /= norm
  const scores = columns.map((w) => w.reduce((sum, v, i) => sum + v * u[i], 0))
  return { columns, u, scores, matrix: bytes.slice(0, 2 * size) }
}

export function exportMatrix(data, p, m) {
  const copy = data.matrix.slice(0)
  const view = new DataView(copy)
  m.rounded.forEach((column, j) => {
    column.forEach((value, i) => {
      buffer.setFloat32(0, value)
      view.setUint16(2 * (i * 512 + (j ? p.b : p.a)), buffer.getUint16(0), true)
    })
  })
  return copy
}

export async function loadWeights() {
  const response = await fetch('/qwen4.bf16')
  if (!response.ok) throw Error('Pesi non disponibili')
  const bytes = await response.arrayBuffer()
  if (crypto.subtle) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    if (Array.from(hash, (v) => v.toString(16).padStart(2, '0')).join('') !== sha)
      throw Error('Checksum BF16 errato')
  }
  return decode(bytes)
}

// Adjacent real rows are the two quadratures. Both output ports are retained.
export function mix(a, b, theta, phi) {
  const c = Math.cos(theta * rad)
  const s = Math.sin(theta * rad)
  const x = s * Math.cos(phi * rad)
  const y = s * Math.sin(phi * rad)
  const A = new Float64Array(a.length)
  const B = new Float64Array(b.length)
  for (let i = 0; i < a.length; i += 2) {
    A[i] = c * a[i] + x * b[i] - y * b[i + 1]
    A[i + 1] = c * a[i + 1] + x * b[i + 1] + y * b[i]
    B[i] = c * b[i] - x * a[i] - y * a[i + 1]
    B[i + 1] = c * b[i + 1] - x * a[i + 1] + y * a[i]
  }
  return [A, B]
}
export function measure(data, p) {
  const { columns, u, scores } = data
  const { mode, theta, phi, k, threshold } = p
  const a = columns[p.a],
    b = columns[p.b]
  if (mode === 'grover') {
    const hits = scores.flatMap((v, i) => (Math.abs(v) >= threshold ? [i] : []))
    const angle = Math.asin(Math.sqrt(hits.length / 512))
    const path = Array.from({ length: 21 }, (_, j) => [(2 * j + 1) * angle, j])
    return { hits, path, probability: Math.sin(path[k][0]) ** 2 }
  }
  if (mode === 'test') {
    const overlap = a.reduce((sum, v, i) => sum + v * b[i], 0) / (Math.hypot(...a) * Math.hypot(...b))
    return { overlap, probability: (1 + Math.cos(phi * rad) * overlap) / 2 }
  }
  const dot = scores[p.a]
  const project = (w) => w.reduce((sum, x, i) => sum + x * u[i], 0)
  const reflect = (w) => {
    const proj = project(w)
    return w.map((x, i) => x - 2 * proj * u[i])
  }
  const before = mode === 'waves' ? [a, b] : [a]
  const after = mode === 'waves' ? mix(a, b, theta, phi) : [reflect(a)]
  const rounded = after.map((w) => w.map(bf16))
  const inverse = mode === 'waves' ? mix(...rounded, -theta, phi) : [reflect(rounded[0])]
  let original = 0,
    total = 0,
    reversedError = 0,
    changed = 0
  for (const [j, w] of before.entries()) {
    for (let i = 0; i < w.length; i++) {
      original += w[i] ** 2
      total += after[j][i] ** 2
      reversedError += (inverse[j][i] - w[i]) ** 2
      if (rounded[j][i] !== w[i]) changed++
    }
  }
  const projected = project(rounded[0])
  const deltaU = rounded.map((w, j) => project(w) - scores[j ? p.b : p.a])
  return {
    before,
    after,
    rounded,
    original,
    total,
    changed,
    dot,
    projected,
    deltaU,
    relativeError: Math.sqrt(reversedError / original),
  }
}
