import { ArrowUpRight, ChevronDown, FlaskConical } from 'lucide-react'
import plan from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import evidence from '../../benchmark/ud-future-screen-v1.json' with { type: 'json' }
import { futureLink, futureTrials } from '../../research/screen/futureProposals.js'
import { arm, suiteKind } from './benchWorkspace.js'
import { futurePairs } from './futurePairs.js'
import './udFuture.css'

const { historical, development } = evidence
const priorities = ['P112', 'P119', 'P106', 'P118', 'P116', 'P103', 'P111', 'P117']
  .filter(id => futureTrials.some(trial => trial.id === id))

export function futureHref(id, t) {
  return plan.afterClose[id] === 'keep'
    ? '#hypotheses/' + id + t('/it','/en') : futureLink(plan.family, t('it','en'))
}

function Selection({ t }) {
  const reasons = {
    P119: t('11 prove su Breve e 20 su Esteso. Ogni gruppo entra in classifica dopo aver verificato la scelta e la sequenza completa.',
      '11 Short and 20 Long trials. Each panel joins the ranking after checking the decision and the full sequence.'),
    P112: t('Due prove. Ripristiniamo il punteggio originale dopo la prima chiusura.',
      'Two tests. Restore the original close score after the first stop.'),
    P106: t('Solo osservazione. L’alternativa suggerita copre la soluzione insieme alla scelta originale?',
      'Observation only. Does the proposed alternative cover the solution together with the original choice?'),
    P118: t('Una risposta corretta persa. Richiedere due letture calme consecutive produce ' +
      development.consecutiveQuietExits + '/' + development.trajectories + ' uscite.',
      'One correct answer lost. Requiring two consecutive quiet reads triggers ' +
      development.consecutiveQuietExits + '/' + development.trajectories + ' exits.'),
    P116: t('Solo due domande informative su Compact. Servono almeno tre nello stesso gruppo.',
      'Only two informative Compact questions. At least three are needed on the same panel.'),
    P103: t('Nessuna delle sei chiusure regge escludendo la domanda dalla calibrazione completa.',
      'None of six stops survives a full refit excluding the question.'),
    P111: t('Il vantaggio sparisce togliendo una domanda. Servono nuovi esempi.',
      'The advantage disappears when one question is removed. New examples are needed.'),
    P117: t('La sequenza diverge all’indice 43. Va ripristinata la parità con la generazione seriale.',
      'The sequence diverges at index 43. Restore parity with serial decoding first.'),
  }
  return <details>
    <summary><FlaskConical />{priorities.length}{t(' priorità di ricerca su ', ' research priorities from ')}
      {futureTrials.length} {t('proposte', 'proposals')}<ChevronDown /></summary>
    {priorities.map(id => {
      const trial = futureTrials.find(r => r.id === id)
      return <div key={id} className="ufReason">
        <a href={futureLink(id, t('it','en'))}>{id} · {t(...trial.title)} <ArrowUpRight /></a>
        <span>{reasons[id]}</span>
      </div>
    })}
    <p>{t('Le altre proposte restano nel Laboratorio. Per riaprirle serve superare il limite indicato nella scheda.',
      'The remaining proposals stay in the Lab. Each record lists what would justify reopening it.')}</p>
  </details>
}

export function FuturePlan({ t, supplements, scope, visit }) {
  const language = t('it','en')
  return <section className="udStudy ufBrief" aria-labelledby="uf-title">
    <div className="ufIntro">
      <h2 id="uf-title"><FlaskConical />{t('Ipotesi in prova', 'Hypotheses under test')}</h2>
      <a href={futureLink('P112', language)}>P112 · {t('Metodo','Method')} <ArrowUpRight /></a>
      <a href={'#home/decisions/gpqa/' + language}>{t('Criteri ed esiti','Rules and outcomes')} <ArrowUpRight /></a>
    </div>
    <p>{t('Dopo la prima chiusura confrontiamo tre regole. Originale resta il riferimento comune.',
      'After the first close we compare three rules. Original is the common reference.')}</p>
    <div className="ufDesign">
      {[
        ['restore',t('Ripristino','Restore'),t('Torna al punteggio originale','Use the original score')],
        ['keep',t('Controllo','Control'),t('Mantieni la modifica','Keep the edit')],
        ['mask',t('Blocco','Mask'),t('Impedisci altre chiusure','Prevent further closes')],
      ].map(([mode,label,help]) =>
        <div key={mode} data-rule={mode}>
          <div><b>{label}</b><small>{help}</small></div>
          <div>{Object.keys(plan.candidates).map(candidate => {
            const id = mode === 'restore' ? candidate : mode === 'keep' ? plan.candidates[candidate] : plan.controls[candidate]
            return <a key={id} href={futureHref(id,t)}>{id} <ArrowUpRight /></a>
          })}</div>
        </div>)}
    </div>
    <div className="ufIntro">
      <a href={futureLink('P119', language)}>P119 · {t('Prima divergenza','First divergence')} <ArrowUpRight /></a>
      <span>{t('Scelta fra Originale e H16.3', 'Choice between Original and H16.3')}</span>
      {supplements.length > 0 && <button type="button" className="hmBtn" onClick={() => visit('analysis')}>
        {t('Esamina le prove','Review trials')} <ArrowUpRight />
      </button>}
    </div>
    {scope !== 'gpqa-short' && !supplements.some(s => s.suite === 'gpqa-long') && <p>
      {t('P119 su Esteso richiede un via separato dopo le 140 prove del piano principale. Le 20 prove a 4.096 token entrano in classifica a gruppo completo.',
         'P119 on Long requires separate approval after the 140 primary trials. Its 20 trials at 4,096 tokens join the ranking once the panel is complete.')}
    </p>}
    <details>
      <summary>{t('Perché H37 e H29?', 'Why H37 and H29?')}<ChevronDown /></summary>
      <p>{t('Tra le risposte non valide del precedente GPQA Esteso, quelle con più chiusure erano',
        'Multiple closes among invalid answers in the previous GPQA Long run')}
        {' · '}{Object.values(plan.candidates).map(id => {
          const previous = historical.arms[id]['gpqa-long']
          return id + ' ' + previous.repeated + '/' + previous.invalid
        }).join(' · ')}. {t('Breve serve a controllare le regressioni. Entrambi i gruppi usano domande già viste.',
          'Short checks for regressions. Both panels use previously seen questions.')}</p>
    </details>
    <Selection t={t} />
  </section>
}

