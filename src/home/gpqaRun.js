// A native development run is distinct from an imported campaign and from the transfer pilot.
import { validateFormula, shuffleId } from './weightFormula.js'
import { variants, currentRegistry } from './contracts.js'
import { panels, lanes, goals } from './gpqa.js'
import { evaluate } from '../../research/screen/evaluate.js'

export const runLimit = 12
export const runSchema = 'qwentum.gpqa.local.v1'
const formulaSchema = 'qwentum.gpqa.local.v2'
const schemaFor = (entries) => (entries.some((e) => e.formula) ? formulaSchema : runSchema)
export const directions = variants.slice(1)
export const newMix = (control, strength) => 'Mix-' + control + '-' + strength
export const localRevision = (id) => /^(?:P-local-[a-f0-9]{8}\.v[1-9]\d{0,5}|D\d{3,40})$/.test(id)
export function nativeKind(id) {
  if (directions.includes(id)) return 'registered'
  if (localRevision(id)) return 'proposal'
  return 'unsupported'
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, canonical(value[k])]),
    )
  return value
}
export async function identity(value) {
  const text = JSON.stringify(canonical(value)).replace(
    /[^\x00-\x7e]/g,
    (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'),
  )
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('')
}
function requireValue(ok, code) {
  if (!ok) throw Error(code)
}
function exact(o, keys) {
  return (
    o &&
    typeof o === 'object' &&
    !Array.isArray(o) &&
    Object.keys(o).sort().join(' ') === keys &&
    keys.split(' ').every((k) => Object.hasOwn(o, k))
  )
}
export function runArms(entries) {
  return [...new Set(entries.flatMap((e) => [e.reference, e.control, e.id]))]
}
export function runJobs(plan) {
  const arms = runArms(plan.entries)
  return lanes.flatMap((lane) =>
    (lane === 'short' ? arms : [...arms].reverse()).flatMap((arm) =>
      panels[lane].ids.map((question) => ({ lane, arm, question, cap: panels[lane].budget })),
    ),
  )
}
export function checkEntries(entries) {
  requireValue(Array.isArray(entries) && entries.length >= 1 && entries.length <= runLimit, 'count')
  const names = new Set(),
    recipes = new Set()
  for (const e of entries) {
    if (e?.formula) {
      requireValue(
        exact(e, 'control formula id reference revision') &&
          localRevision(e.id) &&
          e.id.startsWith('P-local-') &&
          !names.has(e.id),
        'candidate',
      )
      requireValue(e.reference === 'Original' && e.control === shuffleId(e.id), 'control')
      requireValue(typeof e.revision === 'string' && /^[a-f0-9]{64}$/.test(e.revision), 'revision')
      const key = JSON.stringify(canonical(validateFormula(e.formula)))
      requireValue(!recipes.has(key), 'duplicate')
      names.add(e.id)
      recipes.add(key)
      continue
    }
    requireValue(
      exact(e, 'control id reference revision strength') && typeof e.id === 'string' && !names.has(e.id),
      'candidate',
    )
    names.add(e.id)
    requireValue(
      variants.includes(e.reference) &&
        directions.includes(e.control) &&
        new Set([e.reference, e.control, e.id]).size === 3,
      'control',
    )
    if (directions.includes(e.id)) requireValue(e.strength === 100 && e.revision === null, 'registered')
    else {
      requireValue(Number.isInteger(e.strength) && e.strength >= 1 && e.strength < 100, 'strength')
      requireValue(
        (e.id === newMix(e.control, e.strength) && e.revision === null) ||
          (localRevision(e.id) && typeof e.revision === 'string' && /^[a-f0-9]{64}$/.test(e.revision)),
        'recipe',
      )
      const key = newMix(e.control, e.strength)
      requireValue(!recipes.has(key), 'duplicate')
      recipes.add(key)
    }
  }
}
export async function nativePlan(entries, goal, run = crypto.randomUUID()) {
  checkEntries(entries)
  requireValue(
    typeof run === 'string' &&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(run) &&
      goals.includes(goal),
    'plan',
  )
  const payload = {
    schema: schemaFor(entries),
    registry: currentRegistry.registry,
    run,
    goal,
    entries: structuredClone(entries),
  }
  return { ...payload, digest: await identity(payload) }
}
export async function validateRun(input) {
  requireValue(
    exact(input, 'digest entries goal registry run schema') &&
      Array.isArray(input.entries) &&
      input.schema === schemaFor(input.entries) &&
      input.registry === currentRegistry.registry,
    'schema',
  )
  const plan = await nativePlan(input.entries, input.goal, input.run)
  requireValue(plan.digest === input.digest, 'digest')
  return plan
}

// Use only the intersection of full triples for previews. No decision on a partial panel.
export function runScores(plan, rows, lane) {
  const panel = panels[lane]
  const observations = new Map(rows.filter((r) => r.lane === lane).map((r) => [r.arm + '|' + r.question, r]))
  return plan.entries.map((entry) => {
    const { id, control, reference } = entry
    const get = (arm, q) => observations.get(arm + '|' + q)
    const triples = panel.ids.map((q) => ({
      id: q,
      candidate: get(id, q),
      reference: get(reference, q),
      control: get(control, q),
    }))
    const pairs = triples.filter((r) => r.candidate && r.reference && r.control)
    const answer = { id, triples, paired: pairs.length }
    if (!pairs.length) return answer
    const result = evaluate(
      {
        version: 1,
        id,
        goal: plan.goal,
        control,
        reference,
        family: 'weights',
        ablation: 'matched-edit',
        cost: 'native',
        split: 'development',
        supported: true,
        fit: [],
        questions: pairs.map((p) => p.id),
        setupMs: pairs[0].candidate.setupMs,
        implementation: pairs[0].candidate.rowHash,
        protocol: pairs[0].candidate.protocol,
      },
      pairs,
    )
    return {
      ...answer,
      main: result.main,
      versus: result.versus,
      reason: pairs.length === panel.n ? result.reason : null,
    }
  })
}
