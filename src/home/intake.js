import { validateFormula, compileDirection, printDirection } from './weightFormula.js'
import { validLab, labFromEditor } from '../lab/contract.js'

// A saved proposal can describe an edit. It grants no permission to run it.
const prefix = 'qwentum.home.proposal.v1.'
const hiddenPrefix = 'qwentum.gpqa.hidden.v1.'
const local = /^P-local-[a-f0-9]{8}$/
const related = /^(?:[PRHD]\d[\w.+-]{0,40}|P-local-[a-f0-9]{8}\.v[1-9]\d{0,5}|P-agent-[a-z][a-z0-9-]{2,43}\.v[1-9]\d{0,3})$/
const baseline = /^(?:Original|H\d[\w.+-]{0,40})$/
const fields = [
  'version',
  'stage',
  'kind',
  'id',
  'revision',
  'parents',
  'title',
  'reference',
  'mechanism',
  'control',
  'criterion',
  'falsifier',
  'source',
]
export const maxBytes = 32768
export const proposalLimits = Object.freeze({ title: 90, reference: 42 })
export const ref = (item) => item.id + '.v' + item.revision

function check(ok, code = 'invalid') {
  if (!ok) throw Error(code)
}

function exact(obj, names) {
  return (
    obj &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === names.length &&
    names.every((name) => Object.hasOwn(obj, name))
  )
}

function text(value, limit) {
  return (
    typeof value === 'string' &&
    value === value.trim() &&
    value.length > 0 &&
    value.length <= limit &&
    !/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(value)
  )
}

export function validateProposal(item) {
  const withLab = [2,3].includes(item?.version) && item.kind === 'hypothesis'
  const native = withLab && item.version===3
  check(exact(item, native ? [...fields,'lab','formula','goal'] : withLab ? [...fields, 'lab'] : fields) &&
    (withLab || item.version === 1) && item.stage === 'proposal')
  if(native){
    check(item.reference==='Original','reference')
    check(['speed','quality','exact'].includes(item.goal),'goal')
    validateFormula(item.formula)
  }
  if (withLab) check(validLab(item.lab), 'lab')
  check(['hypothesis', 'benchmark'].includes(item.kind))
  check(typeof item.id === 'string' && local.test(item.id))
  check(Number.isSafeInteger(item.revision) && item.revision >= 1 && item.revision <= 999999)
  const { parents, title } = item
  check(Array.isArray(parents) && parents.length <= 8 && new Set(parents).size === parents.length, 'parents')
  const previous = item.id + '.v' + (item.revision - 1)
  if (item.revision > 1) check(parents[0] === previous, 'parents')
  for (const id of parents) {
    check(
      typeof id === 'string' && related.test(id) && (!id.startsWith(item.id + '.') || id === previous),
      'parents',
    )
  }
  check(
    exact(title, ['en', 'it']) && [title.en, title.it].every((v) => text(v, proposalLimits.title) && !v.includes('\n')),
    'title',
  )
  check(typeof item.reference === 'string' && baseline.test(item.reference), 'reference')
  for (const field of ['mechanism', 'control', 'criterion', 'falsifier'])
    check(text(item[field], 1000), 'content')
  check((item.kind === 'hypothesis' && item.source === '') || text(item.source, 500), 'source')
  return item
}

export function proposal(kind, data, base) {
  if (base) check(validateProposal(base).kind === kind, 'conflict')
  const id =
    base?.id ?? 'P-local-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0')
  const parents = data.parents
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)
  if (base) parents.unshift(ref(base))
  return validateProposal({
    ...(kind !== 'hypothesis' ? {version:1} : data.direction?.trim()
      ? {version:3,goal:data.goal,lab:labFromEditor(data),formula:{tokens:compileDirection(data.direction),milliNorm:Number(data.milliNorm)}}
      : {version:2,lab:labFromEditor(data)}),
    stage: 'proposal',
    kind,
    id,
    revision: (base?.revision ?? 0) + 1,
    parents,
    title: { en: data.en.trim(), it: data.it.trim() },
    reference: data.reference.trim(),
    mechanism: data.mechanism.trim(),
    control: data.control.trim(),
    criterion: data.criterion.trim(),
    falsifier: data.falsifier.trim(),
    source: data.source.trim(),
  })
}

export function parseProposal(raw) {
  check(typeof raw === 'string' && new TextEncoder().encode(raw).length <= maxBytes)
  return validateProposal(JSON.parse(raw))
}

// A record per revision keeps bad imports or stale tabs from replacing the local library.
export function readProposals(store = localStorage) {
  const items = []
  let invalid = 0
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (!key?.startsWith(prefix)) continue
    try {
      const item = parseProposal(store.getItem(key))
      check(key === prefix + ref(item))
      items.push(item)
    } catch {
      invalid++
    }
  }
  return { items, invalid }
}

export function addProposal(item, store = localStorage) {
  const key = prefix + ref(validateProposal(item))
  const { items } = readProposals(store)
  check(store.getItem(key) === null, 'duplicate')
  check(!items.some((row) => row.id === item.id && row.kind !== item.kind), 'conflict')
  store.setItem(key, JSON.stringify(item))
}

// Visibility is local to the picker. Keep the revision and its evidence immutable.
export function hiddenFromScreening(id, store = localStorage) {
  return id.startsWith('P-local-') && store.getItem(hiddenPrefix + id) === '1'
}

