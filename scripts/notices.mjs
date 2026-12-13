import { readFileSync, writeFileSync } from 'node:fs'

// Include the original notices for the packages that ship with the static app.
const read = (file) => readFileSync(file, 'utf8').trimEnd()
const { packages } = JSON.parse(read('package-lock.json'))
const sections = ['Qwentum', read('LICENSE'), read('NOTICE.md')]

for (const [path, dependency] of Object.entries(packages)) {
  if (!path || dependency.dev) continue
  const { name, version } = JSON.parse(read(path + '/package.json'))
  if (version !== dependency.version) throw Error('Run npm ci to restore ' + name)
  const license = read(path + '/LICENSE')
  if (!license) throw Error('Missing license for ' + name)
  sections.push(name + ' ' + version, license)
}

writeFileSync('dist/NOTICES.txt', sections.join('\n\n') + '\n')
