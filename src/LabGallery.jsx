import ResearchMonitor from './ResearchMonitor.jsx'
import HypothesisScreen from './HypothesisScreen.jsx'
import { finalFamilies, pendingFamilies, finalDecoders } from './finalGpqa.js'
import { TemporalEvidence } from './TemporalPanel.jsx'
import { temporalPlans } from './temporalGpqa.js'
import { decoderMethods, decoders } from './h33Lane.js'
import { useState } from 'react'
import { ArrowUpRight, Search, Activity, SlidersHorizontal } from 'lucide-react'
import { families } from './unifiedGroups'
import { researchFamilies, shortFamilies } from './shortFamilies.js'
import GalleryEvidence from './GalleryEvidence.jsx'
import ReplayArchive, { replayGroups, reviewLabels } from './ReplayArchive.jsx'
import { hint } from './UltimaTips.jsx'
import useTabPreference from './useTabPreference'
import useReport from './useReport'
import plan from '../benchmark/unified-plan.json'
import signals from '../benchmark/spectral-signals.json'
import controls from '../benchmark/confirmation-plan.json'
import selective from '../benchmark/selective.json'
import shield from '../benchmark/h53-projection.json'
import probes from '../benchmark/h5-probe-plan.json'
import geometry from '../benchmark/h5-geometry.json'
import cycles from '../benchmark/ultima-cycles.json'
import constraints from '../benchmark/ultima-h72.json'
import './lab-gallery.css'

const descriptions = (t) => ({
  'Ref.': t(
    'Quale parte del miglioramento dipende dalla modifica scelta?',
    'How much of the gain depends on the chosen edit?',
  ),
  H1: t(
    'Separare i segnali di apertura e chiusura aiuta a concludere prima?',
    'Does separating opening and closing signals help reasoning end earlier?',
  ),
  H2: t('Basta aumentare la forza del segnale di chiusura?', 'Is a stronger closing signal enough?'),
  H3: t(
    'Una via di mezzo conserva le risposte corrette di entrambe le versioni?',
    'Can a midpoint preserve the correct answers of both versions?',
  ),
  H4: t(
    'Quale combinazione di onde descrive meglio quando fermarsi?',
    'Which combination of waves best describes when to stop?',
  ),
  H5: t(
    'Possiamo invertire o amplificare una direzione senza forzare una chiusura prematura?',
    'Can we reverse or amplify a direction without triggering an early stop?',
  ),
  H6: t(
    'Gli stati che portano a risposte corrette puntano in una direzione riconoscibile?',
    'Do states leading to correct answers point in a distinct direction?',
  ),
  H7: t(
    'Quanto deve cambiare il segnale per chiudere nei punti desiderati?',
    'How far must the signal move to stop at the intended points?',
  ),
  H8: t(
    'Agire su due strati consecutivi consente di controllare meglio le chiusure?',
    'Do edits in adjacent layers give better control over stopping?',
  ),
  H9: t(
    'Una sola correzione di H6-B supera una verifica su altre quattro domande?',
    'Can one correction to H6-B pass a check on four separate questions?',
  ),
  H10: t(
    'Quando H2 propone di fermarsi, la ripetizione del segnale aiuta a decidere?',
    'When H2 proposes stopping, does repetition in the signal help us decide?',
  ),
  H11: t(
    'Uno stato interno può rivelare se il ragionamento si ripete?',
    'Can one internal state reveal repetitive reasoning?',
  ),
  H12: t(
    'Lo spettro del modello offre direzioni migliori di un piano casuale?',
    'Does the model spectrum give better directions than a random plane?',
  ),
})

