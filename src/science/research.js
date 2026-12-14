// Public reading notes are separate from the frozen study records and local plan.
import { sources } from './sources.js'

export const papersFor = (id) => sources.filter((paper) => paper.ids.includes(id))
export const researchPath = (lang, id) => '#hypotheses/research/' + (id ? id + '/' : '') + lang

const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export function searchPapers(query) {
  const words = fold(query.trim()).split(/\s+/)
  return sources.filter((p) => {
    const haystack = fold(
      [p.title, p.authors, p.year, p.url, p.supports.it, p.supports.en, p.limit.it, p.limit.en].join(' '),
    )
    // A user looking for H1 should not get H10–H19 from the identifier list.
    return words.every((w) =>
      /^[hrp]\d/.test(w)
        ? p.ids.some((id) => fold(id) === w)
        : haystack.includes(w) || p.ids.some((id) => fold(id).includes(w)),
    )
  })
}

export function citation(paper) {
  return `${paper.authors} (${paper.year}). ${paper.title}. ${paper.url}`
}

// Export the same public notes the reader can see, without a query string or private context.
export function readingList(papers, lang) {
  const title = lang === 'it' ? 'Qwentum · Ricerca e fonti' : 'Qwentum · Research and sources'
  const note = lang === 'it' ? 'Da verificare in Qwentum' : 'Still to test in Qwentum'
  const links = lang === 'it' ? 'Schede collegate' : 'Related records'
  const text = papers.map((p) =>
    [
      '## [' + p.title + '](' + p.url + ')',
      p.authors + ' (' + p.year + ')',
      p.supports[lang],
      '**' + note + '** — ' + p.limit[lang],
      '**' + links + '** · ' + p.ids.map((id) => '`' + id + '`').join(', '),
    ].join('\n\n'),
  )
  return ['# ' + title, ...text].join('\n\n') + '\n'
}

// A paper is a source, never an experiment parent. Its slug identifies only the tab's draft.
export function paperSeed(id) {
  const paper = sources.find((item) => id === 'paper-' + item.id)
  return paper ? { id, source: paper.url, reference: 'Original' } : null
}

export function proposalSeed(record, lang) {
  if (!record || !/^[HPR]\d[\w.+-]{0,40}$/.test(record.id)) return null
  const { id, title, summary, inspiration, test, screen } = record
  const source = inspiration || papersFor(id)[0]?.url || ''
  const t = (it, en) => (lang === 'it' ? it : en)
  // Carry forward explicit predictions and controls, never observed results as a new target.
  return {
    id,
    title: { en: title.en, it: title.it },
    mechanism: summary[lang],
    parent: screen?.revision || id,
    reference: screen?.reference || (id.startsWith('H') ? id : 'Original'),
    control: id.startsWith('H')
      ? t(
          'Ripeti le stesse prove con ' + id + ' invariata, a parità di budget, strumenti e verifica.',
          'Run the same tasks with ' + id + ' unchanged, matching budgets, tools and grading.',
        )
      : screen?.control?.[lang] || '',
    criterion: screen?.prediction?.[lang] || '',
    falsifier: test?.[lang] || '',
    source: source || 'Qwentum · #hypotheses/' + id + '/' + lang,
  }
}
