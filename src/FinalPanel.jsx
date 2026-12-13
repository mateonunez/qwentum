import { pendingFamilies } from './finalGpqa.js'
import { hint } from './UltimaTips.jsx'
import './h33.css'

export default function FinalPanel({ panel, t, fmt }) {
  if (!panel?.final) return null
  const block = panel.final
  const base = panel.arms.find((a) => a.name === 'H16.3').rows
  const arms = [...panel.decoder.arms, ...block.arms]
  const graded = block.arms.reduce((n, a) => n + a.rows.filter(Boolean).length, 0)
  return (
    <>
      <details className="decoderBlock" open={block.status === 'running'}>
        <summary>
          <strong>{panel.focus ? 'H36 · H37' : 'H34.1 · H36 · H37'}</strong>
          <span>{t('Confronto con H16.3', 'Paired with H16.3')}</span>
          <span>
            {graded}/{block.n * block.arms.length} {t('valutazioni', 'evaluations')}
          </span>
        </summary>
        <p>
          {panel.focus ? t(
            'H37 modifica la riga di chiusura. H36 riusa la verifica di H33.1 solo in caso di ripetizione.',
            'H37 edits the closing row. H36 reuses the H33.1 check only on a repetition.',
          ) : t(
            'H34.1 legge le quattro opzioni dopo una chiusura forzata iniziale. Il controllo mantiene lo stesso ordine. H36 riusa la verifica di H33.1 solo se rileva una ripetizione. H37 genera con pesi statici.',
            'H34.1 reads four options after an initial forced stop. The control keeps the original order. H36 reuses H33.1 checks only on detected repetition. H37 generates with static weights.',
          )}
        </p>
        <div className="tableBox">
          <table>
            <thead>
              <tr>
                {[
                  t('Versione', 'Version'),
                  t('Corrette', 'Correct'),
                  t('Errata → corretta', 'Wrong → correct'),
                  t('Limite → corretta', 'Limit → correct'),
                  t('Perse', 'Lost'),
                  t('Formato', 'Format'),
                  t('Limite', 'Limit'),
                  t('Δ ragionamento', 'Δ reasoning'),
                  t('Δ token', 'Δ tokens'),
                  t('Δ attivo', 'Δ active'),
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {arms.map((a) => {
                const pairs = a.rows.flatMap((r, i) => (r ? [[r, base[i]]] : []))
                const sum = (f) => pairs.reduce((s, [r, b]) => s + Number(f(r, b)), 0)
                const ok = (r) => r.status === 'correct'
                const delta = (k) => sum((r, b) => r[k] - b[k])
                const signed = (n, d = 0) => (n > 0 ? '+' : '') + fmt(n, d)
                const values = [
                  sum(ok) + '/' + pairs.length,
                  sum((r, b) => ok(r) && b.status === 'wrong'),
                  sum((r, b) => ok(r) && b.status === 'unfinished'),
                  sum((r, b) => !ok(r) && ok(b)),
                  sum((r) => r.status === 'invalid'),
                  sum((r) => r.status === 'unfinished'),
                  signed(delta('reasoning')),
                  signed(delta('emitted')),
                  signed(delta('ms') / 1000, 1) + ' s',
                ]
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
                    {values.map((v, i) => (
                      <td key={i}>{pairs.length ? v : '—'}</td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p>
          {t(
            'Totali sulle sole coppie valutate. Una scelta dopo verifica può cambiare il voto. I risultati grezzi di H16.3 sono conservati.',
            'Totals on graded pairs only. A verified decision can change the grade. Original H16.3 results are preserved.',
          )}
        </p>
      </details>
      <details className="decoderBlock">
        <summary>
          <strong>{t('Fuori classifica', 'Outside the ranking')}</strong>
          <span>H20.1 · H35 · H34</span>
          <span>{t('Breve ed Esteso', 'Short and Long')}</span>
        </summary>
        {pendingFamilies(t).map((g) => (
          <p key={g.id}>
            <a href={'#ultima/hypotheses/' + g.id + t('/it', '/en')}>{g.id}</a> ·{' '}
            {g.id === 'H34' ? t('Controllo offline', 'Offline control') : t('In attesa', 'Pending')} ·{' '}
            {g.items[0][1]}
          </p>
        ))}
      </details>
    </>
  )
}