function example(id, name, t, fmt, spectrum) {
  const d = plan.development
  const trace = signals.traces[2]
  const source = t('Diamond 66 · Proiezione prima di Q8', 'Diamond 66 · Before Q8 quantization')
  const gap = t('Margine di chiusura', 'Stop margin')
  const above = t(
    'Sopra zero la chiusura supera il miglior token alternativo. Ogni punto usa il prefisso originale.',
    'Above zero, closing beats the strongest alternative token. Each point uses the original prefix.',
  )
  const schematic = t('Esempio didattico · Dati simulati', 'Illustration · Simulated data')
  const sample = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
  const token = t('Token', 'Token')
  if (['H1', 'H2', 'H3', 'Original', 'Selective'].includes(name)) {
    const gain = controls.configs[2].gain
    const [a, b] = {
      H1: [1.5, -0.5],
      H2: [gain, 0],
      H3: [(1.5 + gain) / 2, -0.25],
      Original: [1, 0],
      Selective: [selective.close, selective.opening],
    }[name]
    return {
      source,
      title: gap,
      x: token,
      labels: signals.grid,
      y: trace.gaps.map((v, i) => v + (a - 1) * trace.close[i] + b * trace.opening[i]),
      base: name === 'Original' ? null : trace.gaps,
      rule: 'C′ = ' + fmt(a, 4) + ' C' + (b ? ' − ' + fmt(-b, 4) + ' O' : ''),
      note: t('C chiude il ragionamento, O lo apre. ', 'C closes reasoning, O opens it. ') + above,
    }
  }
  if (id === 'H4') {
    const band = spectrum?.arms.find((a) => a.name === name)
    if (!band) return null
    return {
      source: t('Calibrazione H4 · 6 traiettorie', 'H4 calibration · 6 trajectories'),
      title: t('Variazione desiderata del logit', 'Target logit change'),
      x: token,
      labels: spectrum.grid,
      y: band.curve,
      rule: 'ω = ' + band.freq.map((f) => fmt(f, 3)).join('  ·  '),
      note: t(
        'Tre frequenze su log(1 + t), sei coefficienti. La curva guida la costruzione dei pesi. Il suo segno indica se favorire o frenare la chiusura.',
        'Three frequencies on log(1 + t), six coefficients. The curve guides the weight edit. Its sign indicates whether to encourage or discourage closing.',
      ),
    }
  }
  if (name === 'H5-3D') {
    const points = geometry.probes.slice(8, 12)
    return {
      source,
      title: gap,
      x: token,
      labels: points.map((p) => p.token),
      base: points.map((p) => p.original),
      y: points.map((p) => p.center + p.slope),
      rule: 'C′ ≈ 1.13318 C − 0.44954 O − 0.08723 E',
      note:
        t(
          'E aggiunge la fine del messaggio alle due direzioni di apertura e chiusura. ',
          'E adds message end to the opening and closing directions. ',
        ) + above,
    }
  }
  if (name.startsWith('H5.3') || name === 'H5-Mirror') {
    const scale = { 'H5.3-A': 2, 'H5.3-B': -2, 'H5.3-C': 1, 'H5-Mirror': 1 }[name]
    const pair = shield.sweep.find((s) => s.scale === scale)
    const series = name === 'H5-Mirror' ? pair.raw : pair.protected
    return {
      source: t('Diamond 66 · Previsione Q8', 'Diamond 66 · Q8 forecast'),
      title: gap,
      x: token,
      y: series.margins,
      rule: t('Prima chiusura prevista', 'Predicted first stop') + ' · t = ' + series.stop,
      note:
        name === 'H5-Mirror'
          ? above
          : t(
              'La protezione rimuove le componenti lungo gli stati 0–16 e 686. Senza protezione la prima chiusura prevista sarebbe al token ',
              'Protection removes components along states 0–16 and 686. The predicted first stop without protection is token ',
            ) +
            pair.raw.stop +
            '.',
    }
  }
  if (name === 'H5-315' || name === 'Min') {
    const [direct, mirror] = probes.forecasts
    return {
      source: t('Diamond 66 · Geometria Q8', 'Diamond 66 · Q8 geometry'),
      title: t('Norma della modifica', 'Edit norm'),
      x: t('Direzione', 'Direction'),
      labels: ['315', t('Specchio', 'Mirror')],
      y: [direct.norm, mirror.norm],
      digits: 5,
      rule: '315 → t ' + direct.predicted + '     ' + t('Specchio', 'Mirror') + ' → t ' + mirror.predicted,
      note: t(
        'Min è il centro della riflessione prima di Q8. Le direzioni opposte danno norme quasi identiche e chiusure previste molto diverse.',
        'Min is the center of the reflection before Q8. Opposite directions yield similar edit norms and very different predicted stop times.',
      ),
    }
  }
  if (name === 'Timer' || id === 'H10') {
    const cases = cycles.replay.cases
    const timer = name === 'Timer'
    const limit = timer ? plan.gate.timer : plan.gate.threshold
    return {
      source: t('Replay storico · GPQA', 'Historical GPQA replay'),
      title: timer ? t('Proposta H2', 'H2 proposal') : t('Correlazione ρ', 'Correlation ρ'),
      x: t('Domanda', 'Question'),
      labels: cases.map((c) => 'E' + c.id),
      y: cases.map((c) => (timer ? c.t2 : c.atH2.r)),
      digits: timer ? 0 : 3,
      limit,
      rule: timer ? 't < 200 → H2' : 'ρ ≥ ' + fmt(limit, 1) + ' → H2',
      detail: (i) => ' → H' + (timer ? cases[i].timer : cases[i].gate),
      note: t(
        'Nei quattro casi H2 propone per prima o insieme a H1. Se la soglia non è soddisfatta, si usa H1 per il resto della risposta.',
        'In all four cases H2 proposes first or alongside H1. If the threshold is missed, H1 is used for the rest of the answer.',
      ),
    }
  }
  if (name === 'H7-3D') {
    const rows = cycles.geometry.folds
    return {
      source: t('Verifica storica · E13–E26', 'Historical check · E13–E26'),
      title: t('Margine peggiore con segno', 'Worst signed margin'),
      x: t('Domanda esclusa', 'Held-out question'),
      labels: rows.map((q) => 'E' + q.id),
      y: rows.map((q) => q.worst),
      rule: 'H1 + Mirror + Min',
      note: t(
        'Ogni punto esclude una domanda dalla stima. Un valore negativo indica almeno un vincolo violato.',
        'Each point leaves one question out of the fit. Negative values indicate at least one violated constraint.',
      ),
    }
  }
  if (name === 'H7.2-D66') {
    return {
      source: t('Diamond 66 · Previsione Q8', 'Diamond 66 · Q8 forecast'),
      title: t('Margine al token 134', 'Margin at token 134'),
      x: 'ε',
      labels: constraints.checks.map((q) => fmt(q.epsilon, 1)),
      y: constraints.checks.map((q) => q.margin),
      digits: 4,
      detail: (i) => ' · ' + constraints.checks[i].satisfied + '/135',
      rule: 'ε = 1',
      note: t(
        'Si richiede un margine negativo per 134 passi e positivo al successivo. Il conteggio mostra i vincoli rispettati dopo Q8.',
        'Require a negative margin for 134 steps and a positive one at the next step. Counts show constraints met after Q8.',
      ),
    }
  }
  if (id === 'H7') {
    const plane = name === 'H7.1'
    return {
      source: schematic,
      title: gap,
      x: t('Modifica', 'Edit'),
      labels: sample(101, (i) => i + '%'),
      y: sample(101, (i) => -2 + (3 * i) / 100),
      base: sample(101, () => -2),
      rule: plane ? 'Δ = α ΔH1 + β ΔMirror' : 's · (m + hᵀΔ) ≥ 1',
      note: t(
        'Con margine iniziale −2 e correzione +3, la chiusura prevale oltre due terzi della modifica. In pratica i vincoli devono valere insieme.',
        'With initial margin −2 and correction +3, stopping wins above two thirds of the edit. Actual constraints must hold jointly.',
      ),
    }
  }
  if (id === 'H8')
    return {
      source: schematic,
      title: t('Risposta del margine', 'Margin response'),
      x: t('Segno', 'Sign'),
      labels: ['−1', '0', '+1'],
      y: [-3, -2, -1],
      rule: 'S = (m₊ − m₋) / 2',
      note: t(
        'Si provano entrambi i segni per ogni strato. Qui il segno negativo allontana la chiusura dallo zero.',
        'Both signs are probed for each layer. Here the negative sign moves the stop margin farther below zero.',
      ),
    }
  if (id === 'H9')
    return {
      source: schematic,
      title: t('Token risparmiati (%)', 'Token savings (%)'),
      x: t('Token usati', 'Tokens used'),
      labels: sample(101, (i) => i + 400),
      y: sample(101, (i) => 100 * (1 - (i + 400) / 500)),
      limit: plan.criteria.minTokenSavings,
      rule: 'H6-B → Δ → E1–E4',
      note: t(
        'Con 500 token di partenza, 425 bastano per la soglia del 15%. Restano da verificare tempo, correttezza e utilità.',
        'From 500 tokens, 425 reaches the 15% threshold. Time, accuracy and utility still need to pass.',
      ),
    }
  if (id === 'H6' || id === 'H11') {
    const fisher = name !== 'H6-A'
    const factor = fisher ? 1 / (2 + d.ridge) : 1
    return {
      source: schematic,
      title: t('Proiezione sulla direzione', 'Projection on direction'),
      x: 'x₁',
      labels: sample(61, (i) => fmt((i - 30) / 10, 1)),
      y: sample(61, (i) => (factor * (i - 30)) / 10 / Math.hypot(factor, 1)),
      rule: fisher ? 'v ∝ (Σ + λI)⁻¹ Δμ' : 'v ∝ Δμ',
      note:
        t(
          'Esempio 2D con Δμ = (1, 1), Σ = diag(2, 1 − λ) e x₂ = 0. ',
          '2D example with Δμ = (1, 1), Σ = diag(2, 1 − λ) and x₂ = 0. ',
        ) +
        (id === 'H11'
          ? t('Le classi sono picchi e minimi di correlazione.', 'Classes are high and low correlation.')
          : t('Le classi sono risposte corrette ed errate.', 'Classes are correct and wrong answers.')),
    }
  }
  const theta = name === '347°' ? 347 : 0
  return {
    source: schematic,
    title: t('Componente sul primo asse', 'First axis component'),
    x: t('Fase', 'Phase'),
    labels: sample(360, (i) => i + '°'),
    y: sample(360, (i) => Math.cos((i * Math.PI) / 180)),
    initial: theta,
    rule: 'u(φ) = cos(φ) e₁ + sin(φ) e₂',
    note:
      name === '347°'
        ? t(
            'La fase fissata a 347° riguarda le colonne 233 e 466. Il grafico mostra solo la componente coseno.',
            'The fixed 347° phase applies to columns 233 and 466. The chart shows only the cosine term.',
          )
        : t(
            'La calibrazione cerca la fase più allineata con H6-B nel piano selezionato. Il grafico mostra la prima coordinata della circonferenza unitaria.',
            'Calibration searches for the phase closest to H6-B in the selected plane. The chart shows the first coordinate of the unit circle.',
          ),
  }
}

