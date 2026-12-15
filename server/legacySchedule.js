// Compatibility with the one-shot GPQA Long operator window. Never execute, source
// or modify a launch script. Only its explicit, pre-dispatch cancellation marker is writable.
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'

const checksum = data => createHash('sha256').update(data).digest('hex')
const launchctl = promisify(execFile)

async function registered(label, dir) {
  try {
    const { stdout } = await launchctl('/bin/launchctl', ['print', 'gui/' + process.getuid() + '/' + label], { timeout: 2500 })
    const lines = stdout.split('\n').map(l => l.trim())
    return lines.includes('path = ' + join(dir,'once.plist')) && lines.includes('state = running') &&
      lines.includes(join(dir,'window.sh')) && lines.some(line => /^pid = [1-9]\d*$/.test(line))
  } catch { return false }
}

function privatePath(path, folder = false) {
  const stat = lstatSync(path)
  if (realpathSync(path) !== path || stat.uid !== process.getuid() || (stat.mode & 0o077) ||
      !(folder ? stat.isDirectory() : stat.isFile() && stat.size <= 16384)) throw Error('Unsafe operator window')
  return path
}

export async function legacyWindows(root, board, now, alive = registered) {
  const plan = board.frozen ?? board.readyLong
  const base = join(root,'.bench-cache','ud-study-v1')
  if (!plan || board.long && !['running','preparing','checking','power'].includes(board.long.state) || !existsSync(base)) return []
  const found = []
  for (const label of readdirSync(base).filter(s => /^local\.qwentum\.gpqa-long-\d{8}-\d{4}$/.test(s))) {
    const dir = privatePath(join(base,label),true)
    const file = join(dir,'preflight.json')
    const cancel = join(dir,'cancel')
    const dispatched = join(dir,'dispatched')
    if (!existsSync(file) || existsSync(cancel)) continue
    const receipt = readFileSync(privatePath(file),'utf8')
    const {plan:digest, start, cutoff:deadline, jobs, launched, entry, approval} = JSON.parse(receipt)
    if (digest !== plan.digest || deadline <= now) continue
    const script = readFileSync(privatePath(join(dir,'window.sh')),'utf8')
    if (launched !== false || jobs !== plan.variants.length * plan.lanes[0].ids.length ||
        !Number.isSafeInteger(start) || !Number.isSafeInteger(deadline) || deadline <= start ||
        ![entry,approval].every(s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)) ||
        !script.includes('\nstart=' + start + '\n') || !script.includes('[ -e ' + cancel + ' ]') ||
        !script.includes('--panel long --revision 1 --approve ' + approval + ' --deadline ' + deadline + '\n') ||
        !script.includes(entry) || !script.includes(digest)) throw Error('Unrecognized operator window')
    const active = await alive(label,dir)
    const started = existsSync(dispatched)
    if (board.long && !(active && started)) continue
    const state = started ? active ? 'starting' : 'failed' : now >= start + 60 ? 'missed' : active ? 'scheduled' : 'inactive'
    found.push({
      legacy:true, id:checksum(label + receipt + script).slice(0,32), digest, start, deadline, jobs,
      stage:'long', revision:1, zone:'Europe/Rome', state, variants:plan.variants,
      cancelLegacy() {
        privatePath(dir,true)
        if (existsSync(dispatched) || readFileSync(privatePath(file),'utf8') !== receipt ||
            readFileSync(privatePath(join(dir,'window.sh')),'utf8') !== script) throw Error('Window changed')
        writeFileSync(cancel,'Cancelled by operator\n',{flag:'wx',mode:0o600})
      },
    })
  }
  return found
}
