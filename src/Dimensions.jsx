import H5Probe from './H5Probe'
import H5Geometry from './H5Geometry'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import results from '../benchmark/dimensions.json'
import useReport from './useReport'
import { compareQuestions } from './confirmationStats'
import { Cases, locale } from './Confirmation'

export default function Dimensions({ english }) {
  const lang = locale(english)
  const { t, fmt } = lang
  const [period, choose] = useState(315)
  const [info, failed] = useReport('/dimension-fit.json', 5000)
  const [run, runFailed] = useReport('/dimension-test.json', 5000)
  const comparison = run?.arms.length ? compareQuestions(run) : null
  const counts = [2, 3].map((n) => {
    const rows = results.filter((r) => r.dimension === n && Number.isFinite(r.period))
    return new Set(rows.map((r) => r.hash)).size + '/' + rows.length
  })
  const variants = results.filter((d) => d.dimension === 3)
  const selected = variants.find((d) => d.period === period)
  const mirror = t('Specchio', 'Mirror')
  const name = (p) => (p === null ? t('Norma minima', 'Minimum norm') : p === 'mirror' ? mirror : p)
  const signed = (n) => (n < 0 ? '−' : '+') + fmt(Math.abs(n))
  lang.names = [lang.names[0], '3D · 315', '3D · ' + mirror, '2048 · 315', '2048 · ' + mirror].slice(
    0,
    run?.arms.length,
  )
  const error = failed || runFailed || info?.status === 'interrupted' || run?.status === 'interrupted'
  return (
    <div className="benchmark confirmation cfSelective">
      <div className="headline">
        <div>
          <h1>
            {t('H5 · Cosa cambia con una terza direzione?', 'H5 · What changes with a third direction?')}
          </h1>
          <p>
            {t(
              'Due vincoli su Diamond 66. La chiusura deve perdere un punto all’inizio e guadagnarne due alla fine.',
              'Two constraints on Diamond 66. The stop score should drop one point at the start and rise two points at the end.',
            )}
          </p>
        </div>
        <a className="link" href={'#archivio/confirmation' + (english ? '/en' : '/it')}>
          {t('Torna alla conferma', 'Back to confirmation')}
        </a>
      </div>
      <H5Probe lang={lang} />
      <section className="panel">
        <h2>{t('Sei periodi, quante righe Q8 distinte?', 'Six periods. How many distinct Q8 rows?')}</h2>
        <p>
          {t(
            'C chiude il ragionamento, O lo apre ed E termina il messaggio. Con E resta un grado di libertà. Cambia periodo e confronta i pesi.',
            'C closes reasoning, O opens it and E ends the message. E leaves one free parameter. Change the period to compare weights.',
          )}
        </p>
        <div className="categories">
          {variants.map((d) => (
            <button
              key={String(d.period)}
              aria-pressed={period === d.period}
              onClick={() => choose(d.period)}
            >
              {name(d.period)}
            </button>
          ))}
        </div>
        <div className="tableBox">
          <table>
            <thead>
              <tr>
                {[t('Direzioni', 'Directions'), t('Righe', 'Rows'), 'C', 'O', 'E', 'SHA-256'].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[results[0], selected].map((r, i) => (
                <tr key={i}>
                  <th>{i ? 'C + O + E' : 'C + O'}</th>
                  <td>{counts[i]}</td>
                  <td>{fmt(r.coeff[0], 5)}</td>
                  <td>{fmt(r.coeff[1], 5)}</td>
                  <td>{i ? fmt(r.coeff[2], 5) : '—'}</td>
                  <td>{r.hash.slice(0, 8)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {t(
            'Previsione su Main 138, dal primo all’ultimo punto',
            'Main 138 projection, from first to last probe',
          )}{' '}
          · <code>{selected.main138.map(signed).join(' → ')}</code>
        </p>
        <p>
          {selected.changed} / 2048 {t('pesi modificati', 'weights changed')} · {selected.flips}/24{' '}
          {t('decisioni di chiusura cambiate prima di Q8', 'stop decisions changed before Q8')}
        </p>
      </section>
      <H5Geometry lang={lang} period={period} />
      <section className="panel">
        <div className="row">
          <h2>{t('315 contro il suo specchio', '315 against its mirror')}</h2>
          <code>
            {error
              ? t('Interrotto', 'Interrupted')
              : info?.status === 'paused'
                ? t('In pausa', 'Paused')
                : info?.status === 'queued'
                  ? t('In coda', 'Queued')
                  : (comparison?.count ?? 0) + '/12 · GPQA Extended'}
          </code>
        </div>
        <p>
          {t(
            'Lo specchio conserva i due vincoli e la norma della modifica prima di Q8. Confrontiamo le due direzioni sulle stesse dodici domande del pilota.',
            'The mirror preserves both constraints and the edit norm before Q8. We compare both directions on the same twelve pilot questions.',
          )}
        </p>
        {info?.dense && (
          <p>
            {info.dense.unavailable
              ? t(
                  'La sequenza completa non ha superato la verifica. Confronto limitato alle tre direzioni.',
                  'The full sequence could not be verified. Only the three-direction comparison is available.',
                )
              : t(
                  'Stato stimato a ogni token su Diamond 66. Verificate 687 posizioni.',
                  'Estimated the state at every token on Diamond 66. Checked 687 positions.',
                )}
          </p>
        )}
        {comparison && (
          <div className="tableBox">
            <table>
              <thead>
                <tr>
                  {[
                    t('Versione', 'Version'),
                    t('Corrette', 'Correct'),
                    t('Errate', 'Wrong'),
                    t('Perse', 'Lost'),
                    t('Token ragionamento', 'Reasoning tokens'),
                  ].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.stats.map((s, i) => (
                  <tr key={i}>
                    <th>{lang.names[i]}</th>
                    {[s.correct, s.wrong, s.losses, s.reasoning].map((v, j) => (
                      <td key={j}>{comparison.count ? fmt(v) : '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {comparison && <Cases scope="Dimensions" cases={comparison.cases} prefix="E" lang={lang} />}
      <details className="panel protocol">
        <summary>
          {t('Come costruiamo lo specchio', 'How the mirror works')}
          <ChevronDown />
        </summary>
        <p>
          {t(
            'Le soluzioni con tre direzioni stanno su una retta. Troviamo la modifica più corta che rispetta i vincoli. Poi riflettiamo il punto a 315 token rispetto a quel centro.',
            'The three-direction solutions lie on a line. Find the shortest edit satisfying both constraints. Then reflect the 315-token point through that center.',
          )}
        </p>
        <code>Δmirror = 2 Δmin − Δ315</code>
        <p>
          {t(
            'Il periodo deriva da un’analisi esplorativa su sei domande. Il cambio di segno può comparire anche senza una frequenza privilegiata.',
            'The period came from an exploratory analysis of six questions. The sign can change even without a privileged frequency.',
          )}
        </p>
        <a className="link" href={'#archivio/spectral' + (english ? '/en' : '/it')}>
          {t('Confronta le frequenze di H4', 'Compare H4 frequencies')} ↗
        </a>
      </details>
    </div>
  )
}