function Chart({ chart, t, fmt }) {
  const [picked, set] = useState(null)
  if (!chart) return <p>{t('In attesa dei dati di calibrazione H4.', 'Waiting for H4 calibration data.')}</p>
  const { y, base, limit = 0, labels } = chart
  const last = y.length - 1,
    index = picked ?? chart.initial ?? last
  const lo = Math.min(limit, 0, ...y, ...(base ?? [])),
    hi = Math.max(limit, 0, ...y, ...(base ?? []))
  const x = (i) => 14 + (612 * i) / last
  const v = (a) => 172 - (152 * (a - lo)) / (hi - lo || 1)
  const label = (i) => labels?.[i] ?? i
  const points = (series) => series.map((a, i) => [x(i), v(a)].join(',')).join(' ')
  return (
    <>
      <div className="lgSource">{chart.source}</div>
      <div className="lgViz">
        <div className="lgRow">
          <span>{chart.title}</span>
          <b>
            {fmt(y[index], chart.digits ?? 2)}
            {chart.detail?.(index)}
          </b>
        </div>
        <svg
          viewBox="0 0 640 192"
          role="img"
          aria-label={chart.title}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            set(
              Math.max(
                0,
                Math.min(last, Math.round(((((e.clientX - box.left) * 640) / box.width - 14) / 612) * last)),
              ),
            )
          }}
        >
          {[20, 58, 96, 134, 172].map((y) => (
            <path key={y} d={'M14 ' + y + 'h612'} stroke="var(--edge)" />
          ))}
          <path d={'M14 ' + v(limit) + 'h612'} stroke="#8e98ab" strokeDasharray="4 5" />
          {base && <polyline points={points(base)} fill="none" stroke="var(--violet)" strokeWidth="1.8" />}
          <polyline points={points(y)} fill="none" stroke="var(--lime)" strokeWidth="2" />
          {last < 40 && y.map((a, i) => <circle key={i} cx={x(i)} cy={v(a)} r="3" fill="var(--lime)" />)}
          <path d={'M' + x(index) + ' 8V186'} stroke="var(--plot-ink)" opacity=".56" />
          <circle cx={x(index)} cy={v(y[index])} r="5" stroke="var(--lime)" strokeWidth="2" fill="var(--panel)" />
        </svg>
        <input
          type="range"
          min="0"
          max={last}
          value={index}
          aria-label={chart.x}
          aria-valuetext={String(label(index))}
          style={{ '--progress': (100 * index) / last + '%' }}
          onChange={(e) => set(+e.target.value)}
        />
        <div className="lgRow">
          <span>{label(0)}</span>
          <strong>
            {chart.x} · {label(index)}
          </strong>
          <span>{label(last)}</span>
        </div>
        <div className="lgKey">
          {base && (
            <span>
              {t('Originale', 'Original')} {fmt(base[index], 2)} ·{' '}
            </span>
          )}
          ┄ {fmt(limit, Number.isInteger(limit) ? 0 : 1)} ·{' '}
          {t('Campioni equidistanti sul grafico', 'Samples evenly spaced on chart')}
        </div>
      </div>
      <p>{chart.note}</p>
      <code>{chart.rule}</code>
    </>
  )
}

