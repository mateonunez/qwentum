// Home v2 and v3. This module compiles plans, with no scheduler or inference side effects.
import successor from '../../benchmark/bench-v3.json' with { type: 'json' }
import registry from '../../benchmark/bench-registry-v1.json' with { type: 'json' }
import spec from '../../benchmark/bench-v2.json' with { type: 'json' }
import nights from '../../benchmark/transfer-nights-v1.json' with { type: 'json' }
import pilot from '../../benchmark/transfer-pilot-v1.json' with { type: 'json' }
import catalog from '../../benchmark/transfer-v1.json' with { type: 'json' }

export const caps = Object.freeze([...spec.caps])
export const contexts = Object.freeze([...spec.contexts])
export const turnCaps = Object.freeze([...spec.turnCaps])
export const legacyVariants = Object.freeze([...nights.rotation])
export const variants = Object.freeze([...registry.rotation])

// Only new drafts opt into the extended registry. Never migrate sealed bytes.
export const currentRegistry = Object.freeze({ version: successor.version, registry: successor.registry })

export function defaultPlan() {
  return { ...structuredClone(spec.defaults), registry: spec.registry }
}

export function heldTask(suite, id) {
  return spec.held.find((task) => task.suite === suite && task.id === id)?.reason ?? null
}

function check(ok, message) {
  if (!ok) throw Error(message)
}

function fields(obj, keys) {
  return (
    obj &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length &&
    keys.every((key) => Object.hasOwn(obj, key))
  )
}

function selection(list, options) {
  return (
    Array.isArray(list) &&
    list.length > 0 &&
    list.length <= options.length &&
    new Set(list).size === list.length &&
    Array.from(list).every((item) => options.includes(item))
  )
}

function shape(plan) {
  const keys = [...Object.keys(spec.defaults), 'registry']
  if (plan && Object.hasOwn(plan, 'digest')) keys.push('digest')
  check(fields(plan, keys), 'Invalid plan fields')
  check(plan.version === 2 || plan.version === 3, 'Unsupported contract version')
  const legacy = plan.version === 2
  check(plan.registry === (legacy ? spec.registry : successor.registry), 'Unknown registry')
  check(typeof plan.id === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(plan.id), 'Invalid plan ID')
  check(Number.isInteger(plan.revision) && plan.revision >= 1 && plan.revision <= 999999, 'Invalid revision')
  check(typeof plan.capture === 'boolean', 'Invalid capture setting')
  check(contexts.includes(plan.context) && turnCaps.includes(plan.turnCap), 'Invalid context or turn cap')
  check(selection(plan.variants, legacy ? legacyVariants : variants), 'Unknown or duplicate version')
  check(plan.variants[0] === 'Original', 'Original must be first')
  check(plan.mode === (plan.variants.length === 1 ? 'pilot' : 'comparison'), 'Mode and versions disagree')
  check(
    Array.isArray(plan.lanes) &&
      plan.lanes.length > 0 &&
      plan.lanes.length <= Object.keys(pilot.suites).length,
    'Invalid lanes',
  )
  const seen = new Set()
  for (const lane of plan.lanes) {
    check(fields(lane, ['suite', 'ids', 'caps']), 'Invalid lane fields')
    const { suite, ids } = lane
    check(
      typeof suite === 'string' && Object.hasOwn(pilot.suites, suite) && !seen.has(suite),
      'Unknown or duplicate benchmark',
    )
    seen.add(suite)
    check(selection(ids, pilot.suites[suite].ids), 'Unknown or duplicate task')
    check(!ids.some((id) => heldTask(suite, id)), 'Task on hold for capacity')
    check(selection(lane.caps, caps), 'Invalid or duplicate budget')
  }
}

// Match json.dumps(sort_keys=True, ensure_ascii=True, separators=(',', ':')).
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    )
  return value
}

