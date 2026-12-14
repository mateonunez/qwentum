import { useState, useRef, useEffect } from 'react'
import { Check, ChevronDown, Plus, LockKeyhole, Search, ArrowUpRight, X } from 'lucide-react'
import { arm } from './benchWorkspace.js'
import { registered, recommended, experiments, searchArms, eligibility, gpqaOnly } from './variants.js'

export default function VariantPicker({ t, names, active, toggle, ideas, requested }) {
  const [expanded, expand] = useState(false)
  const [query, filter] = useState('')
  const input = useRef(null)
  const first = ['Original', ...recommended, ...active.filter((id) => experiments.includes(id))]
  const extra = experiments.filter((id) => !active.includes(id))
  const matches = query.trim() ? searchArms(query) : [...extra, 'H33.1']
  const available = matches.filter(registered)
  const hint = t('Cerca per codice o nome, es. H29', 'Search by ID or name, e.g. H29')
  useEffect(() => {
    if (!expanded) return
    input.current?.focus({ preventScroll: true })
    input.current?.scrollIntoView({ block: 'center' })
  }, [expanded])
  const add = (id) => {
    if (active.includes(id)) return
    toggle(id)
    filter('')
    input.current?.focus({ preventScroll: true })
  }
  const item = (id, fromSearch = false) => {
    const selected = active.includes(id)
    return (
      <button
        key={id}
        type="button"
        className="hmBtn"
        disabled={id === 'Original' || (fromSearch && selected)}
        aria-pressed={selected}
        onClick={() => (fromSearch ? add(id) : toggle(id))}
      >
        {id === 'Original' ? <LockKeyhole /> : selected ? <Check /> : <Plus />}
        <span>
          <b>{arm(id, t)}</b> {names[id]}
        </span>
        <small>
          {id === 'Original'
            ? t('Sempre incluso', 'Always included')
            : selected
              ? t('Inclusa', 'Included')
              : eligibility(id, t)}
        </small>
      </button>
    )
  }
  return (
    <div className="bxPick">
      <div className="hmLine bxArmsTitle">
        <h3>{t('Ipotesi da testare', 'Hypotheses to test')}</h3>
        <button type="button" className="hmBtn" onClick={ideas}>
          {t('Confronta le prove', 'Compare evidence')}
        </button>
      </div>
      {requested && (
        <p role="status">
          {registered(requested)
            ? t('Hai aperto la bozza con ', 'You opened a draft with ') +
              requested +
              t('. Salva per confermare la selezione.', '. Save to confirm your selection.')
            : requested === 'H33.1'
              ? gpqaOnly(t)
              : t(
                  'Codice fuori registro. La selezione è invariata.',
                  'Unregistered ID. Selection unchanged.',
                )}
        </p>
      )}
      <div className="bxArms">{first.map((id) => item(id))}</div>
      <button
        className="hmBtn bxAdd"
        type="button"
        onClick={() => expand(!expanded)}
        aria-expanded={expanded}
      >
        <Plus />
        {t('Aggiungi dal registro', 'Add from registry')}{' '}
        <small>
          {extra.length} {t(extra.length === 1 ? 'altra' : 'altre', 'more')}
        </small>
        <ChevronDown />
      </button>
      {expanded && (
        <div className="bxRegistry">
          <div className="bxSearch">
            <Search />
            <input
              ref={input}
              value={query}
              aria-label={hint}
              placeholder={hint}
              onChange={(e) => filter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query) {
                  e.preventDefault()
                  e.stopPropagation()
                  filter('')
                }
                if (
                  e.key === 'Enter' &&
                  query.trim() &&
                  available.length === 1 &&
                  !active.includes(available[0])
                ) {
                  e.preventDefault()
                  add(available[0])
                }
              }}
            />
            {query && (
              <button
                aria-label={t('Azzera ricerca', 'Clear search')}
                onClick={() => {
                  filter('')
                  input.current.focus()
                }}
              >
                <X />
              </button>
            )}
          </div>
          <span className="bxCount" role="status">
            {t('Selezionate', 'Selected')} · {active.length - 1} / {recommended.length + experiments.length}
          </span>
          <div className="bxArms bxOptions">{available.map((id) => item(id, true))}</div>
          {matches.includes('H33.1') && (
            <div className="bxBlocked">
              <a href={'#hypotheses/H33.1/' + t('it', 'en')} target="_blank" rel="noreferrer">
                H33.1 · {names['H33.1']} <ArrowUpRight />
              </a>
              <span>{eligibility('H33.1', t)}</span>
              <p>{gpqaOnly(t)}</p>
            </div>
          )}
          {!matches.length && (
            <div className="bxBlocked" role="status">
              <p>
                {t(
                  'Nessuna corrispondenza. Le proposte locali richiedono una verifica prima di entrare nel registro.',
                  'No match. Local proposals need review before registration.',
                )}
              </p>
              <a href={'#hypotheses/' + t('it', 'en')} target="_blank" rel="noreferrer">
                {t('Esplora il catalogo', 'Explore catalog')} <ArrowUpRight />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