function revealReplay(node) {
  if (!node) return
  const list = node.parentElement
  const y = node.getBoundingClientRect().top - list.getBoundingClientRect().top
  if (y < 0 || y + node.offsetHeight > list.clientHeight) list.scrollTop += y - list.clientHeight / 2
}

export default function LabGallery({ english, resources, panel, longPanel, focus, stale, temporal }) {
  const t = (it, en) => (english ? en : it)
  const fmt = (n, d = 0) =>
    n.toLocaleString(t('it-IT', 'en-US'), { minimumFractionDigits: d, maximumFractionDigits: d })
  const primary = families(t).map((g) => ({ ...g, scope: 'primary' }))
  const short = shortFamilies(t)
  const [memory, ...research] = researchFamilies(t)
  const controls = Object.entries(decoderMethods(t)).slice(3)
  short.push({ ...memory, scope: 'short', items: [...memory.items, ...controls] })
  short.push(...finalFamilies(t))
  const timing = temporalPlans.map((plan, i) => ({
    id: i === 2 ? 'H38' : plan.arms[0],
    scope: 'short',
    temporal: true,
    title: i === 2 ? t('Interferenza iniziale', 'Initial interference')
      : i ? t('Conferma e moto', 'Confirmation and motion') : t('Quando conviene continuare?', 'When is continuing useful?'),
    question: i === 2 ? t('Il segnale iniziale migliora la miscela fissa di H7.2 e H7-3D su H31?', 'Does the initial signal improve on the fixed H7.2 and H7-3D mix over H31?')
      : i ? t('Quali segnali di sviluppo migliorano le chiusure di H31?', 'Which development signals improve H31 stopping?') : t('Il moto tra due finestre di 16 token migliora la scelta di quando fermarsi?', 'Does motion across two 16-token windows improve the stopping decision?'),
    items: plan.arms.map((name) => [name, t(...plan.info[name].help)]),
  }))
  const replays = replayGroups(t)
  research.push(...pendingFamilies(t), ...replays)
  const groups = [...primary, ...short, ...timing, ...research]
  const count = short.reduce((n, g) => n + (g.id === 'H33' ? decoders.length : g.items.length), 0)
  const [query, search] = useState('')
  const [review, setReview] = useState('all')
  const contains = (g, key) => g.items.some(([name]) => name === key)
  const [picked, select] = useTabPreference('ultima.gallery', 'H24-A', (s) =>
    groups.some((g) => contains(g, s)),
  )
  const requested =
    groups.find((g) => g.id === focus || contains(g, focus)) ?? groups.find((g) => contains(g, picked))
  const choose = (g) => {
    search('')
    select(g.items[0][0])
    window.location.hash = '#ultima/hypotheses/' + g.id + t('/it', '/en')
  }
  const [spectral] = useReport('/spectral.json')
  if (focus === 'screen')
    return <HypothesisScreen t={t} panel={panel} longPanel={longPanel} stale={stale} />
  const q = query.trim().toLowerCase()
  const labels = reviewLabels(t)
  const filter = requested.replay && requested.decision === review ? review : 'all'
  const priorities = [99, 76, 100]
  const sequence = replays.filter(g => filter === 'all' || g.decision === filter)
  if (filter === 'advance') {
    const rank = g => priorities.includes(g.n) ? priorities.indexOf(g.n) : priorities.length
    sequence.sort((a, b) => rank(a) - rank(b))
  }
  const firstReview = replays.find(g => g.n === priorities[0] && g.decision === 'advance')
    ?? replays.find(g => g.decision === 'advance')
  const pickReview = (decision) => {
    setReview(decision)
    const target = decision === 'advance' ? firstReview : replays.find(g => g.decision === decision)
    choose(decision === 'all' || requested.decision === decision ? requested : target)
  }
  const found = (requested.replay && !q ? sequence : groups)
    .filter((g) => q || g.scope === requested.scope)
    .map((g) => ({
      ...g,
      items: g.items.filter((a) => [g.id, g.title, ...a].join(' ').toLowerCase().includes(q)),
    }))
    .filter((g) => g.items.length)
  const group = found.find((g) => g.id.toLowerCase() === q) ?? found.find((g) => g.id === requested.id) ?? found[0]
  const active =
    group?.items.find(([n]) => (group.id !== focus || group.id === 'H33' || group.temporal) && n === focus) ??
    group?.items.find(([n]) => n === picked) ??
    group?.items[0]
  const deferred = longPanel?.focus?.deferred.find(a => a.name === active?.[0])
  const chooseVariant = (name) => {
    select(name)
    const target = group.scope === 'short' || group.id === 'H33' ? name : group.id
    if (target !== focus) window.location.hash = '#ultima/hypotheses/' + target + t('/it', '/en')
  }
  const url = '#ultima/theory' + t('/it', '/en')
  return (
    <div className="lg">
      <div className="headline">
        <div>
          <h1>{t('Ipotesi', 'Hypotheses')}</h1>
          <p>
            {t('Breve', 'Short')} · {plan.arms.length + count} {t('versioni', 'versions')}
            {' · '}{t('Esteso', 'Long')} · {longPanel?.arms.length ?? '—'} {t('versioni', 'versions')}
            {' · '}{t('Supplementi', 'Supplements')}
            {' · '}<a className="uLink" href={'#ultima/hypotheses/H16.4' + t('/it','/en')}>H16 +2</a> · <a className="uLink" href={'#ultima/hypotheses/H31.2' + t('/it','/en')}>H31 +3</a>
            {' · '}<a className="uLink" href={'#ultima/hypotheses/H38.1' + t('/it','/en')}>H38 +3</a>
          </p>
        </div>
        <div className="raActions">
        <a className="outline" href={'#ultima/hypotheses/screen' + t('/it','/en')}>
          {t('Selezione delle ipotesi', 'Hypothesis screening')} <ArrowUpRight />
        </a>
        <button className="outline" onClick={() => { setReview('advance'); choose(firstReview ?? replays[0]) }}>
          {t('Ricerca sui token', 'Token research')} · R1–{replays[0].id}
        </button>
        <a className="outline" href={url}>
          {t('Analisi e teoria', 'Analysis and theory')} <ArrowUpRight />
        </a>
        </div>
      </div>
      {resources}
      <ResearchMonitor key={focus} focus={focus} panel={panel} longPanel={longPanel} t={t} stale={stale} supplements={temporal?.batches.map(b => b?.report.panels)} />
      {requested.replay && (
        <nav className="raFilters" aria-label={t('Selezione della ricerca sui token','Token research decisions')}>
          {Object.entries(labels).map(([key,label]) => {
            const total = replays.filter(g => key === 'all' || g.decision === key).length
            return total > 0 && <button key={key} aria-pressed={!q && filter===key} onClick={() => pickReview(key)}>
              {label} <b>{total}</b>
            </button>
          })}
        </nav>
      )}
      {stale && (
        <p role="status">
          {t(
            'Aggiornamento non disponibile. Ultimi dati ricevuti.',
            'Live update unavailable. Showing last known data.',
          )}
        </p>
      )}
      {requested.replay && !q && filter === 'advance' && (
        <nav className="raPriority" aria-label={t('Ordine suggerito', 'Suggested order')}>
          <strong>{t('Da dove partire', 'Where to start')}</strong>
          {priorities.map((n, i) => {
            const target = sequence.find(g => g.n === n)
            const title = [
              t('Misurare la variabilità', 'Measure timing variation'),
              t('Confrontare i suffissi', 'Compare suffixes'),
              t('Scegliere la soglia', 'Choose the cutoff'),
            ][i]
            return target && <button key={n} aria-pressed={group?.n === n} onClick={() => choose(target)}>
              R{n} · {title}
            </button>
          })}
        </nav>
      )}
      <div className="lgGrid">
        <section className="panel lgList">
          <nav className="lgScopes" aria-label={t('Gruppi di ipotesi', 'Hypothesis groups')}>
            {[
              [primary, t('Base', 'Core') + ' ' + plan.arms.length],
              [short, 'GPQA +' + count],
              [research, t('Ricerca', 'Research') + ' ' + research.length],
            ].map(([set, label]) => (
              <button
                key={set[0].scope}
                aria-pressed={!q && group?.scope === set[0].scope}
                onClick={() => choose(set === short ? short.at(-1) : set[0])}
              >
                {label}
              </button>
            ))}
          </nav>
          <label>
            <Search />
            <input
              type="search"
              aria-label={t('Cerca ipotesi', 'Search hypotheses')}
              placeholder={t('Cerca ipotesi o variante', 'Search hypotheses or variants')}
              value={query}
              onChange={(e) => { setReview('all'); search(e.target.value) }}
            />
          </label>
          <div className={found.some(g => g.replay) ? 'raList' : undefined}>
            {found.map((g) => (
              <button key={g.id} aria-pressed={g === group} onClick={() => choose(g)}
                ref={g.replay && g === group && !q ? revealReplay : undefined}>
                <b>{g.id}</b>
                <span>{g.title}</span>
                <small>
                  {g.replay ? (g.status === 'open' ? '—' : g.decision === 'advance' ? '↗' : 'Replay') : g.scope === 'research'
                    ? ['H21.1', 'H25', 'H33', 'H34'].includes(g.id)
                      ? 'Offline'
                      : '—'
                    : g.items.length}
                </small>
              </button>
            ))}
          </div>
        </section>
        {!group ? (
          <section className="panel lgFocus">
            <p>{t('Nessuna corrispondenza.', 'No matches.')}</p>
            <button className="outline" onClick={() => search('')}>
              {t('Mostra tutte', 'Show all')}
            </button>
          </section>
        ) : (
          <section className="panel lgFocus">
            <div className="lgRow">
              <h2>
                <Activity />
                {group.id} · {group.title}
              </h2>
              <small>
                <SlidersHorizontal />
                {group.replay ? group.verdict : [...decoders, ...finalDecoders].includes(active[0])
                  ? t('Verifica GPQA', 'GPQA check')
                  : group.scope === 'research' || group.id === 'H33'
                    ? ['H21.1', 'H25', 'H33', 'H34'].includes(active[0])
                      ? t('Verifica offline', 'Offline screen')
                      : t('In preparazione', 'Proposed')
                    : plan.dynamic.includes(active[0])
                      ? t('Adattiva', 'Adaptive')
                      : active[0] === 'Original'
                        ? t('Riferimento', 'Baseline')
                        : t('Pesi statici', 'Static weights')}
              </small>
            </div>
            {!group.replay && <p className="lgQuestion">{group.question ?? descriptions(t)[group.id]}</p>}
            {group.items.length > 1 && (
              <div className="lgVariants">
                {group.items.map(([n]) => (
                  <button
                    key={n}
                    {...hint(t, n, n, false)}
                    aria-pressed={n === active[0]}
                    onClick={() => chooseVariant(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}
            <p className={group.replay ? 'lgQuestion' : undefined}>{active[1]}</p>
            {deferred && (
              <p className="lgQuestion">
                {t('Esteso · Rinviata', 'Long · Deferred')}
                {deferred.rows.some(Boolean) && (
                  <> · {deferred.rows.filter(Boolean).length}/{deferred.rows.length}{' '}
                    {t('risposte archiviate fuori classifica', 'answers archived outside the ranking')}</>
                )}
              </p>
            )}
            {group.temporal ? (
              <TemporalEvidence temporal={temporal} name={active[0]} lang={{t,fmt}} />
            ) : group.replay ? (
              <ReplayArchive key={group.id} group={group} t={t} fmt={fmt} sequence={sequence} onNavigate={() => search('')} />
            ) : group.scope === 'primary' ? (
              <Chart key={active[0]} chart={example(group.id, active[0], t, fmt, spectral)} fmt={fmt} t={t} />
            ) : (
              <GalleryEvidence
                longPanel={longPanel}
                key={group.id}
                group={group}
                name={active[0]}
                panel={panel}
                t={t}
                fmt={fmt}
              />
            )}
          </section>
        )}
      </div>
    </div>
  )
}
