// The dashboard and the one-shot dispatcher run in different processes. Hold a
// SQLite write transaction only while comparing and replacing local state. No
// preflight, timer, launchctl call or inference runs under that transaction.
import { closeSync, lstatSync, mkdirSync, openSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const scheduleRoot = root => join(root, '.bench-cache','ud-study-v1','schedules-v1')

function safe(path, folder) {
  const stat = lstatSync(path)
  if (realpathSync(path) !== path || stat.uid !== process.getuid() || (stat.mode & 0o077) ||
      (folder ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1))
    throw Error('Unsafe schedule storage')
}

// An absent registry is normal on a fresh checkout. GET must never create one.
function access(root, write, fn) {
  const dir = scheduleRoot(root)
  const file = join(dir,'windows.sqlite')
  if (!write && !lstatSync(file,{throwIfNoEntry:false})) return fn([])
  if (write) {
    const parent = join(root,'.bench-cache','ud-study-v1')
    if (realpathSync(parent) !== parent) throw Error('Unsafe cache')
    mkdirSync(dir,{recursive:true, mode:0o700})
  }
  safe(dir,true)
  if (write && !lstatSync(file,{throwIfNoEntry:false})) {
    try { closeSync(openSync(file,'wx',0o600)) }
    catch (error) { if (error.code !== 'EEXIST') throw error }
  }
  safe(file,false)
  const db = new DatabaseSync(file,{readOnly:!write,timeout:1500})
  try {
    if (write) {
      db.exec('CREATE TABLE IF NOT EXISTS windows (id TEXT PRIMARY KEY, packet TEXT NOT NULL)')
      db.exec('BEGIN IMMEDIATE')
    }
    const rows = db.prepare('SELECT packet FROM windows ORDER BY rowid DESC').all().map(row => JSON.parse(row.packet))
    const result = fn(rows, record => {
      db.prepare('INSERT OR REPLACE INTO windows(id,packet) VALUES (?,?)').run(record.id,JSON.stringify(record))
    })
    if (write) db.exec('COMMIT')
    return result
  } finally { db.close() }
}

export const records = root => access(root,false,rows => rows)
export const transaction = (root,fn) => access(root,true,fn)