async function digest(value) {
  const json = JSON.stringify(canonical(value)).replace(
    /[^\x00-\x7e]/g,
    (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'),
  )
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json))
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function verifyRegistry(version) {
  if (version === 3) {
    const pinned = Object.keys(registry.arms)
    check(
      successor.version === 3 &&
        registry.id === 'bench-registry-v1' &&
        registry.parent === spec.registry &&
        registry.pilot === nights.pilot &&
        registry.matrix === nights.matrix &&
        variants[0] === 'Original' &&
        variants.length === pinned.length &&
        selection(variants, pinned) &&
        legacyVariants.every((id, i) => variants[i] === id && registry.arms[id] === nights.arms[id]) &&
        pinned.every(
          (id) =>
            (id === 'Original' || /^H\d[\w.+-]{0,40}$/.test(id)) && /^[a-f0-9]{64}$/.test(registry.arms[id]),
        ) &&
        new Set(Object.values(registry.arms)).size === pinned.length &&
        (await digest(registry)) === successor.registry,
      'Variant registry changed',
    )
  }
  check((await digest(nights)) === spec.registry, 'Variant registry changed')
  check((await digest(pilot)) === nights.pilot, 'Pilot task set changed')
  check((await digest(catalog)) === pilot.catalog, 'Task catalog changed')
}

export async function seal(draft) {
  const plan = structuredClone(draft)
  shape(plan)
  if (Object.hasOwn(plan, 'digest')) return validate(plan)
  await verifyRegistry(plan.version)
  return { ...plan, digest: await digest(plan) }
}

export async function validate(input) {
  const plan = structuredClone(input)
  shape(plan)
  const { digest: expected, ...draft } = plan
  check(typeof expected === 'string' && expected === (await digest(draft)), 'Plan digest mismatch')
  await verifyRegistry(plan.version)
  return plan
}

// Synchronous preview accepts a draft. Always await validate() before using a sealed file.
export function jobs(plan) {
  shape(plan)
  const trials = []
  const { variants, lanes } = plan
  for (let step = 0; step < Math.max(...lanes.map((lane) => lane.caps.length)); step++) {
    for (const [i, lane] of lanes.entries()) {
      if (step >= lane.caps.length) continue
      for (const [j, id] of lane.ids.entries()) {
        const start = (i + j + step) % variants.length
        for (const variant of [...variants.slice(start), ...variants.slice(0, start)])
          trials.push({ index: trials.length, suite: lane.suite, id, cap: lane.caps[step], variant })
      }
    }
  }
  return trials
}

const errors = {
  'Invalid plan fields': 'Campi del piano non validi',
  'Unsupported contract version': 'Versione del contratto non supportata',
  'Unknown registry': 'Registro sconosciuto',
  'Invalid plan ID': 'ID del piano non valido',
  'Invalid revision': 'Revisione non valida',
  'Invalid capture setting': 'Impostazione di registrazione non valida',
  'Invalid context or turn cap': 'Contesto o limite per turno non valido',
  'Unknown or duplicate version': 'Versione sconosciuta o duplicata',
  'Original must be first': 'Originale deve essere il primo',
  'Mode and versions disagree': 'Le versioni non corrispondono alla modalità',
  'Invalid lanes': 'Seleziona almeno un benchmark',
  'Invalid lane fields': 'Campi del benchmark non validi',
  'Unknown or duplicate benchmark': 'Benchmark sconosciuto o duplicato',
  'Unknown or duplicate task': 'Seleziona prove valide senza duplicati',
  'Task on hold for capacity': 'Prova sospesa per limiti di capacità',
  'Invalid or duplicate budget': 'Seleziona budget validi senza duplicati',
  'Plan digest mismatch': 'L’impronta del piano non corrisponde',
  'Variant registry changed': 'Il registro delle versioni è cambiato',
  'Pilot task set changed': 'Le prove del pilota sono cambiate',
  'Task catalog changed': 'Il catalogo delle prove è cambiato',
}

export function contractError(error, t) {
  const message = error?.message
  return Object.hasOwn(errors, message)
    ? t(errors[message], message)
    : t('Contratto non valido', 'Invalid contract')
}
