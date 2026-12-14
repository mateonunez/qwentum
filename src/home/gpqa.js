import index from './gpqaIndex.json' with { type: 'json' }
import { hiddenFromScreening, readProposals, ref } from './intake.js'
import { screeningRecords } from '../lab/replay.js'
import { registered } from './variants.js'
import { policy } from '../../research/screen/evaluate.js'

export const panels = index.panels
export const lanes = ['short', 'long']
// All local GPQA Extended questions have been used for development or confirmation.
export const exposed = Array.from({ length: 96 }, (_, i) => 'E' + (i + 1))
export const cohortKey = 'qwentum.gpqa.selection.v1'
export const limit = 300
export const minFixes = policy.minFixes
export const goals = ['quality', 'speed', 'exact']
export const minimumSigns = (n) => Math.max(policy.minGroups, Math.ceil(Math.log2(n / policy.alpha)))
export const size = (lane) => Object.values(index.records).filter((s) => s[lane]).length

const count = (outcomes, code) => outcomes.split(code).length - 1
const percent = (a, b) => (b > 0 ? 100 * (a / b - 1) : null)

// A budget identifies a distinct panel. Only compare within the same ordered IDs.
// Positive headroom on an exposed panel is descriptive, even with no losses.
export function compare(id, lane, baseline = 'Original') {
  const row = index.records[id]?.[lane],
    base = index.records[baseline]?.[lane]
  if (!row || !base) return null
  const { ids, n } = panels[lane]
  if (row.outcomes.length !== n || base.outcomes.length !== n) return null
  const moves = { fixes: [], recovered: [], lost: [], newWrong: [], newInvalid: [], newUnfinished: [] }
  for (const [i, q] of ids.entries()) {
    const a = base.outcomes[i],
      b = row.outcomes[i]
    if (a === b) continue
    if (a === 'C') moves.lost.push(q)
    if (b === 'C') moves[a === 'W' ? 'fixes' : 'recovered'].push(q)
    if (b === 'W') moves.newWrong.push(q)
    if (b === 'I') moves.newInvalid.push(q)
    if (b === 'U') moves.newUnfinished.push(q)
  }
  const before = count(base.outcomes, 'C'),
    correct = count(row.outcomes, 'C')
  return {
    ...row,
    n,
    ids,
    before,
    priorWrong: count(base.outcomes, 'W'),
    priorIncomplete: count(base.outcomes, 'I') + count(base.outcomes, 'U'),
    correct,
    wrong: count(row.outcomes, 'W'),
    invalid: count(row.outcomes, 'I'),
    unfinished: count(row.outcomes, 'U'),
    moves,
    delta: correct - before,
    headroom: before === n ? null : (100 * (correct - before)) / (n - before),
    tokens: percent(row.emitted, base.emitted),
    time: percent(row.activeMs, base.activeMs),
  }
}

export function inspect(id, baseline) {
  const short = compare(id, 'short', baseline),
    long = compare(id, 'long', baseline)
  return { short, long, measured: !!(short || long), both: !!short && !!long }
}
export function archiveUrl(id, report, question, lang) {
  const code = id === '347°' ? '347%C2%B0' : id
  return '#home/' + report.board + '/' + question + '/' + code + '/' + lang
}

export function localCandidates(store, editing) {
  try {
    const { items, invalid } = readProposals(store)
    const older = screeningRecords(store)
    const legacy = older.records.map((r) => ({
      ...r,
      template: { ...r, kind: 'hypothesis', mechanism: r.summary.en },
    }))
    return {
      invalid: invalid + older.invalid,
      items: items
        .filter((i) => i.kind === 'hypothesis' && (ref(i) === editing || !hiddenFromScreening(ref(i), store)))
        .map((i) => ({
          id: ref(i),
          title: i.title,
          kind: 'local',
          summary: { it: i.mechanism, en: i.mechanism },
          template: i,
        }))
        .sort((a, b) => b.template.revision - a.template.revision)
        .concat(legacy),
    }
  } catch {
    return { invalid: 1, items: [] }
  }
}

