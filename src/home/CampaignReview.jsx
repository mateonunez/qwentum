import { useState } from 'react'
import { Download, ShieldCheck, Upload } from 'lucide-react'
import { sealCampaign, scoreCampaign } from './campaign.js'
import { transferNames } from '../transfer.js'

export function saveJSON(file, data) {
  const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = u
  a.download = file + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 5000)
}

export function blueprint(items) {
  const panel = (cap) => ({ cap, protocol: '', questions: [] })
  return {
    version: 2,
    id: '',
    exposed: [],
    panels: { short: panel(1024), long: panel(4096) },
    claims: items.map((item) => ({
      source: item.parent ?? item.id,
      revision: item.id,
      parents: item.parent ? [item.parent] : [],
      title: item.title,
      prediction: item.prediction,
      falsifier: item.falsifier,
      controlDescription: item.control,
      mechanism: item.mechanism,
      targets: item.target === 'gpqa' ? ['terminal', 'deepswe', 'nl2repo'] : [item.target],
      openEnded: false,
      screen: '',
      discovery: '',
      environment: '',
      plan: {
        version: 1,
        cost: 'native',
        split: 'fresh',
        id: item.id,
        goal: item.goal,
        family: item.needs === 'weights' ? 'weights' : 'other',
        ablation: item.needs === 'weights' ? 'matched-edit' : '',
        reference: item.reference,
        control: '',
        implementation: '',
        fit: [],
        supported: false,
        setupMs: 0,
      },
    })),
  }
}

function emptyEvidence(campaign, seal) {
  return {
    seal,
    trials: campaign.claims.map((c) => {
      const run = (lane) => ({
        cost: 'native',
        split: 'fresh',
        environment: c.environment,
        implementation: c.plan.implementation,
        protocol: campaign.panels[lane].protocol,
        receipt: '',
        repeatReceipt: '',
        setupMs: null,
        rows: [],
        replication: [],
      })
      return { id: c.plan.id, short: run('short'), long: run('long') }
    }),
  }
}

