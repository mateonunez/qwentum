// One private, session-scoped launchd job per approved schedule. No repeating timer.
import { execFile } from 'node:child_process'
import { lstat, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'

const launchctl = promisify(execFile)
const validId = id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)

async function job(root, id) {
  if (!validId(id)) throw Error('Invalid schedule ID')
  const dir = join(root, '.bench-cache', 'ud-study-v1', 'schedules-v1', id)
  const info = await lstat(dir)
  if (!info.isDirectory() || info.uid !== process.getuid() || (info.mode & 0o077) || await realpath(dir) !== dir)
    throw Error('Unsafe schedule directory')
  return { file: join(dir, 'once.plist'), label: 'local.qwentum.schedule.' + id, domain: 'gui/' + info.uid }
}

function string(value) {
  if (/[\x00-\x1f]/.test(value)) throw Error('Invalid path')
  return '<string>' + value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;') + '</string>'
}

export async function armSchedule(root, id, { run = launchctl, platform = process.platform, wait = sleep } = {}) {
  if (platform !== 'darwin') throw Error('Scheduling requires macOS')
  const { file, label, domain } = await job(root, id)
  const args = ['/usr/bin/caffeinate', '-s', process.execPath, join(root, 'server', 'scheduleWorker.mjs'), id]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>Label</key>${string(label)}
  <key>WorkingDirectory</key>${string(root)}
  <key>ProgramArguments</key><array>${args.map(string).join('')}</array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><false/>
  <key>Umask</key><integer>63</integer>
</dict></plist>
`
  await writeFile(file, xml, { flag: 'wx', mode: 0o600 })
  await run('/bin/launchctl', ['bootstrap', domain, file], { timeout: 10000 })
  // bootstrap can return while the process is still being spawned. Only poll
  // status, never submit a second job.
  const until = Date.now() + 2000
  for (let poll = 0; poll <= 20; poll++) {
    if (await schedulerAlive(root, id, { run, platform })) return
    if (Date.now() >= until || poll === 20) break
    await wait(100)
  }
  throw Error('Schedule worker did not start')
}

export async function schedulerAlive(root, id, { run = launchctl, platform = process.platform } = {}) {
  if (platform !== 'darwin') return false
  try {
    const { file, label, domain } = await job(root, id)
    const { stdout } = await run('/bin/launchctl', ['print', domain + '/' + label], { timeout: 3000 })
    const lines = stdout.split('\n').map(line => line.trim())
    return lines.includes('path = ' + file) && lines.includes('state = running') &&
      lines.some(line => /^pid = [1-9]\d*$/.test(line))
  } catch {
    return false
  }
}

// Cancellation and replacement retire an ID. The store arbitrates any race at
// the boundary by atomically claiming the still-armed ID inside dispatch.
export async function waitForSchedule(root, id, { readSchedule, dispatch, failSchedule }, { now = Date.now, wait = sleep } = {}) {
  if (!validId(id)) throw Error('Invalid schedule ID')
  const activationLimit = now() + 20000
  let polls = 0
  let first
  try {
    for (;;) {
      const record = await readSchedule(root, id)
      if (!record || record.id !== id || !['arming', 'scheduled'].includes(record.state)) return
      const { start, deadline, digest } = record
      first ??= { start, deadline, digest }
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(deadline) || deadline <= start ||
          start !== first.start || deadline !== first.deadline || digest !== first.digest)
        throw Error('Invalid schedule')
      const time = now()
      if (time >= Math.min(deadline, start + 60) * 1000) return failSchedule(root, id, 'missed')
      if (record.state === 'arming') {
        if (time >= activationLimit || polls++ >= 80) throw Error('Schedule activation timed out')
        await wait(Math.min(250, activationLimit - time))
        continue
      }
      if (time >= start * 1000) return await dispatch(root, id)
      await wait(Math.min(15000, start * 1000 - time))
    }
  } catch {
    await failSchedule(root, id, 'failed')
  }
}

if (import.meta.main) {
  process.umask(0o077)
  if (process.platform !== 'darwin' || process.argv.length !== 3) throw Error('Invalid schedule invocation')
  // The store imports this adapter. Finish evaluating it before loading the store.
  import('./runSchedules.js')
    .then(store => waitForSchedule(process.cwd(), process.argv[2], store))
    .catch(() => { process.exitCode = 1 })
}
