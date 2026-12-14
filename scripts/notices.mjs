import { readFileSync, writeFileSync } from 'node:fs'

// Include the original notices for the packages that ship with the static app.
const read = (file) => readFileSync(file, 'utf8').trimEnd()
const { packages } = JSON.parse(read('package-lock.json'))
const modelLicense = read('public/licenses/Apache-2.0.txt')
if (modelLicense !== read('dist/licenses/Apache-2.0.txt'))
  throw Error('Missing model license in static build')
const sections = ['Qwentum', read('LICENSE'), read('NOTICE.md'), 'Qwen4 model extract', modelLicense]

for (const [path, dependency] of Object.entries(packages)) {
  if (!path || dependency.dev) continue
  const { name, version } = JSON.parse(read(path + '/package.json'))
  if (version !== dependency.version) throw Error('Run npm ci to restore ' + name)
  const license = read(path + '/LICENSE')
  if (!license) throw Error('Missing license for ' + name)
  sections.push(name + ' ' + version, license)
}

writeFileSync('dist/NOTICES.txt', sections.join('\n\n') + '\n')