export function screenRows(records, local, baseline) {
  return [...local, ...records.filter((r) => r.kind === 'method' || r.kind === 'proposal')].map((r) => ({
    ...r,
    ...inspect(r.id, baseline),
    registered: registered(r.id),
  }))
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
export function filterRows(rows, filter, term, chosen) {
  const query = norm(term.trim())
  const pool = query
    ? rows
    : rows.filter(
        (r) =>
          ({
            measured: r.measured,
            both: r.both,
            missing: r.short && !r.long,
            registry: r.registered,
            ideas: !r.measured,
            picked: chosen.includes(r.id),
            fixes: lanes.some((l) => r[l]?.moves.fixes.length),
            recoveries: lanes.some((l) => r[l]?.moves.recovered.length),
            preserved:
              r.both && lanes.every((l) => !r[l].moves.lost.length) && lanes.some((l) => r[l].delta > 0),
          })[filter],
      )
  const exact = query && pool.find((r) => norm(r.id) === query)
  if (exact) return [exact]
  return pool
    .filter((r) => !query || norm([r.id, r.title.en, r.title.it].join(' ')).includes(query))
    .sort(
      (a, b) =>
        (a.kind !== 'local') - (b.kind !== 'local') ||
        Number(!!b.both) - Number(!!a.both) ||
        (b.long?.correct ?? -1) - (a.long?.correct ?? -1) ||
        (b.short?.correct ?? -1) - (a.short?.correct ?? -1) ||
        Number(!!b.registered) - Number(!!a.registered) ||
        a.id.localeCompare(b.id, 'en', { numeric: true }),
    )
}

export function readSelection(store) {
  try {
    const data = JSON.parse(
      (store ?? localStorage).getItem(cohortKey) ?? '{"ids":[],"baseline":"Original","goal":"quality"}',
    )
    const list = data.ids
    if (
      Array.isArray(list) &&
      list.length <= limit &&
      list.every((v) => typeof v === 'string' && v.length <= 63 && v !== 'Original') &&
      new Set(list).size === list.length &&
      goals.includes(data.goal) &&
      ['Original', 'H16.3'].includes(data.baseline)
    )
      return { ...data, ids: list.filter((id) => !hiddenFromScreening(id, store)) }
  } catch {}
  return null
}

// This is a draft of the existing v2 format. No worker can consume it. In particular,
// never invent a control, training set, cost, claim of support, or independent receipt.
export function validationDraft(rows, goal, reference = 'Original') {
  if (
    !rows.length ||
    rows.length > limit ||
    new Set(rows.map((r) => r.id)).size !== rows.length ||
    !goals.includes(goal) ||
    !['Original', 'H16.3'].includes(reference)
  )
    throw Error('selection')
  const panel = (cap) => ({ cap, protocol: '', questions: [] })
  return {
    version: 2,
    id: '',
    exposed: [...exposed],
    panels: { short: panel(panels.short.budget), long: panel(panels.long.budget) },
    claims: rows.map((r) => {
      const item = r.template
      if (
        r.id === 'Original' ||
        r.id === (item?.reference ?? reference) ||
        (item && item.kind !== 'hypothesis')
      )
        throw Error('candidate')
      // The archived spelling has a degree sign. Keep it alongside a portable v2 ID.
      const code = r.id === '347°' ? '347deg' : r.id
      return {
        source: item?.id ?? code,
        revision: code,
        catalogId: r.id,
        parents: [...(item?.parents ?? [])],
        title: { ...r.title },
        labAssumption: item?.lab ?? null,
        mechanism: item?.mechanism ?? r.summary.en,
        prediction: item?.criterion ?? '',
        controlDescription: item?.control ?? '',
        falsifier: item?.falsifier ?? r.test?.en ?? '',
        citation: item?.source ?? r.inspiration ?? '',
        targets: [],
        openEnded: false,
        screen: '',
        discovery: '',
        environment: '',
        plan: {
          version: 1,
          cost: 'native',
          split: 'fresh',
          id: code,
          goal,
          family: r.registered ? 'weights' : 'other',
          ablation: r.registered ? 'matched-edit' : '',
          reference: item?.reference ?? reference,
          control: '',
          implementation: '',
          fit: [],
          supported: false,
          setupMs: null,
        },
      }
    }),
  }
}

// Additional checks apply only at the new GPQA entry point. Keep archived v2 seals readable.
export const questionCode = (id) => id.toUpperCase().replace(/^E0+([1-9])/, 'E$1')
export function checkFresh(plan) {
  const a = plan.panels.short,
    b = plan.panels.long
  const ids = [...a.questions, ...b.questions]
  const normalized = ids.map(questionCode)
  const prior = new Set(plan.exposed.map(questionCode))
  if (
    !exposed.every((id) => plan.exposed.includes(id)) ||
    normalized.some((id) => prior.has(id)) ||
    new Set(normalized).size !== ids.length
  )
    throw Error('exposure')
  if (plan.claims.some((c) => c.plan.fit.some((q) => normalized.includes(questionCode(q)))))
    throw Error('exposure')
  if (a.cap !== panels.short.budget || b.cap !== panels.long.budget) throw Error('budget')
  if ([a, b].some((p) => p.questions.length < minimumSigns(plan.claims.length))) throw Error('coverage')
  if (
    plan.claims.some(
      (c) =>
        c.plan.id !== c.revision ||
        (c.catalogId && (c.catalogId === '347°' ? '347deg' : c.catalogId) !== c.revision),
    )
  )
    throw Error('revision')
  if (plan.claims.some((c) => !c.plan.supported || !c.mechanism?.trim() || !c.controlDescription?.trim()))
    throw Error('implementation')
}
