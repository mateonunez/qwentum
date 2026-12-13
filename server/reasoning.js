import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, unlink } from 'node:fs/promises'
import { createConnection, createServer } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { localHistory } from './history.js'

const close = 248069
const eos = [248046, 248044]
const path =
  '.local/share/strata/Strata-data/models/qwen4-35b-a3b/metal/compact/hf/tokenizer-compat/tokenizer.json'

// ByteLevel BPE represents raw bytes as printable Unicode. Reassemble bytes before decoding UTF-8.
export function makeDecoder({ model, decoder, added_tokens }) {
  if (model.type !== 'BPE' || decoder.type !== 'ByteLevel') throw Error('Unsupported tokenizer')
  const bytes = new Map()
  let mapped = 256
  for (let b = 0; b < 256; b++) {
    const visible = (b >= 33 && b <= 126) || (b >= 161 && b <= 172) || b >= 174
    bytes.set(String.fromCodePoint(visible ? b : mapped++), b)
  }
  const pieces = []
  for (const piece in model.vocab) {
    const id = model.vocab[piece]
    let raw = ''
    for (const c of piece) raw += String.fromCharCode(bytes.get(c))
    pieces[id] = raw
  }
  for (const { id, content } of added_tokens) pieces[id] = Buffer.from(content).toString('latin1')
  return (ids, final, stream = new TextDecoder()) => {
    let raw = ''
    for (const id of ids) {
      if (pieces[id] === undefined) throw Error('Unknown token')
      raw += pieces[id]
    }
    return stream.decode(Buffer.from(raw, 'latin1'), { stream: !final })
  }
}

async function localDecoder(root) {
  const sha = JSON.parse(await readFile(join(root, 'public/benchmark-en.json'), 'utf8')).tokenizerSha256
  const buffer = await readFile(join(homedir(), path))
  if (createHash('sha256').update(buffer).digest('hex') !== sha) throw Error('Tokenizer mismatch')
  return makeDecoder(JSON.parse(buffer))
}

// Each socket carries one generation. An incomplete frame is discarded on disconnect.
export function session(decode) {
  const stream = new TextDecoder()
  let emitted = 0,
    count = 0,
    closes = 0,
    text = '',
    answer = ''
  let identity,
    finished = false
  return (packet) => {
    const [meta, offset, delta, done, nanos] = packet
    const [lane, arm, question, budget, started] = meta
    const key = JSON.stringify(meta)
    if (
      finished ||
      (identity && identity !== key) ||
      offset !== emitted ||
      !['short', 'short-queue', 'long', 'math', 'python'].includes(lane) ||
      typeof arm !== 'string' ||
      arm.length > 32 ||
      !Number.isInteger(question) ||
      ![1024, 4096].includes(budget) ||
      !Number.isSafeInteger(started) ||
      !Array.isArray(delta) ||
      offset + delta.length > budget ||
      delta.some((id) => !Number.isInteger(id) || id < 0 || id >= 248320) ||
      typeof done !== 'boolean' ||
      !Number.isSafeInteger(nanos) ||
      nanos < 0
    )
      throw Error('Unexpected preview frame')
    identity = key
    finished = done
    emitted += delta.length
    const naturalEnd = eos.includes(delta.at(-1))
    const tokens = naturalEnd ? delta.slice(0, -1) : delta
    const stop = closes ? 0 : tokens.indexOf(close)
    if (!closes) {
      const prefix = stop < 0 ? tokens : tokens.slice(0, stop)
      count += prefix.length
      text += decode(prefix, done || stop >= 0, stream)
    }
    if (stop >= 0) answer += decode(tokens.slice(closes ? 0 : stop + 1), done, stream)
    closes += tokens.filter((id) => id === close).length
    return {
      lane: lane === 'short-queue' ? 'short' : lane,
      arm,
      question,
      budget,
      started,
      done,
      text,
      count,
      emitted,
      naturalEnd,
      closes,
      closed: closes > 0,
      answer: answer.trim(),
      sendMs: nanos / 1e6,
    }
  }
}

