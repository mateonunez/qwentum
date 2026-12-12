import { Timer, ChevronDown, ExternalLink } from 'lucide-react'

function percentile(values, fraction = 0.5) {
  const sorted = [...values].sort((a, b) => a - b)
  const pos = (sorted.length - 1) * fraction
  const low = Math.floor(pos)
  return sorted[low] + (pos - low) * (sorted[Math.ceil(pos)] - sorted[low])
}

export function Timing({ report, rows, english, number }) {
  const { timing, editTiming, hardware } = report
  const runs = timing.map((run) => rows.map((r) => run.samples[r.id - 1]))
  const arms = [
    [...runs[0], ...runs[3]],
    [...runs[1], ...runs[2]],
  ]
  const metric = (key, fraction) =>
    arms.map((samples) =>
      percentile(
        samples.map((s) => s[key]),
        fraction,
      ),
    )
  const measures = [
    [english ? 'First token · median' : 'Primo token · mediana', metric('firstMs')],
    [english ? 'Full response · median' : 'Risposta · mediana', metric('totalMs')],
    [english ? 'Full response · p95' : 'Risposta · p95', metric('totalMs', 0.95)],
  ]
  const scale = Math.max(...measures.flatMap(([, v]) => v))
  const paired = percentile(
    rows.map(
      (_, i) => (runs[1][i].totalMs + runs[2][i].totalMs - runs[0][i].totalMs - runs[3][i].totalMs) / 2,
    ),
  )
  const noise = percentile(
    rows.flatMap((_, i) => [
      Math.abs(runs[0][i].totalMs - runs[3][i].totalMs),
      Math.abs(runs[1][i].totalMs - runs[2][i].totalMs),
    ]),
  )
  const edit = percentile(editTiming.residentMs)
  const cli = percentile(editTiming.processMs)
  const ready = percentile(timing.map((run) => run.readyMs)) / 1000
  return (
    <section className="panel timing">
      <div className="row">
        <h2>
          <Timer />
          {english ? 'Response time' : 'Tempo di risposta'}
        </h2>
        <small>
          {hardware} · {arms[0].length} {english ? 'requests per version' : 'richieste per versione'}
        </small>
      </div>
      <div className="timingPlot">
        <div className="timingRow">
          <span />
          <small>{english ? 'Original' : 'Originale'}</small>
          <small>347°</small>
        </div>
        {measures.map(([label, values]) => (
          <div key={label} className="timingRow">
            <span>{label}</span>
            {values.map((v, i) => (
              <div key={i}>
                <div className="track">
                  <div style={{ width: (100 * v) / scale + '%' }} />
                </div>
                <output>{number(v, 1)} ms</output>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p>
        {english ? 'Median paired change' : 'Variazione mediana a parità di prompt'}{' '}
        <b>
          {paired > 0 ? '+' : ''}
          {number(paired, 1)} ms
        </b>{' '}
        · {english ? 'Median absolute difference between repeats' : 'Scarto assoluto mediano tra repliche'}{' '}
        <b>{number(noise, 1)} ms</b>
      </p>
      <div className="editTimes">
        <span>
          {english ? 'WSP edit · in memory' : 'Modifica WSP · in memoria'} <b>{number(edit, 3)} ms</b>
        </span>
        <span>
          {english ? 'WSP edit · CLI' : 'Modifica WSP · CLI'} <b>{number(cli, 1)} ms</b>
        </span>
        <span>
          {english ? 'Engine launch' : 'Avvio motore'} <b>{number(ready, 1)} s</b>
        </span>
      </div>
      <details className="protocol">
        <summary>
          {english ? 'Weight edit and startup' : 'Modifica dei pesi e avvio'} <ChevronDown />
        </summary>
        <p>
          {english
            ? `With the matrix in memory, the edit, checks and BF16 export took a median of ${number(edit, 3)} ms across 101 runs. Starting Node, reading the file and returning the matrix took ${number(cli, 1)} ms including the edit across 15 runs. No training or gradient steps.`
            : `Con la matrice in memoria, la modifica, i controlli e l’esportazione BF16 richiedono una mediana di ${number(edit, 3)} ms su 101 prove. Includendo avvio di Node, lettura e restituzione della matrice, la mediana sale a ${number(cli, 1)} ms su 15 prove. Nessun addestramento o passo di gradiente.`}
        </p>
        <p>
          {english
            ? `Median engine launch to READY was ${number(ready, 1)} s. One warm-up prompt per process was excluded. The clock runs from sending token IDs to the first token and to completion, including local transport and logit capture. The 95th percentile describes slower requests. The paired change compares the two-run mean for the edited model with the two-run mean for the original on each prompt. Two repeats per version give a limited picture of timing noise.`
            : `Dall’avvio del motore al segnale READY passano ${number(ready, 1)} s in mediana. Un prompt di riscaldamento per processo è escluso. Misuriamo dall’invio degli ID al primo token e al completamento, inclusi comunicazione locale e salvataggio dei logit. Il 95° percentile descrive le richieste lente. Per ogni domanda confrontiamo la media delle due prove a 347° con la media delle due originali. Due repliche per versione danno una stima limitata della variabilità.`}
        </p>
        <table>
          <thead>
            <tr>
              <th>{english ? 'Run' : 'Prova'}</th>
              <th>{english ? 'Setup' : 'Copia'}</th>
              <th>READY</th>
              <th>{english ? 'Median' : 'Mediana'}</th>
            </tr>
          </thead>
          <tbody>
            {timing.map((run, i) => (
              <tr key={run.tag}>
                <td>{['A1', 'B1', 'B2', 'A2'][i]}</td>
                <td>{number(run.stageMs, 0)} ms</td>
                <td>{number(run.readyMs / 1000, 1)} s</td>
                <td>{number(percentile(runs[i].map((s) => s.totalMs)), 1)} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

export function Reference({ english, number }) {
  return (
    <details className="panel protocol reference">
      <summary>
        {english ? 'Qwen4 published benchmarks' : 'Benchmark pubblicati da Qwen'}
        <ChevronDown />
      </summary>
      <p>
        {english
          ? 'Qwen reports these scores for Qwen4-35B-A3B. Each suite uses different tasks and scoring. GPQA is the closest in format, with expert-written science questions. Our local 48 questions use different data, quantization and decoding.'
          : 'Qwen pubblica questi punteggi per Qwen4-35B-A3B. Ogni prova ha compiti e criteri propri. GPQA è la più vicina per formato, con domande scientifiche scritte da esperti. La nostra prova locale usa altri dati, quantizzazione e decodifica.'}
      </p>
      <table>
        <thead>
          <tr>
            <th>Benchmark</th>
            <th>Qwen4-35B-A3B</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['GPQA', 86.9],
            ['DeepSWE v1.1', 61.8],
            ['NL2Repo', 51.7],
            ['Work360', 42.9],
            ['Terminal Bench 4.1', 21.2],
          ].map(([label, score]) => (
            <tr key={label}>
              <td>{label}</td>
              <td>{number(score, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {english
          ? 'Qwen credits Artificial Analysis for Terminal Bench 4.1. The model defaults to high reasoning effort. Our test turns it off and uses greedy decoding for repeatability.'
          : 'Qwen attribuisce il risultato di Terminal Bench 4.1 ad Artificial Analysis. Il modello prevede ragionamento elevato di default. Qui lo disattiviamo e scegliamo sempre il token più probabile per rendere la prova ripetibile.'}
      </p>
      <a
        className="link"
        target="_blank"
        rel="noreferrer"
        href="https://huggingface.co/Qwen/Qwen4-35B-A3B#benchmark-results"
      >
        {english ? 'Source · Qwen model card' : 'Fonte · scheda di Qwen'}
        <ExternalLink />
      </a>
    </details>
  )
}
