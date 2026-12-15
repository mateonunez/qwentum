import { futureTrials } from '../research/screen/futureProposals.js'

const historical = new Set([
  'pilot',
  'h5-history',
  'h52',
  'confirmation',
  'selective',
  'spectral',
  'dimensions',
  'trajectories',
  'efficiency',
  'high',
  'margins',
  'gpqa',
  'local',
])

// Keep shared experiment and report bookmarks working after the Home migration.
export function archivedWorkspace(path) {
  return /^home\/(?:decisions\/gpqa|gpqa-(?:short|long)|ud-(?:gpqa|(?:study|all|future)(?:-short|-long)?|tasks(?:-terminal|-deepswe|-nl2repo|-128)?))$/.test(path)
}

export function isBenchHome(path) {
  if (/^home\/(ud-round-short|ud-round-long|official)\/add\/[HP]\d+(?:\.\d+)?(?:,[HP]\d+(?:\.\d+)?){0,11}$/.test(path)) return true
  if (/^home\/(ud-round-short|ud-round-long|official)\/(?:r[1-9]\d{0,3}(?:\/(?:analysis|plan|ranking|questions))?|analysis|plan|ranking|questions)$/.test(path)) return true
  return /^home\/(gpqa(?:\/[\w.+°-]+)?|live|official|baseline|ud-gpqa|plans|ud-(?:round|study|all|future)(?:-short|-long)?|ud-tasks(?:-terminal|-deepswe|-nl2repo|-128)?|gpqa-short|gpqa-long|terminal|deepswe|nl2repo|compare\/[\w.+-]+|(?:decisions|propose)(?:\/[\w.+-]+)?)$/.test(path)
}

export function routeFor(hash) {
  const language = hash.endsWith('/it') ? '/it' : '/en'
  const path = hash.replace(/^#/, '').replace(/\/(en|it)$/, '').replace(/347%C2%B0/i, '347°').replace(/%2B/ig, '+')
  const [, id] = path.split('/')
  let section = 'ultima/live'
  if (isBenchHome(path)) return path + language
  if (!path || path === 'home') return 'home/live' + language
  if (/^hypotheses\/research\/[a-z0-9-]+$/.test(path)) return path + language
  if (/^home\/screen\/D\d{3,}$/.test(path)) return path + language
  if (/^hypotheses(?:\/[\w.+°-]+)?$/.test(path)) return path + language
  if (/^home\/(screen|review|(?:v[123]-)?(?:short|long)(?:\/E\d+\/[\w.+°-]+)?)$/.test(path))
    return path + language
  if (path === 'lab' || path === 'lab/weights') return path + language
  if (/^lab\/view\/[\w.+°-]+(?:\/(?:short|long)\/[\w.+°-]+\/(?:reasoning|emitted|ms)\/E\d+|\/(?:coverage|cost|omit|step)\/\d+)?$/.test(path))
    return path + language
  if (path === 'lab/future') return 'lab/future/P102' + language
  if (path.startsWith('lab/future/') && futureTrials.some((trial) => path === 'lab/future/' + trial.id))
    return path + language
  if (path === 'archivio') section = 'archivio'
  else if (/^(archivio|benchmark)\/[^/]+$/.test(path) && historical.has(id)) section = 'archivio/' + id
  else if (path === 'benchmark/ultima') section = 'ultima/theory'
  else if (path === 'ultima/hypotheses/screen') section = path
  else if (
    /^ultima\/hypotheses\/(R[1-9]\d*|Original|Timer|Min|347°|Selective|Ref\.|H\d+(?:\.\d+)?(?:[-+]|-[A-Z]|-Control|-Top2|-Review|-3D|-315|-Mirror|-D66)?)$/.test(path)
  )
    section = path
  else if (
    /^(benchmark\/)?ultima\/(live|hypotheses|theory|diagnostics|pilot(\/(terminal|deepswe|nl2repo))?|tests(\/(short|long|math|python))?)$/.test(
      path,
    )
  )
    section = path.replace(/^benchmark\//, '')
  return section + language
}