export function FuturePairs({ lang: { t, fmt }, scope, feed }) {
  const pct = n => Number.isFinite(n) ? fmt(n * 100, 1) + '%' : '—'
  const lanes = plan.lanes.filter(l => !scope || l.suite === scope)
    .map(({ suite }) => ({ suite, pairs: futurePairs(feed, suite) }))
  const paired = lanes.some(l => l.pairs.some(row => row.matched))
  return <section className="udStudy hmPanel ufPairs" id="ufPairs">
    <h2>{t('P112 · Confronti a parità di domanda', 'P112 · Matched comparisons')}</h2>
    {!paired ? <p>{t('In attesa della prima domanda valutata sia per la variante sia per il controllo. Il confronto distinguerà formato, correttezza e costo.',
      'Waiting for the first question graded for both a variant and a control. The comparison tracks format, accuracy and cost separately.')}</p> :
    <p>{t('Formato recuperato significa che la risposta è leggibile, anche se errata. Le tre colonne successive contano solo passaggi a risposta corretta. Risparmi positivi indicano un costo minore.',
      'A format recovery means a readable answer, even if wrong. The next three columns count only changes to correct. Positive savings indicate lower cost.')}</p>}
    {lanes.map(({ suite, pairs }) => {
      const coverage = feed?.digest === plan.digest && feed.coverage?.[suite]
      return <div key={suite}>
        {pairs.some(row => row.matched) && <>
        <b>GPQA · {suiteKind(suite,t)}</b>
        <div className="udScroll udPairs" role="region" aria-label={suiteKind(suite,t)} tabIndex={0}>
          <table>
            <thead><tr>
              <th>{t('Variante','Variant')}</th><th>vs</th><th>{t('Coppie','Pairs')}</th>
              <th>{t('Formato recuperato','Format recovered')}</th>
              <th>{t('Non valida','Invalid')} → ✓</th><th>{t('Limite','Limit')} → ✓</th>
              <th>{t('Errata','Wrong')} → ✓</th><th>{t('Perse','Lost')}</th>
              <th>{t('Nuove errate','New wrong')}</th><th>{t('Nuove non valide','New invalid')}</th>
              <th>{t('Nuovi limiti','New limits')}</th><th>{t('Più chiusure','Repeat closes')}</th>
              <th>{t('Risparmio ragionamento','Reasoning saved')}</th><th>{t('Token risparmiati','Tokens saved')}</th>
              <th>{t('Tempo attivo risparmiato','Active time saved')}</th>
            </tr></thead>
            <tbody>{pairs.map(row =>
              <tr key={row.arm+row.reference}>
                <th scope="row">{row.arm}</th><td>{arm(row.reference,t)}</td>
                <td>{row.matched}/{row.expected}</td>
                {['format','fromInvalid','fromLimit','corrected','lost','newWrong','newInvalid','newUnfinished','repeats']
                  .map((key,i) => <td key={key} data-alert={i >= 4 && row[key] > 0}>{row[key] ?? '—'}</td>)}
                <td>{pct(row.reasoning)}</td><td>{pct(row.tokens)}</td><td>{pct(row.active)}</td>
              </tr>)}</tbody>
          </table>
        </div>
        </>}
        {(coverage || paired) && <p><a href={futureLink('P106', t('it','en'))}>P106 <ArrowUpRight /></a>{' '}
          {t('Copertura della coppia su Originale', 'Pair coverage on Original')} · {coverage ?
            <>{coverage.comparable}/{coverage.graded} {t('confrontabili', 'comparable')}
              {coverage.comparable > 0 && <> · {t('Quarta alternativa','Fourth option')} {coverage.fourth}/{coverage.comparable}
                {' · '}{t('Seconda scelta','Runner-up')} {coverage.terminal}/{coverage.comparable}
                {' · '}{t('Storia','History')} {coverage.history}/{coverage.comparable}</>}</> :
            t('Nessuna misura disponibile','No measurement available')}</p>}
      </div>
    })}
    {!paired && <p><a href={futureLink('P106', t('it','en'))}>P106 <ArrowUpRight /></a>{' '}
      {t('Osserva le alternative di Originale senza modificare la risposta.', 'Tracks alternatives for Original without changing its answer.')}</p>}
    <p>{t('Cerchiamo almeno due recuperi di formato rispetto al genitore e un vantaggio sul semplice blocco. La qualità richiede due errori espliciti corretti, nessuna perdita e al massimo il 10% di tempo attivo aggiuntivo. La conferma richiede nuove domande e una replica.',
      'Look for at least two format recoveries over the parent and an advantage over masking. Quality requires two explicit mistakes fixed, no losses and at most 10% extra active time. Confirmation requires fresh questions and a repeat.')}</p>
  </section>
}
