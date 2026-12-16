import { shortPlan, longDraft } from './cohort.js'
import { stageDraft } from './stagePlan.js'
// Home v2–v12. This module compiles plans, with no scheduler or inference side effects.
import officialProfile from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import divergence from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import divergenceLong from '../../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import budget from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import evidence from '../../benchmark/ud-future-screen-v1.json' with { type: 'json' }
import initialGpqa from '../../benchmark/bench-ud-gpqa.json' with { type: 'json' }
import campaign from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import policy from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }
import series from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import udGpqa from '../../benchmark/bench-ud-gpqa-fit.json' with { type: 'json' }
import baseline from '../../benchmark/bench-baseline-v1.json' with { type: 'json' }
import metal from '../../benchmark/bench-ud-v1.json' with { type: 'json' }
import unsloth from '../../benchmark/bench-ud-pilot.json' with { type: 'json' }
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

export function taskDraft(arms = ['Original']) {
  check(Array.isArray(arms) && arms[0] === 'Original' && JSON.stringify(arms) ===
    JSON.stringify(campaign.variants.filter((id) => arms.includes(id))), 'Invalid task variants')
  return {
    version: 6, id: 'ud-tasks-01', revision: 1, mode: arms.length === 1 ? 'pilot' : 'comparison',
    variants: arms, capture: true, context: 6144, turnCap: 8192, lanes: policy.pilotLanes,
    registry: campaign.registry, source: campaign.digest, policy: policy.digest,
    closeRows: Object.fromEntries(arms.map((id) => [id, campaign.closeRows[id]])),
  }
}

