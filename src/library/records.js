import { label } from './Labels.js'
import { filmsFor } from '../films/films.js'
import { sources } from '../science/sources.js'

const fold = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

// Search the public fields in both languages, including the experiment that could reject an idea.
export function searchRecords(records, query) {
  const q = fold(query.trim())
  if (!q) return records
  const terms = q.split(/\s+/)
  const rank = (r) => {
    if (fold(r.id) === q || (r.screen?.revision && fold(r.screen.revision) === q)) return 0
    if (fold(r.group) === q || fold(r.id).startsWith(q)) return 1
    return 2
  }
  return records
    .filter((r) => {
      const fields = [
        r.title,
        r.topic,
        r.summary,
        r.test,
        r.prerequisite,
        r.review?.reason,
        r.screen?.prediction,
        r.screen?.control,
        r.screen?.finding,
        r.screen?.reopen,
      ]
      const haystack = fold(
        [
          r.id,
          r.group,
          r.rule,
          r.inspiration,
          ...filmsFor(r).flatMap((film) => ['video', ...film.title, ...film.question]),
          ...sources
            .filter((source) => source.ids.includes(r.id))
            .flatMap((source) => [source.title, source.authors, source.url]),
          r.review?.action,
          ...['en', 'it'].map((lang) => r.review && label(r.review.action, lang)),
          r.screen?.revision,
          ...(r.screen?.parents ?? []),
          r.screen?.reference,
          ...['en', 'it'].flatMap((lang) => [label(r.status, lang), ...fields.map((f) => f?.[lang])]),
        ].join(' '),
      )
      return terms.every((term) => haystack.includes(term))
    })
    .sort((a, b) => rank(a) - rank(b))
}

export function proposalLink(id, lang) {
  return /^[HPR]\d[\w.+-]{0,40}$/.test(id) ? '#home/propose/' + encodeURIComponent(id) + '/' + lang : null
}

// An explicit parent is evidence of lineage. Sharing a comparator or topic isn't.
export function derivedProposals(records, r) {
  return records.filter((item) =>
    item.screen?.parents?.some((id) => id === r.id || id === r.screen?.revision),
  )
}
