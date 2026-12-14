import { useState } from 'react'
import report from '../research/screen/answer-stability-v1.json'

function Scores({ values, t, fmt }) {
  return (
    <div className="hrBars" aria-live="polite">
      {values.map(([label, score, n]) => (
        <div key={label}>
          <div className="fwLine">
            <span>{label}</span>
            <b>{n ? score + '/' + n + ' · ' + fmt((score * 100) / n, 1) + '%' : '—'}</b>
          </div>
          <div className="stScale" title={t('Metà dei confronti', 'Half the comparisons')}>
            <i style={{ width: (n ? (100 * score) / n : 0) + '%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Pairs({ t, fmt }) {
  const [method, choose] = useState('sameWinner')
  const options = [
    ['sameWinner', t('Stessa prima scelta', 'Same winner')],
    ['samePair', t('Stesse prime due', 'Same top two')],
  ]
  const { diamond, main } = report.off
  const values = [diamond, main].map((set, i) => {
    const s = set.matched[method]
    return [i ? 'Main' : 'Diamond', s.stability, s.pairs]
  })
  return (
    <>
      <section className="fwPanel">
        <h2>{t('La risposta corretta si sposta meno?', 'Does the correct choice move less?')}</h2>
        <p>
          {t(
            'Ogni coppia contiene una risposta corretta e una errata su domande diverse. La probabilità della prima scelta differisce di al massimo due punti percentuali.',
            'Each pair has a correct and a wrong answer to different questions. Top-choice probabilities differ by at most two percentage points.',
          )}
        </p>
        <div className="fwPills hrPick">
          {options.map(([k, label]) => (
            <button key={k} aria-pressed={method === k} onClick={() => choose(k)}>
              {label}
            </button>
          ))}
        </div>
        <Scores values={values} t={t} fmt={fmt} />
        <p className="hrNote">
          {t(
            'La linea segna il 50%. Le barre contano le coppie in cui la risposta corretta è più stabile dopo la modifica a 294°. Ogni filtro ricostruisce le coppie.',
            'The line marks 50%. Bars count pairs where the correct answer is steadier under the 294° edit. Each filter rematches the questions.',
          )}
        </p>
      </section>
      <aside className="fwPanel">
        <h2>GPQA · {diamond.n + main.n} · Reasoning off</h2>
        <p>
          {t(
            'La tendenza si perde quando coincidono anche le seconde scelte. Entrambe le prove usano letture già registrate. In produzione ripetere la modifica costerebbe una seconda esecuzione.',
            'The trend disappears when runner-ups also match. Both tests reuse recorded scores. Measuring the edit in production would require a second pass.',
          )}
        </p>
        <div className="fwInsight">
          <h3>Reasoning High · H36</h3>
          <p>
            {t(
              'Prima della chiusura, il minore movimento fra due finestre individua la risposta corretta in 4/12 confronti in Breve e 24/52 in Esteso. Qui le domande si ripetono e manca la sicurezza finale.',
              'Before closing, smaller movement between windows favors the correct answer in 4/12 Short comparisons and 24/52 Long comparisons. Questions recur here and final confidence is unavailable.',
            )}
          </p>
        </div>
      </aside>
    </>
  )
}

function Motion({ t, fmt }) {
  const [omit, choose] = useState(false)
  const groups = report.groups.filter((g) => g.all.pairs && (!omit || g.id !== 'dev-1'))
  const sum = (k) => groups.reduce((s, g) => s + g.all[k], 0)
  const values = [
    ['recent', t('Ultima finestra', 'Recent window')],
    ['stability', t('Stabilità', 'Stability')],
    ['gap', t('Margine finale', 'Final margin')],
    ['direction', t('Direzione', 'Direction')],
  ].map(([k, label]) => [label, sum(k), sum('pairs')])
  return (
    <>
      <section className="fwPanel">
        <h2>{t('La direzione anticipa la scelta corretta?', 'Does direction identify a correct choice?')}</h2>
        <p>
          {t(
            'Confrontiamo due momenti della stessa domanda, uno corretto e uno errato alla chiusura forzata. Ogni barra conta quante volte il segnale favorisce il momento corretto.',
            'Compare two checkpoints on the same question, one correct and one wrong after a forced close. Each bar counts how often the signal favors the correct moment.',
          )}
        </p>
        <div className="fwPills hrPick">
          <button aria-pressed={!omit} onClick={() => choose(false)}>
            {t('Tutti i confronti', 'All comparisons')}
          </button>
          <button aria-pressed={omit} onClick={() => choose(true)}>
            {t('Senza D1', 'Without D1')}
          </button>
        </div>
        <Scores values={values} t={t} fmt={fmt} />
        <p className="hrNote">
          {t('Domande informative', 'Informative questions')} ·{' '}
          {groups.map((g) => g.id.replace('dev-', 'D')).join(' · ')} ·{' '}
          {t('La linea segna il 50%.', 'The line marks 50%.')}
        </p>
      </section>
      <aside className="fwPanel">
        <h2>{t('Prova senza il secondo finale', 'Hide the final runner-up')}</h2>
        <p>
          {t(
            'La direzione usa le due lettere finali per definire un asse. Togliamo la seconda e proviamo a ritrovare il rivale storico su tutti i 24 prefissi.',
            'Direction uses both final letters to define an axis. Remove the runner-up and try to recover the historical rival on all 24 prefixes.',
          )}
        </p>
        <div className="fwReadouts">
          {[
            ['candidate', t('Direzione', 'Direction')],
            ['nativeCandidate', t('Media nativa', 'Native mean')],
          ].map(([key, title]) => (
            <div key={key} className="fwPair">
              <span>{title}</span>
              <b>{report.groups.reduce((s, g) => s + g.direct[key], 0)}/24</b>
            </div>
          ))}
        </div>
        <div className="fwInsight">
          <h3>{t('Sei domande, quattro istanti', 'Six questions, four checkpoints')}</h3>
          <p>
            {t(
              'I 24 prefissi provengono dalle stesse sei domande. Solo tre mostrano sia successi sia errori. Nessun nuovo punteggio GPQA.',
              'The 24 prefixes come from six questions. Only three show both successes and errors. No new GPQA score.',
            )}
          </p>
        </div>
      </aside>
    </>
  )
}
function Residual({ t, fmt }) {
  const [omit, choose] = useState(false)
  const groups = report.groups.filter((g) => !omit || g.id !== 'dev-1')
  const n = groups.reduce((s, g) => s + g.n, 0)
  const values = [
    ['prior', t('Media delle altre domande', 'Other questions’ mean')],
    ['scores', t('Soli punteggi', 'Scores alone')],
    ['shift', t('Obiettivi ruotati', 'Rotated targets')],
    ['null', t('Punteggi e residuo', 'Scores plus residual')],
  ].map(([k, label]) => [label, groups.reduce((s, g) => s + g.residual[k].matches, 0), n])
  const shuffled =
    groups.reduce((sum, g) => sum + g.residual.controlHistogram.reduce((s, v, i) => s + i * v, 0), 0) / 44
  return (
    <>
      <section className="fwPanel">
        <h2>{t('Rivale storico ritrovato', 'Historical rival recovered')}</h2>
        <p>
          {t(
            'Quattro istanti per domanda. Ogni previsione usa pesi calibrati sulle altre cinque domande. La risposta finale serve solo a escludere una lettera.',
            'Four checkpoints per question. Each readout is fitted on the other five questions. The endpoint winner only excludes one letter.',
          )}
        </p>
        <div className="fwPills hrPick">
          <button aria-pressed={!omit} onClick={() => choose(false)}>
            {t('Sei domande', 'Six questions')}
          </button>
          <button aria-pressed={omit} onClick={() => choose(true)}>
            {t('Senza D1', 'Without D1')}
          </button>
        </div>
        <Scores values={values} t={t} fmt={fmt} />
        <p className="hrNote">
          {t(
            'Sono accordi con il rivale storico. La linea indica metà dei casi. Il filtro nasconde D1 senza ricalibrare i pesi.',
            'These are matches with the historical rival. The line marks half the cases. The filter excludes D1 from scoring without refitting.',
          )}
        </p>
      </section>
      <aside className="fwPanel">
        <h2>{t('Ciò che le quattro lettere nascondono', 'What four letters hide')}</h2>
        <div className="fwReadouts">
          <div className="fwPair">
            <span>{t('Direzioni visibili', 'Visible directions')}</span>
            <b>3</b>
          </div>
          <div className="fwPair">
            <span>{t('Direzioni residue', 'Residual directions')}</span>
            <b>{fmt(2045, 0)}</b>
          </div>
        </div>
        <p>
          {t(
            'Nel residuo lo stato può muoversi senza cambiare le probabilità relative A–D. Il solo vantaggio nel recupero viene da D1.',
            'The state can move in the residual space while relative A–D probabilities stay unchanged. Only D1 contributes a net recovery gain.',
          )}
        </p>
        <div className="fwInsight">
          <h3>{t('Controllo su 44 permutazioni', '44-permutation control')}</h3>
          <p>
            {t(
              'Scambiando gli obiettivi tra domande senza lasciarne nessuno al suo posto, il recupero medio è',
              'After swapping targets across questions with no fixed points, average recovery is',
            )}{' '}
            {fmt(shuffled, 2)}/{n}.
          </p>
        </div>
      </aside>
    </>
  )
}

export default function StabilityLab(props) {
  if (props.id === 'P111') return <Residual {...props} />
  return props.id === 'P109' ? <Pairs {...props} /> : <Motion {...props} />
}