// A crashed dev server can leave an orphaned socket. Never replace a live listener.
async function listen(server, path) {
  const bind = () =>
    new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(path, () => {
        server.off('error', reject)
        resolve()
      })
    })
  try {
    await bind()
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error
    const before = await lstat(path)
    if (!before.isSocket() || before.uid !== process.getuid()) throw error
    const refused = await new Promise((resolve) => {
      const probe = createConnection(path, () => {
        probe.destroy()
        resolve(false)
      })
      probe.once('error', (err) => resolve(err.code === 'ECONNREFUSED'))
    })
    if (!refused || before.ino !== (await lstat(path)).ino) throw error
    await unlink(path)
    await bind()
  }
}

export function previewServer(root, http) {
  const history = localHistory(root)
  const dir = join(root, '.bench-cache/stream')
  const clients = new Set()
  const sources = new Set()
  let last,
    opening,
    decoder,
    expiry,
    listener,
    closed = false,
    recording = false
  const clear = () => {
    clearTimeout(expiry)
    last = null
  }
  const release = () => {
    clear()
    for (const source of sources) source.destroy()
    if (listener?.listening) listener.close()
    opening = undefined
  }
  // Two rapid config reloads can close the HTTP server while the tokenizer is
  // loading. A retired receiver must never claim the socket of its successor.
  http?.once('close', () => {
    closed = true
    release()
  })
  async function start() {
    await mkdir(dir, { recursive: true, mode: 0o700 })
    const info = await lstat(dir)
    if (!info.isDirectory() || info.mode & 0o077 || info.uid !== process.getuid())
      throw Error('Preview folder must be private')
    decoder ??= await localDecoder(root)
    if (closed) throw Error('Preview closed')
    listener = createServer((socket) => {
      const receive = session(decoder)
      const ids = []
      let pending = ''
      sources.add(socket)
      socket.on('close', () => sources.delete(socket))
      socket.on('error', () => socket.destroy())
      socket.setTimeout(30000, () => socket.destroy())
      socket.setEncoding('utf8')
      socket.on('data', (chunk) => {
        pending += chunk
        try {
          const lines = pending.split('\n')
          pending = lines.pop()
          if (pending.length > 65536) return socket.destroy()
          for (const line of lines) {
            const packet = JSON.parse(line)
            const frame = receive(packet)
            ids.push(...packet[2])
            if (frame.done) history.save(frame, ids).catch(() => console.warn('Local response was not saved'))
            if (last && last.started > frame.started) continue
            last = frame
            clearTimeout(expiry)
            expiry = setTimeout(clear, 30000)
            if (!clients.size) continue
            const message = JSON.stringify(frame) + '\n'
            for (const client of clients) {
              if (client.writableNeedDrain) client.destroy()
              else client.write(message)
            }
          }
        } catch {
          socket.destroy()
        }
      })
    })
    await listen(listener, join(dir, 'out'))
    if (closed) {
      release()
      throw Error('Preview closed')
    }
    listener.on('error', () => {
      for (const client of clients) client.destroy()
      release()
    })
  }
  // Keep the private receiver alive across tabs, even when the browser is closed.
  http?.once('listening', () => {
    if (closed || http.address()?.port !== 5173) return
    recording = true
    opening ??= start()
    opening.catch(() => { opening = undefined })
  })
  return async (req, res) => {
    if (closed) return res.writeHead(503).end()
    if (req.url.startsWith('/history/')) {
      const index = /^\/history\/(short|long)$/.exec(req.url)
      if (index) return res.end(JSON.stringify(await history.index(index[1])))
      const packet = await history.read(req.url)
      if (!packet) return res.end('null')
      decoder ??= await localDecoder(root)
      return res.end(JSON.stringify(session(decoder)(packet)))
    }
    try {
      opening ??= start()
      await opening
    } catch {
      opening = undefined
      return res.writeHead(503).end()
    }
    if (res.destroyed) {
      if (!clients.size && !recording) release()
      return
    }
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.write(JSON.stringify(last ?? { waiting: true }) + '\n')
    clients.add(res)
    const beat = setInterval(() => res.write('\n'), 10000)
    res.on('close', () => {
      clearInterval(beat)
      clients.delete(res)
      if (!clients.size && !recording) release()
    })
  }
}
