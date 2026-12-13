import pairs from '../benchmark/h33-pairs-short.json'
import { decoders } from './h33Lane.js'
import { hint } from './UltimaTips.jsx'
import './h33.css'

export default function H33Panel({ panel, t, fmt, open = false }) {
  const block = panel?.decoder
  if (!block) return null
  const anchor = panel.arms.find((a) => a.name === 'H16.3').rows
  const n = block.arms[0].rows.filter(Boolean).length
  const eligible = block.arms[0].rows.filter((r) => r?.eligible).length
  const screen =
    block.status === 'complete' &&
    block.name === 'short' &&
    block.anchor === pairs.anchor &&
    n === pairs.ids.length &&
    block.ids.every((id, i) => id === pairs.ids[i])
      ? pairs.counts
      : null
  const live = block.status === 'running'
  const replay = block.phase === 'replay'
  const delta = (x, decimals = 0) => (x > 0 ? '+' : '') + fmt(x, decimals)
  return (
    <details className="decoderBlock" open={open || live}>
      <summary>
        <strong>H33 · {t('Memoria delle alternative', 'Alternative memory')}</strong>
        <span>
          {live && replay
            ? t('Replay verificati', 'Matched replays')
            : t('Domande valutate', 'Questions graded')}{' '}
          {live && replay ? (block.replayed ?? 0) : n}/{panel.n}
        </span>
        <span>
          {n * decoders.length}/{panel.n * decoders.length} {t('valutazioni', 'decisions')}
        </span>
      </summary>
      <p>
        {t(
          'Un replay di H16.3 per domanda, cinque strategie. Ogni strategia paga le proprie verifiche. Le risposte senza formato valido o senza 128 token residui restano invariate.',
          'One H16.3 replay per question, five policies. Each pays for its own checks. Invalid answers and runs with fewer than 128 tokens left keep their initial outcome.',
        )}
      </p>
      {screen && (
        <div className="memoryFlow">
          <div>
            {t('Soluzione tra le due finaliste', 'Correct in final pair')}{' '}
            <b>
              {screen.finalPair}/{screen.eligible}
            </b>
          </div>
          <div>
            {t('Soluzione tra finale e rivale storica', 'Correct in memory pair')}{' '}
            <b>
              {screen.memoryPair}/{screen.eligible}
            </b>
          </div>
          <div>
            {t('Risposte cambiate da H33.1', 'H33.1 switches')}{' '}
            <b>
              {screen.switched}/{screen.eligible}
            </b>
          </div>
          <div>
            {t('Errori espliciti corretti', 'Explicit errors fixed')} <b>{screen.explicitFix}</b>
          </div>
        </div>
      )}
      <div className="tableBox">
        <table>
          <thead>
            <tr>
              {[
                t('Versione', 'Version'),
                t('Corrette', 'Correct'),
                t('Guadagni', 'Gains'),
                t('Perdite', 'Losses'),
                t('Risposte cambiate', 'Changed answers'),
                t('Token extra', 'Extra tokens'),
                t('Input extra', 'Extra input'),
                t('Δ attivo', 'Δ active'),
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.arms.map((a) => {
              const pairs = a.rows.flatMap((r, i) => (r ? [[r, anchor[i]]] : []))
              const sum = (f) => (n ? pairs.reduce((s, [r, b]) => s + Number(f(r, b)), 0) : '—')
              const correct = (r) => r.status === 'correct'
              return (
                <tr key={a.name}>
                  <th>
                    <a
                      {...hint(t, a.name, a.name, false)}
                      href={'#ultima/hypotheses/' + a.name + t('/it', '/en')}
                    >
                      {a.name}
                    </a>
                  </th>
                  <td>{n ? sum(correct) + '/' + n : '—'}</td>
                  <td>{sum((r, b) => correct(r) && !correct(b))}</td>
                  <td>{sum((r, b) => !correct(r) && correct(b))}</td>
                  <td>{sum((r, b) => r.choice !== b.choice)}</td>
                  <td>{sum((r) => r.extraTokens)}</td>
                  <td>{sum((r) => r.extraInput)}</td>
                  <td>{n ? delta(sum((r, b) => r.ms - b.ms) / 1000, 1) + ' s' : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          'Totali rispetto a H16.3 sulle domande valutate. Tempo attivo misurato, inclusa la rilettura. Domande idonee alla verifica',
          'Totals vs H16.3 on graded questions. Active time includes repeated prefill. Questions eligible for checks',
        )}{' '}
        · {eligible}/{n || '—'}
      </p>
    </details>
  )
}