function shape(plan) {
  if ([11,12].includes(plan?.version)) {
    const {digest: _, ...draft} = plan
    check(plan.revision > 1 && (plan.stage === 'official' || plan.picked?.length > 0) || !plan.digest, 'Invalid stage revision')
    const expected = stageDraft(plan.stage,plan.revision,plan.picked,plan.qualified,plan.evidence,plan.version === 12 ? plan.requiresShort : undefined)
    check(JSON.stringify(canonical(draft)) === JSON.stringify(canonical(expected)), 'Invalid stage revision')
    return
  }
  if (plan?.version === 10) {
    const { digest: _, ...draft } = plan
    const { digest: pin, ...fixed } = shortPlan
    const expected = plan.id === fixed.id ? fixed : longDraft(plan.winners, plan.selection, plan.shortGrades)
    check(pin === '3f74daa054ae6e823cf2c76de6a0d7f5760a44de56bc881b626754dab89c0058' &&
      fixed.source === campaign.digest && fixed.sources.future === future.digest && fixed.sources.route === divergence.digest &&
      JSON.stringify(canonical(draft)) === JSON.stringify(canonical(expected)), 'Invalid grouped GPQA plan')
    return
  }
  if (plan?.version === 9) {
    const { digest: _, ...draft } = plan
    const long = plan.id === divergenceLong.id
    const { digest: pin, ...fixed } = long ? divergenceLong : divergence
    check(divergence.digest === '2e44ec2e99b31e774a449f6df3735e4f0ff8d9181bdfa57240873841baa85fb9' &&
      (long ? pin === '80177c172c1b49a8b94e04cabf85c1cdd8d27cfd6bbf1265a417945138f3f148' &&
        fixed.afterLong === future.digest && fixed.requiresShort === divergence.digest && fixed.autoStart === false
        : fixed.afterShort === future.digest) && fixed.source === campaign.digest &&
      fixed.sourceReceipt === future.sourceReceipt && fixed.policy === policy.digest &&
      fixed.registry === unsloth.registry && fixed.autoTransfer === false &&
      JSON.stringify(canonical(draft)) === JSON.stringify(canonical(fixed)), 'Invalid P119 supplement')
    return
  }
  if (plan?.version === 8) {
    const { digest: _, ...draft } = plan
    const { digest: pin, ...fixed } = budget
    check(pin === '69f33d291ca3e7af6543a5333565fd0ab489c0e59a4f7829094e15b705b18bac' &&
      fixed.source === 'fb89da682e98c06a44f82d1f524a382195ab11ebd35ffa3b779574b8fa9a471e' &&
      fixed.policy === policy.digest && fixed.registry === unsloth.registry &&
      JSON.stringify(canonical(draft)) === JSON.stringify(canonical(fixed)), 'Invalid budget pilot')
    return
  }
  if (plan?.version === 7) {
    const { digest: _, ...draft } = plan
    const { digest: pin, ...fixed } = future
    check(pin === '9d07175bf9e146a82e50d214ad4393c9c852bab164a13174444ee7f380d93af0' &&
      fixed.source === campaign.digest && fixed.sourceReceipt === evidence.historical.source &&
      fixed.policy === policy.digest && fixed.registry === unsloth.registry &&
      JSON.stringify(canonical(draft)) === JSON.stringify(canonical(fixed)), 'Invalid Future protocol')
    return
  }
  if (plan?.version === 6 || (plan?.version === 5 && plan.revision === 2)) {
    const { digest: _, ...draft } = plan
    const { digest: pin, ...fixed } = campaign
    check(pin === '2818dee3df34a586d82d0d7c45376dfc06790f80cbbe1c04d02726efe6a3526d' &&
      fixed.source === udGpqa.digest && fixed.previous === series.digest &&
      fixed.registry === unsloth.registry && policy.source === series.digest &&
      policy.digest === '48a98abf305876582ca31f647bbf81f77bbeba1c0bb3996b81ece494a222556f' &&
      JSON.stringify(canonical(draft)) === JSON.stringify(canonical(plan.version === 6 ? taskDraft(plan.variants) : fixed)),
      'Invalid campaign')
    return
  }
  if (plan?.version === 5) {
    const { digest: _, ...draft } = plan
    const { digest: pin, ...fixed } = series
    check(pin === 'f16aaefa568323fc47ff1f28de0cbd053cb80b321354d98f85bdc2118314fdb4' &&
      fixed.source === udGpqa.digest && fixed.registry === unsloth.registry &&
      JSON.stringify(canonical(draft)) === JSON.stringify(canonical(fixed)), 'Invalid baseline protocol')
    return
  }
  const keys = [...Object.keys(spec.defaults), 'registry']
  if (plan && Object.hasOwn(plan, 'digest')) keys.push('digest')
  check(fields(plan, keys), 'Invalid plan fields')
  check([2, 3, 4].includes(plan.version), 'Unsupported contract version')
  const legacy = plan.version === 2
  const ud = plan.version === 4
  const expected = ud ? unsloth : legacy ? spec : successor
  check(plan.registry === expected.registry, 'Unknown registry')
  check(typeof plan.id === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(plan.id), 'Invalid plan ID')
  check(Number.isInteger(plan.revision) && plan.revision >= 1 && plan.revision <= 999999, 'Invalid revision')
  check(typeof plan.capture === 'boolean', 'Invalid capture setting')
  if (ud && Array.isArray(plan.lanes) && plan.lanes.some((l) => ['gpqa-short', 'gpqa-long'].includes(l?.suite))) {
    const { digest: _, ...draft } = plan
    const { digest: expected, ...template } = plan.revision === 1 ? initialGpqa : udGpqa
    check(['564dfd8f63d38d9d79752a1952d57f706fcbe64e0f8958607b700fb452b8f7d2',
      '83ade11b41e1e10e69c8ac2b6e58d64b0fd5a379d802a3e8ac088af2a4b95688'].includes(expected) &&
      JSON.stringify(canonical(draft)) === JSON.stringify(canonical(template)), 'Invalid baseline protocol')
    return
  }
  if (ud && Array.isArray(plan.lanes) && plan.lanes.some((l) => l?.suite === 'baseline')) {
    check(
      plan.mode === 'pilot' && selection(plan.variants, ['Original']) &&
        plan.context === metal.inputLimit && plan.turnCap === baseline.cap &&
        JSON.stringify(canonical(plan.lanes)) === JSON.stringify(
          canonical([{ suite: 'baseline', ids: baseline.ids, caps: [baseline.cap] }]),
        ),
      'Invalid baseline protocol',
    )
    return
  }
  check(contexts.includes(plan.context) && turnCaps.includes(plan.turnCap), 'Invalid context or turn cap')
  if (ud) check(plan.context <= metal.inputLimit && plan.turnCap <= metal.turnLimit, 'Invalid context or turn cap')
  check(selection(plan.variants, ud ? metal.rotation : legacy ? legacyVariants : variants), 'Unknown or duplicate version')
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
  if ([11,12].includes(version)) {
    await validate(shortPlan)
    const {digest: pin, ...profile} = officialProfile
    check(pin === 'fac1cccc6b167dfd67632afacad4875718dd44c03823df44a51c4c07e9e53425' &&
      await digest(profile) === pin && profile.source === shortPlan.digest, 'Invalid stage revision')
  }
  if (version === 10) {
    const { digest: pin, ...fixed } = shortPlan
    check(await digest(fixed) === pin, 'GPQA batch changed')
    await validate(divergence)
  }
  if (version === 9) await validate(future)
  if (version === 8) {
    check(await digest(taskDraft()) === budget.source, 'Budget source changed')
  }
  if (version === 7) {
    const { digest: pin, ...result } = evidence
    check(pin === '336599a17e65bfa9d694b33ee2e3c3b91493c46bc49fdf9c2ecd65c2de56a1a7' && await digest(result) === pin,
      'Invalid Future protocol')
  }
  if (version >= 5) {
    for (const { digest: pin, ...contract } of [campaign, policy])
      check(await digest(contract) === pin, 'Campaign digest mismatch')
  }
  if (version >= 4) {
    check(
      (await digest(baseline)) === 'b6f642edf06aedc308bd9d3128f6d2e6cd039cbd8907113a8de9afd8bbb89617' &&
        metal.id === 'ud-iq3-xxs-v1' &&
        metal.pilot === nights.pilot &&
        metal.tokenizer === catalog.tokenizer &&
        metal.rotation.length === 1 && metal.rotation[0] === 'Original' &&
        Object.keys(metal.arms).length === 1 && /^[a-f0-9]{64}$/.test(metal.arms.Original) &&
        (await digest(metal)) === unsloth.registry,
      'Variant registry changed',
    )
  }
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
  if ([11,12].includes(plan.version)) check(plan.revision > 1 && (plan.stage === 'official' || plan.picked.length > 0), 'Invalid stage revision')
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
  const extension = plan.version === 5 && plan.revision === 2
  const trials = extension ? jobs(series) : []
  const variants = extension ? plan.variants.slice(series.variants.length) : plan.variants
  const lanes = plan.lanes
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
  'Invalid P119 supplement': 'Supplemento P119 non valido',
  'Invalid Future protocol': 'Protocollo Future non valido',
  'Invalid baseline protocol': 'Protocollo di controllo non valido',
  'Invalid plan fields': 'Campi del piano non validi',
  'Unsupported contract version': 'Versione del contratto non supportata',
  'Unknown registry': 'Registro sconosciuto',
  'Invalid plan ID': 'ID del piano non valido',
  'Invalid revision': 'Revisione non valida',
  'Invalid budget pilot': 'Pilota del budget non valido',
  'Budget source changed': 'Il piano di riferimento è cambiato',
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
