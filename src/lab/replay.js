import extra from './supplements.json' with { type: 'json' }
import { ref } from '../home/intake.js'
import { screeningKey } from './contract.js'

export const lanes = ['long', 'short']
export const grades = ['correct', 'wrong', 'invalid', 'unfinished']

export function visual(record) {
  if (record.kind === 'local') return record.lab?.view ?? 'protocol'
  if (record.kind === 'study') return record.runs > 0 ? 'study' : 'protocol'
  if (record.kind === 'proposal') {
    if (record.id === 'P086') return 'region'
    if (record.screen?.category === 'future') return 'future'
    if (Number.isFinite(record.screen?.upperPct)) return 'ceiling'
  }
  return lanes.some((l) => record.panels?.[l]?.digest) ? 'paired' : 'protocol'
}

// The original screening register predates bilingual packets. Project its
// existing fields into a test diagram without changing any saved revision.
export function screeningRecords(store = localStorage) {
  const records = []
  let invalid = 0
  try {
    const items = JSON.parse(store.getItem(screeningKey) ?? '[]')
    if (!Array.isArray(items)) throw Error('register')
    const seen = new Set()
    for (const r of items) {
      if (
        !/^D\d{3,}$/.test(r?.id) ||
        seen.has(r.id) ||
        r.stage !== 'proposal' ||
        ![r.id, r.title, r.mechanism, r.control, r.prediction, r.falsifier, r.reference].every(
          (field) => typeof field === 'string' && field.trim() && field.length <= 1400,
        )
      ) {
        invalid++
        continue
      }
      seen.add(r.id)
      records.push({
        id: r.id,
        kind: 'local',
        group: 'local',
        origin: 'screen',
        title: { en: r.title, it: r.title },
        summary: { en: r.mechanism, it: r.mechanism },
        reference: r.reference,
        control: r.control,
        criterion: r.prediction,
        falsifier: r.falsifier,
        parents: typeof r.parent === 'string' && /^[PD]\d+$/.test(r.parent) ? [r.parent] : [],
        lab: { version: 1, view: 'protocol' },
      })
    }
  } catch {
    invalid++
  }
  return { records, invalid }
}

export function recordsForLab(records, items) {
  const local = items
    .filter((r) => r.kind === 'hypothesis')
    .map((r) => ({
      ...r,
      id: ref(r),
      kind: 'local',
      group: 'local',
      summary: { en: r.mechanism, it: r.mechanism },
    }))
  return [...records, ...local].map((r) => {
    if (r.kind !== 'method' || !Object.hasOwn(extra, r.id)) return r
    const panels = { ...r.panels }
    for (const [lane, receipt] of Object.entries(extra[r.id]))
      if (!panels[lane]?.digest) panels[lane] = { ...receipt, supplement: true }
    return { ...r, panels }
  })
}

async function digest(values) {
  const bytes = new TextEncoder().encode(JSON.stringify(values))
  const result = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(result), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function reportPath(receipt) {
  if (!/^public\/dimension-[a-z0-9-]+\.json$/.test(receipt?.source)) throw Error('source')
  return receipt.source.slice('public'.length)
}

async function checkedRows(report, spec, id, receipt) {
  const panels = report.panels.filter(
    (p) =>
      p.budget === spec.budget &&
      p.ids?.length === spec.n &&
      !['math', 'python'].includes(p.name) &&
      p.arms.some((a) => a.name === id),
  )
  if (panels.length !== 1 || receipt.n !== spec.n) throw Error('panel')
  const { ids, arms } = panels[0]
  if (new Set(ids).size !== spec.n || (await digest(ids)) !== spec.order) throw Error('order')
  const matches = arms.filter((a) => a.name === id)
  const rows = matches[0].rows
  if (
    matches.length !== 1 ||
    rows.length !== ids.length ||
    rows.some(
      (r) =>
        !grades.includes(r?.status) ||
        !Number.isInteger(r.reasoning) ||
        r.reasoning < 0 ||
        !Number.isInteger(r.emitted) ||
        r.emitted < r.reasoning,
    )
  )
    throw Error('incomplete')
  if ((await digest(rows)) !== receipt.digest) throw Error('digest')
  return { ids, rows }
}

// Fetch each public report at most once per comparison. Never pair rows by position alone.
export async function replay(record, reference, lane, spec, load) {
  const requests = new Map()
  const [a, b] = await Promise.all(
    [record, reference].map(async (r) => {
      const receipt = r.panels[lane]
      const path = reportPath(receipt)
      if (!requests.has(path)) requests.set(path, load(path))
      return checkedRows(await requests.get(path), spec, r.id, receipt)
    }),
  )
  const rows = a.ids.map((id, i) => ({ id: 'E' + id, candidate: a.rows[i], original: b.rows[i] }))
  const timed = rows.every(({ candidate, original }) =>
    [candidate, original].every(
      (r) => Number.isFinite(r.ms) && r.ms >= 0 && r.pauseMs === 0 && r.targetDuty === 1,
    ),
  )
  const result = { corrections: 0, recovered: 0, lost: 0, correct: 0, prior: 0 }
  for (const { candidate, original } of rows) {
    const before = original.status === 'correct'
    const after = candidate.status === 'correct'
    if (before) result.prior++
    if (after) result.correct++
    if (before && !after) result.lost++
    if (!before && after) result[original.status === 'wrong' ? 'corrections' : 'recovered']++
  }
  return { rows, timed, ...result }
}