export function setScreeningHidden(item, hidden, store = localStorage) {
  const id = ref(validateProposal(item))
  check(item.kind === 'hypothesis' && typeof hidden === 'boolean' && store.getItem(prefix + id) !== null)
  if (hidden) store.setItem(hiddenPrefix + id, '1')
  else store.removeItem(hiddenPrefix + id)
}

// A catalogue entry can suggest editable text, never an identity, stage or plan setting.
const legacyLimits = {
  en: proposalLimits.title,
  it: proposalLimits.title,
  reference: proposalLimits.reference,
  parents: 350,
  mechanism: 1000,
  control: 1000,
  criterion: 1000,
  falsifier: 1000,
  source: 500,
}
const limits = { ...legacyLimits, metric: 10, baseline: 17, prediction: 17, threshold: 17 }
const formulaLimits = {...limits,direction:256,milliNorm:3,goal:7}
export function editorValues(base, seed) {
  const values = {}
  for (const [field, length] of Object.entries(legacyLimits)) {
    const input = base ?? seed
    const name = field === 'en' || field === 'it'
    const raw = name ? input?.title?.[field] : input?.[field]
    values[field] =
      typeof raw === 'string' ? (name ? raw.replace(/\s+/g, ' ') : raw).trim().slice(0, length) : ''
  }
  if (!baseline.test(values.reference)) values.reference = 'Original'
  const parent = seed?.parent ?? seed?.id
  values.parents = base
    ? base.parents.slice(base.revision === 1 ? 0 : 1).join(', ')
    : typeof parent === 'string' && related.test(parent)
      ? parent
      : ''
  const lab = base?.lab
  return {
    ...values, metric: lab?.metric ?? 'protocol',
    ...(base?.formula && {goal:base.goal,direction:printDirection(base.formula.tokens),milliNorm:String(base.formula.milliNorm)}),
    baseline: String(lab?.baseline ?? ''), prediction: String(lab?.prediction ?? ''),
    threshold: String(lab?.threshold ?? ''),
  }
}

export function catalogueHref(id, language) {
  if (typeof id === 'string' && related.test(id) && id.startsWith('P-agent-'))
    return '#home/decisions/' + id.slice(8) + (language === 'it' ? '/it' : '/en')
  if (typeof id !== 'string' || (id !== 'Original' && !(related.test(id) && /^[HRP]\d/.test(id)))) return null
  const record = id.replace(/^(P\d+)\.v\d+$/, '$1')
  return '#hypotheses/' + encodeURIComponent(record) + (language === 'it' ? '/it' : '/en')
}

// Only an independently reviewed development lead can prefill a proposal.
// The operator still edits it, saves a local ID and decides how to test it.
export function agentSeed(note, lang) {
  if (!note || note.review?.decision !== 'develop' || note.review.sourceDigest !== note.digest ||
      !/^[a-f0-9]{64}$/.test(note.digest) || !related.test('P-agent-'+note.id)) return null
  return {
    id:'P-agent-'+note.id, title:note.title, reference:note.reference, source:note.source,
    mechanism:note.mechanism[lang], control:note.control[lang], criterion:note.prediction[lang],
    falsifier:note.falsifier[lang], cost:note.cost?.[lang], next:note.review.next?.[lang],
  }
}

// Imported citations are plain text unless the entire field points to a known research host.
const publications = new Set([
  'arxiv.org',
  'doi.org',
  'opg.optica.org',
  'www.nature.com',
  'pubmed.ncbi.nlm.nih.gov',
  'pmc.ncbi.nlm.nih.gov',
  'openreview.net',
  'aclanthology.org',
  'github.com',
  'huggingface.co',
])
export function citationHref(source) {
  if (typeof source !== 'string' || !/^https:\/\/[a-z\d.-]+\/[^\s\\]+$/i.test(source)) return null
  try {
    const url = new URL(source)
    return publications.has(url.hostname) ? url.href : null
  } catch {
    return null
  }
}

// Session-only working copies are separate from saved records. Revising and starting
// from a catalogue entry must never overwrite each other or a free-form idea.
const draftPrefix = 'qwentum.home.draft.v1.'
const catalogueControls = ['Original', 'Timer', 'Min', 'Selective', '347°']
export function draftKey(kind, base, seed) {
  return draftPrefix + kind + '.' + (base ? ref(base) : (seed?.id ?? 'new'))
}
export function readDrafts(store = sessionStorage) {
  const drafts = []
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (!key?.startsWith(draftPrefix)) continue
    const [kind, ...parts] = key.slice(draftPrefix.length).split('.')
    const origin = parts.join('.')
    if (
      !['hypothesis', 'benchmark'].includes(kind) ||
      !(
        origin === 'new' ||
        related.test(origin) ||
        catalogueControls.includes(origin) ||
        /^paper-[a-z0-9-]{1,60}$/.test(origin)
      )
    )
      continue
    try {
      const values = JSON.parse(store.getItem(key))
      const schema = exact(values, Object.keys(legacyLimits)) ? legacyLimits : exact(values,Object.keys(limits))?limits:formulaLimits
      if (
        exact(values, Object.keys(schema)) &&
        Object.entries(schema).every(
          ([name, max]) => typeof values[name] === 'string' && values[name].length <= max,
        )
      ) {
        drafts.push({ key, kind, origin, values: { ...editorValues(), ...values } })
      }
    } catch {
      /* Leave unrecognised drafts untouched. */
    }
  }
  return drafts
}
