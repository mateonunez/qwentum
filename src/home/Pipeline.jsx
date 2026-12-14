import { useState } from 'react'
import { ArrowUpRight, Download, FlaskConical, GitBranch, Plus, Radar } from 'lucide-react'
import ProposalExplorer from '../ProposalExplorer'
import report from '../../research/screen/results.json'
import { proposals } from '../../research/screen/proposals.js'
import { historical } from '../../research/screen/evaluate.js'
import '../hypothesis-screen.css'
import Campaign, { saveJSON, blueprint } from './CampaignReview.jsx'
import './pipeline.css'
import { labLink, screeningKey as key } from '../lab/contract.js'

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(data) ? data : null
  } catch {
    return null
  }
}
function Editor({ source, onClose, onSave, t, options }) {
  const [error, setError] = useState(false)
  const fields = [
    ['title', t('Nome breve', 'Short name')],
    ['mechanism', t('Cosa cambia e quali dati vede', 'Change and observable inputs')],
    ['prediction', t('Previsione misurabile e soglia', 'Measurable prediction and threshold')],
    ['control', t('Controllo più semplice', 'Simpler control')],
    ['falsifier', t('Cosa la smentirebbe', 'What would refute it')],
    ['change', t('Cosa distingue questa revisione', 'What changed in this revision')],
  ]
  function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (Object.values(data).some((s) => !s.trim()) || !onSave({ ...data, parent: source.id ?? null }))
      setError(true)
  }
  return (
    <form className="hmPanel hpEditor" onSubmit={submit}>
      <h2>
        <GitBranch />
        {source.id ? t('Raffina', 'Refine') + ' · ' + source.id : t('Nuova idea', 'New idea')}
      </h2>
      <div className="hpFields">
        {fields.map(([id, text]) =>
          !source.id && id === 'change' ? null : (
            <label key={id}>
              {text}
              <textarea
                required
                maxLength={id === 'title' ? 80 : 1400}
                name={id}
                defaultValue={id === 'change' ? '' : source[id]}
              />
            </label>
          ),
        )}
        <label>
          {t('Obiettivo', 'Goal')}
          <select name="goal" defaultValue={source.goal ?? 'quality'}>
            <option value="quality">{t('Correttezza', 'Quality')}</option>
            <option value="speed">{t('Efficienza', 'Efficiency')}</option>
            <option value="exact">{t('Accelerazione esatta', 'Exact acceleration')}</option>
          </select>
        </label>
        <label>
          {t('Requisito', 'Requirement')}
          <select name="needs" defaultValue={source.needs ?? 'prefix'}>
            {[
              ['prefix', t('Tracce', 'Traces')],
              ['weights', t('Pesi', 'Weights')],
              ['layers', t('Stati intermedi', 'Hidden states')],
              ['runtime', t('Motore', 'Engine')],
            ].map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Riferimento', 'Reference')}
          <select name="reference" defaultValue={source.reference ?? 'Original'}>
            {Object.entries(options).map(([k, n]) => (
              <option value={k} key={k}>
                {k} · {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Destinazione', 'Target')}
          <select name="target" defaultValue={source.target ?? 'gpqa'}>
            <option value="gpqa">GPQA</option>
            <option value="terminal">Math</option>
            <option value="deepswe">DeepSWE</option>
            <option value="nl2repo">NL2Repo</option>
          </select>
        </label>
      </div>
      <div className="hmLine">
        <small>{t('Solo in questo browser. Nessun avvio.', 'Local to this browser. No run starts.')}</small>
        <button type="button" className="hmBtn" onClick={onClose}>
          {t('Annulla', 'Cancel')}
        </button>
        <button className="primary">{t('Salva revisione', 'Save revision')}</button>
      </div>
      {error && (
        <p role="alert">
          {t('Controlla i campi e lo spazio locale.', 'Check all fields and local storage.')}
        </p>
      )}
    </form>
  )
}

function Screening({ t, names, link, selected }) {
  const [items, set] = useState(read)
  const [source, edit] = useState(null)
  const [revision, select] = useState(selected ?? items?.at(-1)?.id)
  const item = items?.find((i) => i.id === revision)
  const start = (value) => {
    edit(value)
    document.getElementById('intake')?.scrollIntoView()
  }
  const write = (data) => {
    try {
      const latest = read()
      if (!latest) return false
      const next = {
        ...data,
        id: 'D' + String(latest.length + 1).padStart(3, '0'),
        created: new Date().toISOString(),
        stage: 'proposal',
      }
      const all = [...latest, next]
      localStorage.setItem(key, JSON.stringify(all))
      set(all)
      select(next.id)
      edit(null)
      return true
    } catch {
      return false
    }
  }
  return (
    <div id="intake">
      <div className="hmLine hpActions">
        <h2>
          <Radar />
          {t('Proposte', 'Proposals')} · {proposals.length}{' '}
          <span>
            + {items?.length ?? 0} {t('locali', 'local')}
          </span>
        </h2>
        <button className="primary" onClick={() => start({})}>
          <Plus />
          {t('Nuova idea', 'New idea')}
        </button>
      </div>
      {source && (
        <Editor
          key={source.id ?? 'new'}
          t={t}
          source={source}
          options={names}
          onSave={write}
          onClose={() => edit(null)}
        />
      )}
      {!items && <p role="alert">{t('Registro locale non disponibile', 'Local register unavailable')}</p>}
      {item && !source && (
        <section className="hmPanel hpRevision">
          <div className="hmLine">
            <select
              aria-label={t('Revisioni', 'Revisions')}
              value={item.id}
              onChange={(e) => select(e.target.value)}
            >
              {items.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.title}
                </option>
              ))}
            </select>
            <span>
              {item.parent && item.parent + ' → '}
              {item.id} · {t('Da verificare', 'Awaiting screening')}
            </span>
          </div>
          <p>{item.mechanism}</p>
          <p>{item.prediction}</p>
          <p>
            {t('Controllo', 'Control')} · {item.control}
          </p>
          <p>
            {t('Criterio di rifiuto', 'Falsifier')} · {item.falsifier}
          </p>
          {item.change && <p>{item.change}</p>}
          <div className="hmLine">
            <a className="hmBtn" href={labLink(item.id, t('it', 'en'))}>
              <FlaskConical /> {t('Apri nel Lab', 'Open in Lab')}
            </a>
            <button className="hmBtn" onClick={() => start(item)}>
              <GitBranch />
              {t('Raffina', 'Refine')}
            </button>
            <button className="hmBtn" onClick={() => saveJSON('qwentum-plan', blueprint(items))}>
              <Download />
              {t('Bozza del piano', 'Draft plan')}
            </button>
            <button
              className="hmBtn"
              onClick={() => saveJSON('qwentum-proposals', { version: 1, proposals: items })}
            >
              <Download />
              {t('Esporta registro', 'Export register')}
            </button>
          </div>
        </section>
      )}
      <div className="lg hs">
        <ProposalExplorer
          t={t}
          refine={(p) =>
            start({
              id: p.id,
              title: t(...p.title),
              needs: p.needs,
              mechanism: t(...p.how),
              falsifier: t(...p.test),
              goal: p.goal ?? 'exact',
              prediction: p.prediction && t(...p.prediction),
              control: p.control && t(...p.control),
              reference: p.reference,
            })
          }
        />
      </div>
      <a className="hmNow" href={link('review')}>
        {t('Apri selezione', 'Open qualification')}
        <ArrowUpRight />
      </a>
    </div>
  )
}

function Review({ t, names, short, long, fmt }) {
  const [index, choose] = useState(1)
  const panel = index ? long : short
  const [ref, set] = useState('Original')
  const baseline = panel.arms.some((a) => a.name === ref && a.rows.every(Boolean)) ? ref : 'Original'
  const rows = historical(panel, baseline)
  const paired = panel.arms.filter((a) => a.name !== baseline && a.rows.every(Boolean))
  const reference = panel.arms.find((a) => a.name === baseline)
  const gains = panel.ids.filter(
    (_, i) =>
      reference?.rows[i] &&
      reference.rows[i].status !== 'correct' &&
      paired.some((a) => a.rows[i].status === 'correct'),
  )
  const fixes = gains.filter((q) => reference.rows[panel.ids.indexOf(q)].status === 'wrong')
  const metrics = [
    t('Versione', 'Version'),
    t('Correzioni', 'Fixes'),
    t('Recuperi', 'Recovered'),
    t('Perse', 'Lost'),
    t('Δ Errate', 'Δ Wrong'),
    t('Δ Formato', 'Δ Invalid'),
    t('Δ Limite', 'Δ Limit'),
    t('Δ Token', 'Δ Tokens'),
    t('Δ Tempo', 'Δ Time'),
  ]
  const pct = (v) => (v == null ? '—' : fmt(-v, 1) + '%')
  return (
    <>
      <Campaign t={t} />
      <div className="hmPanel">
        <div className="hmLine">
          <h2>
            <FlaskConical />
            {t('Verifica storica', 'Historical comparison')}
          </h2>
          <div className="hmPills">
            <button aria-pressed={!index} onClick={() => choose(0)}>
              {t('Breve', 'Short')}
            </button>
            <button aria-pressed={!!index} onClick={() => choose(1)}>
              {t('Esteso', 'Long')}
            </button>
            <select
              value={baseline}
              aria-label={t('Riferimento', 'Reference')}
              onChange={(e) => set(e.target.value)}
            >
              {panel.arms
                .filter((a) => a.rows.every(Boolean))
                .map((a) => (
                  <option key={a.name} value={a.name}>
                    vs {a.name}
                  </option>
                ))}
            </select>
          </div>
        </div>
        <div className="hmEst">
          {t(
            'Domande migliorate da almeno una versione completa',
            'Questions improved by at least one complete version',
          )}{' '}
          · {gains.length}/{panel.n} · {fixes.length} {t('correzioni', 'fixes')} ·{' '}
          {gains.length - fixes.length} {t('recuperi', 'recoveries')}
          {gains.length > 0 && ' · ' + gains.map((q) => 'E' + q).join(' ')}
        </div>
        <p className="hpNote">
          {t(
            'Una correzione risolve un errore esplicito. Un recupero risolve una prova interrotta o non valida. Tempi nascosti se le pause differiscono. Questi risultati guidano la ricerca e non autorizzano il passaggio alle prove finali.',
            'Fixes correct a wrong answer. Recoveries resolve unfinished or invalid trials. Time is hidden for mismatched pacing. Historical data guides research and cannot qualify a finalist.',
          )}
        </p>
        <div className="hmRanking">
          <div className="hmScroll">
            <table>
              <thead>
                <tr>
                  {metrics.map((m) => (
                    <th key={m}>{m}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <th>
                      {r.id} · {names[r.id]}
                    </th>
                    {r.reason === 'incomplete' ? (
                      <td colSpan="8">{t('Incompleto', 'Incomplete')}</td>
                    ) : (
                      <>
                        <td className={r.fixes ? 'hmGood' : ''}>{r.fixes}</td>
                        <td>{r.gains - r.fixes}</td>
                        <td className={r.lost ? 'hmBad' : ''}>{r.lost}</td>
                        <td>{r.wrong}</td>
                        <td>{r.invalid}</td>
                        <td>{r.unfinished}</td>
                        <td>{pct(r.tokens)}</td>
                        <td>{r.reason === 'pacing' ? '—' : pct(r.time)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="hmPanel">
        <div className="hmLine">
          <h2>
            <GitBranch />
            {t('Prove misurate', 'Measured trials')} · {report.results.length}
          </h2>
          <a href={'#ultima/hypotheses/screen' + t('/it', '/en')}>
            {t('Criteri e confronti', 'Rules and comparisons')}
            <ArrowUpRight />
          </a>
        </div>
        <p className="hpNote">
          {t(
            'Le proposte richiedono un esperimento ripetuto e controllato su domande inedite. La scelta dei candidati avviene separatamente per ogni benchmark.',
            'Proposals require a controlled, repeated test on fresh questions. Each benchmark has its own admission decision.',
          )}
        </p>
      </div>
    </>
  )
}

export default function Pipeline({ lang: { t, fmt }, page, link, names, short, long, resources, selected }) {
  return (
    <>
      <div className="hmHeading">
        <div>
          <div className="hmKicker">QWENTUM / HOME</div>
          <h1>{page === 'screen' ? 'Screening' : t('Selezione', 'Qualification')}</h1>
        </div>
        <a className="hmBtn" href={'#ultima/hypotheses' + t('/it', '/en')}>
          {t('Tutte le ipotesi', 'All hypotheses')}
          <ArrowUpRight />
        </a>
      </div>
      {resources}
      <ol className="hpSteps">
        {[
          t('Proposta', 'Proposal'),
          'Screening',
          t('Esplorazione', 'Discovery'),
          t('Conferma', 'Validation'),
          t('Replica', 'Repeat'),
          t('Prove finali', 'Transfer'),
        ].map((s, i) => (
          <li className={(page === 'screen' ? i < 2 : i >= 2 && i < 5) ? 'current' : ''} key={s}>
            <small>0{i + 1}</small>
            {s}
          </li>
        ))}
      </ol>
      {page === 'screen' ? (
        <Screening t={t} names={names} link={link} selected={selected} />
      ) : (
        <Review t={t} fmt={fmt} names={names} short={short} long={long} />
      )}
    </>
  )
}
