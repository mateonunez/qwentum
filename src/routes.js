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
export function routeFor(hash) {
  const language = hash.endsWith('/it') ? '/it' : '/en'
  const path = hash.replace(/^#/, '').replace(/\/(en|it)$/, '')
  const [, id] = path.split('/')
  let section = 'ultima/live'
  if (path === 'lab') return 'lab' + language
  if (path === 'archivio') section = 'archivio'
  else if (/^(archivio|benchmark)\/[^/]+$/.test(path) && historical.has(id)) section = 'archivio/' + id
  else if (path === 'benchmark/ultima') section = 'ultima/theory'
  else if (/^(benchmark\/)?ultima\/(live|hypotheses|theory|tests(\/(short|long|math|python))?)$/.test(path))
    section = path.replace(/^benchmark\//, '')
  return section + language
}
