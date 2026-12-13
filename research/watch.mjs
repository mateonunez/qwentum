// Local observer. Never invoke inference, resource probes or scheduling.
import { readFileSync } from 'node:fs'
import { signals } from './monitor.js'
import { withLong } from '../src/longExtension.js'
import { compatibleShort, combineShort, queuedShort, extendedShort } from '../src/shortExtension.js'
import { withDecoders } from '../src/h33Lane.js'
import { withFinal } from '../src/finalGpqa.js'
import { withFocus } from '../src/gpqaFocus.js'
import { temporalView } from '../src/temporalGpqa.js'
const read = (path) => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'))
const report = (name) => read('public/dimension-' + name + '.json')
function snapshot() {
  const joined = withLong(report('unified'), report('long-extension-v1'))
  if (!joined) throw Error('Long protocol mismatch')
  const [a, b] = [1, 2].map((n) => {
    const key = 'short-extension-v' + n
    const x = report(key)
    if (!compatibleShort(joined, x, read('benchmark/' + key + '.json'))) throw Error('Short protocol mismatch')
    return x
  })
  const queue = queuedShort(joined, report('short-queue'))
  if (!queue) throw Error('Queue mismatch')
  const dec = withDecoders(joined, combineShort(combineShort(a, b), queue), report('h33-v1'))
  const final = withFinal(dec, report('gpqa-final-v1'))
  if (!final) throw Error('Final panel mismatch')
  const data = withFocus(final.data, report('gpqa-focus-v1'))
  if (!data) throw Error('GPQA Focus mismatch')
  const short = extendedShort(data.panels[0], final.extra)
  const temp = temporalView(
    report('gpqa-temporal-v1'),
    data,
    short,
    false,
    report('gpqa-temporal-v2'),
    false,
    report('gpqa-temporal-v3'),
    false,
  )
  if (!temp?.batches.every(Boolean)) throw Error('Temporal panel mismatch')
  return [short, data.panels[1]].map((panel, i) => ({
    ...panel,
    arms: [...panel.arms, ...temp.batches.flatMap((b) => b.report.panels[i].arms)],
  }))
}
if (process.argv.includes('--panels') && process.argv.includes('--watch'))
  throw Error('Use --panels only for a single snapshot')
const previous = new Map()
let error = ''
function tick() {
  try {
    const panels = snapshot()
    if (process.argv.includes('--panels')) {
      console.log(JSON.stringify(panels.map(({ name, budget, ids, arms }) => ({ name, budget, ids, arms }))))
      return
    }
    const events = panels.flatMap((panel) => signals(panel))
    if (error) console.log(JSON.stringify({ at: new Date(), recovered: true }))
    error = ''
    for (const e of events) {
      const key = e.budget + '-' + e.name
      const value = JSON.stringify(e)
      if (previous.get(key) !== value) console.log(JSON.stringify({ at: new Date(), ...e }))
      previous.set(key, value)
    }
  } catch (err) {
    if (error !== err.message) console.error(JSON.stringify({ at: new Date(), error: err.message }))
    error = err.message
  }
}
tick()
if (process.argv.includes('--watch')) {
  const end = Date.now() + 48 * 3600000
  const timer = setInterval(() => (Date.now() >= end ? clearInterval(timer) : tick()), 60000)
} else if (error) process.exitCode = 1