export default function Campaign({ t, guard }) {
  const [locked, set] = useState(null)
  const [measured, show] = useState(null)
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const [decisions, review] = useState({})
  const [outputId, select] = useState('')
  async function load(e, results) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    warn('')
    wait(true)
    show(null)
    review({})
    select('')
    try {
      if (!results) set(null)
      if (file.size > 64 * 1024 * 1024) throw Error('64 MiB')
      const input = JSON.parse(await file.text())
      if (results) show(await scoreCampaign(locked.plan, input))
      else {
        const seal = await sealCampaign(input)
        guard?.(input)
        set({ plan: input, seal })
      }
    } catch (err) {
      const hints = guard && {
        exposure: t(
          'Usa gruppi nuovi e separati. Elenca E1–E96 e ogni esempio già visto.',
          'Use fresh, disjoint panels. List E1–E96 and every previously exposed item.',
        ),
        coverage: t(
          'Aumenta le domande in entrambi i gruppi per coprire tutta la selezione.',
          'Include enough questions in both panels for the full selection.',
        ),
        budget: t(
          'Usa 1.024 token per Breve e 4.096 per Esteso.',
          'Use 1,024 tokens for Short and 4,096 for Long.',
        ),
        implementation: t(
          'Verifica supporto del motore, meccanismo e controllo.',
          'Check runtime support, mechanism and control.',
        ),
      }
      warn(
        hints?.[err.message] ??
          t('Controlla il file e i campi obbligatori.', 'Check file and required fields.') +
            ' ' +
            (err instanceof SyntaxError ? 'JSON' : err instanceof TypeError ? '' : err.message),
      )
    } finally {
      wait(false)
    }
  }
  function upload(results) {
    return (
      <label className="hmBtn hpImport">
        <Upload />
        {results ? t('Importa prove e replica', 'Import trials and repeat') : t('Apri piano', 'Open plan')}
        <input type="file" accept=".json" disabled={busy} onChange={(e) => load(e, results)} />
      </label>
    )
  }
  const picked = measured?.results.find((r) => r.id === outputId)
  const statuses = {
    review: t('In revisione', 'In review'),
    uncertain: t('Dati insufficienti', 'Insufficient evidence'),
    incomplete: t('Incompleto', 'Incomplete'),
    rerun: t('Replica necessaria', 'Repeat required'),
    lost: t('Corrette perse', 'Lost correct answers'),
    time: t('Tempo', 'Time'),
    runtime: t('Motore incompatibile', 'Unsupported runtime'),
    tokens: t('Token', 'Tokens'),
    small: t('Campione ridotto', 'Small sample'),
    control: t('Controllo', 'Control'),
    single: t('Un solo caso', 'Single case'),
    mixed: t('Esiti misti', 'Mixed'),
    fixes: t('Poche correzioni', 'Too few fixes'),
    early: t('Chiusura prematura', 'Early errors'),
    errors: t('Errori', 'Errors'),
    sequence: t('Sequenza diversa', 'Changed sequence'),
    retained: t('Tempo sulle corrette', 'Retained cost'),
    payback: t('Costo iniziale', 'Setup cost'),
    prefix: t('Sequenza parziale', 'Partial stream'),
  }
  return (
    <section className="hmPanel hpCampaign">
      <div className="hmLine">
        <h2>
          <ShieldCheck />
          {t('Conferma e replica', 'Validation and repeat')}
        </h2>
        <span>{t('Fino a 300 candidati · solo locale', 'Up to 300 candidates · local only')}</span>
      </div>
      <p className="hpNote">
        {t(
          'Apri il piano completo prima di misurare. Conserva la sua impronta e importa le prove abbinate sui due budget. Le ricevute vanno verificate separatamente.',
          'Open the full plan before measurement. Retain its digest and import paired evidence for both budgets. Verify the supplied receipts separately.',
        )}
      </p>
      <div className="hpActionsRow">
        {upload(false)}
        {locked && (
          <>
            <button
              className="hmBtn"
              onClick={() => saveJSON(locked.plan.id + '-template', emptyEvidence(locked.plan, locked.seal))}
            >
              <Download />
              {t('Modello prove', 'Trial template')}
            </button>
            {upload(true)}
          </>
        )}
        {measured && (
          <button
            className="hmBtn"
            onClick={() => saveJSON(measured.id + '-review', { ...measured, decisions })}
          >
            <Download />
            {t('Esporta revisione', 'Export review')}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {locked && (
        <p className="hmEst">
          {locked.plan.id} · {locked.plan.claims.length} · SHA-256 {locked.seal}
        </p>
      )}
      {measured && (
        <>
          <div className="hmScroll hmRanking">
            <table>
              <thead>
                <tr>
                  <th>{t('Versione', 'Version')}</th>
                  <th>{t('Obiettivo', 'Goal')}</th>
                  <th>Holm p</th>
                  <th>{t('Esito', 'Outcome')}</th>
                </tr>
              </thead>
              <tbody>
                {measured.results.map((r) => (
                  <tr key={r.id}>
                    <th>
                      <button onClick={() => select(r.id)}>
                        {r.id} · {r.source} → {r.revision}
                      </button>
                    </th>
                    <td>{r.goal}</td>
                    <td>{r.adjusted.toPrecision(3)}</td>
                    <td>{statuses[r.reason] ?? r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {picked && (
            <div className="hpReview" key={picked.id}>
              <h3>{picked.id}</h3>
              {picked.tests.map((test) => (
                <p key={test.lane}>
                  {test.lane} · {test.first.main.n} {t('domande', 'questions')} · {t('Correzioni', 'Fixes')}{' '}
                  {test.first.main.fixes} / {test.repeat.main.fixes} · {t('Perse', 'Lost')}{' '}
                  {test.first.main.lost} / {test.repeat.main.lost}
                </p>
              ))}
              {picked.review.length === 0 ? (
                <p>{t('Nessuna candidatura alle prove finali.', 'No transfer eligibility.')}</p>
              ) : (
                picked.review.map((s) => (
                  <label key={s}>
                    {transferNames[s]}{' '}
                    <select
                      value={decisions[picked.id + '-' + s] ?? ''}
                      onChange={(e) => review({ ...decisions, [picked.id + '-' + s]: e.target.value })}
                    >
                      <option value="">{t('Da decidere', 'Undecided')}</option>
                      <option value="shortlist">{t('Seleziona per il confronto', 'Shortlist')}</option>
                      <option value="defer">{t('Rinvia', 'Defer')}</option>
                    </select>
                  </label>
                ))
              )}
            </div>
          )}
          <p className="hpNote">
            {t(
              'Seleziona una riga per la revisione. Esporta le decisioni prima di uscire. Nessun avvio automatico.',
              'Select a row to review. Export decisions before leaving. No automatic launch.',
            )}
          </p>
        </>
      )}
    </section>
  )
}
