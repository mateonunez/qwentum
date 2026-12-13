import { ArrowUpRight, CirclePause, Layers3, FlaskConical, FileCode2, Sigma, Wrench } from 'lucide-react'
import catalog from '../benchmark/transfer-v1.json'
import { isolation, preflight } from '../benchmark/transfer-environment-v1.json'
import { pilotCaps, pilotSize, pilotTasks, transferNames } from './transfer.js'
import { TransferBrowser } from './TestCatalog'
import './budget-pilot.css'

const suites = Object.keys(pilotTasks)
const icons = { terminal: Sigma, deepswe: Wrench, nl2repo: FileCode2 }
const ceiling = pilotCaps.reduce((sum, cap) => sum + cap * pilotSize, 0)

export default function BudgetPilot({ group = 'terminal', lang, resources, home = false }) {
  const { t, fmt } = lang
  const to = (path) => (home ? '#home/' + path.replace('pilot/', '') : '#ultima/' + path) + t('/it', '/en')
  const bank = catalog.panels[group]
  const labels = {
    terminal: t('Matematica · Coq e Lean', 'Math · Coq and Lean'),
    deepswe: t('Python · Manutenzione', 'Python · Maintenance'),
    nl2repo: t('Python · Creazione', 'Python · Creation'),
  }
  const scores = {
    terminal: t(
      'Esito del verificatore per ogni dimostrazione. Entrambe le prove sono nel pilot. Un confronto sugli stessi casi sarà esplorativo.',
      'Verifier verdict for each proof. Both tasks are in the pilot. Any comparison on these cases will be exploratory.',
    ),
    deepswe: t(
      'Una modifica per progetto. Contiamo i progetti che superano la verifica completa.',
      'One patch per project. We count projects that pass the full verification.',
    ),
    nl2repo: t(
      'Media delle percentuali di test superati per progetto. Ogni progetto pesa uguale.',
      'Mean test pass rate across projects. Each project has the same weight.',
    ),
  }
  const requirements = {
    terminal: t(
      'Harbor legge entrambe le configurazioni. Verificare le immagini e le risorse per Lean (16 GiB di RAM e 50 GiB di disco).',
      'Harbor parsed both configurations. Check the images and Lean capacity (16 GiB RAM and 50 GiB storage).',
    ),
    deepswe: t(
      'Pier 0.3.1 legge le sei configurazioni. Verificare la raccolta della patch e il passaggio al verificatore isolato.',
      'Pier 0.3.1 parsed all six configurations. Check patch collection and the handoff to the isolated verifier.',
    ),
    nl2repo: t(
      'Manifest Linux amd64 disponibili. Verificare OpenHands e la lettura delle specifiche a sezioni.',
      'Linux amd64 manifests found. Check OpenHands and paged access to full specifications.',
    ),
  }
  const heldOut = bank.tasks.length - pilotTasks[group].length
  return (
    <div className="benchmark confirmation research uUnified uBudgetPilot">
      <div className="headline">
        <div>
          <h1>{t('Originale · Pilot dei budget', 'Original · Budget pilot')}</h1>
          <p>Qwen4 Compact · High · Greedy · {t('Prompt in inglese', 'English prompts')}</p>
        </div>
        <span className="uState review">
          <CirclePause />
          {t('Solo piano · Nessun avvio automatico', 'Plan only · No automatic start')}
        </span>
      </div>
      {resources}
      <section className="panel rBoard">
        <div className="row">
          <h2>
            <Layers3 />
            {t('Più token aiutano a risolvere più prove?', 'Do more tokens help solve more tasks?')}
          </h2>
          <span>
            {pilotSize} {t('prove', 'tasks')} × {pilotCaps.length} {t('budget', 'budgets')} · 0 /{' '}
            {pilotSize * pilotCaps.length} {t('tentativi', 'attempts')}
          </span>
        </div>
        <ol className="pilotSteps">
          {pilotCaps.map((cap, i) => (
            <li key={cap}>
              <div>
                <span>0{i + 1}</span> <b>{fmt(cap)}</b> {t('token per prova', 'tokens per task')}
              </div>
              <div className="pilotMeter" aria-hidden="true">
                <i style={{ width: (100 * cap) / pilotCaps.at(-1) + '%' }} />
              </div>
              <small>
                {pilotSize} {t('tentativi', 'attempts')} · {fmt(cap * pilotSize)}{' '}
                {t('token max', 'tokens max')}
              </small>
            </li>
          ))}
        </ol>
        <p>
          {t(
            'Stesse prove, sessione pulita per ogni tentativo. Il budget include ragionamento, chiamate agli strumenti e risposta su tutti i turni.',
            'Same tasks, fresh session for every attempt. Each budget covers reasoning, tool calls and answers across all turns.',
          )}
        </p>
        <details className="pilotMethod">
          <summary>{t('Come sceglieremo il budget', 'How we will choose the budget')}</summary>
          <p>
            {t(
              'Per ogni suite cerchiamo il budget minimo che mantiene tutte le prove risolte e il miglior punteggio. Escludiamo le soglie in cui almeno metà dei tentativi esaurisce i token o il tempo.',
              'For each suite, look for the lowest cap preserving every solved task and the best score. Exclude caps where at least half the attempts run out of tokens or time.',
            )}
          </p>
          <p>
            {t(
              'Se nessuna prova è risolta per intero, manca una verifica o nessuna soglia soddisfa i criteri, la scelta resta aperta.',
              'Leave the decision open if no task is fully solved, verification is missing or no cap meets the criteria.',
            )}
          </p>
          <p>
            {t(
              'Contiamo separatamente limiti, errori, token totali e di ragionamento, tempo attivo, strumenti e verifica.',
              'Report limits, errors, total and reasoning tokens, active time, tools and verification separately.',
            )}{' '}
            {fmt(ceiling)}{' '}
            {t('token generati al massimo nel pilot.', 'generated tokens at most across the pilot.')}
          </p>
        </details>
        <details className="pilotMethod pilotChecks">
          <summary>{t('Ambiente · Verifica preliminare', 'Environment · Preliminary checks')}</summary>
          <p>
            {Object.values(preflight.suites).reduce((n, s) => n + s.descriptors, 0)}{' '}
            {t('prove esaminate', 'task descriptors checked')} · {Object.keys(preflight.images).length}{' '}
            {t('manifest di immagini', 'image manifests')} · {isolation.guests}{' '}
            {t(
              'macchine Linux temporanee, senza rete esterna',
              'temporary Linux guests without external networking',
            )}
            .
          </p>
          <p>
            {t('Test sintetico Python', 'Synthetic Python test')} · {isolation.validTests}{' '}
            {t('sulla versione corretta', 'on the correct version')} · {isolation.mutatedTests}{' '}
            {t(
              'sulla versione alterata. Restano da provare le immagini ufficiali e il collegamento al modello.',
              'on the altered version. Official images and the model connection still need testing.',
            )}
          </p>
        </details>
      </section>
      <section className="panel rBoard uTestBoard uTransfer">
        <div className="row">
          <h2>
            <FlaskConical />
            {t('Prove del pilot', 'Pilot tasks')}
          </h2>
          <a className="uLink" href={bank.source} target="_blank" rel="noreferrer">
            {t('Fonte dei test', 'Task source')} <ArrowUpRight />
          </a>
        </div>
        <div
          role="navigation"
          className="pilotSuites"
          aria-label={t('Scegli il benchmark', 'Select benchmark')}
        >
          {suites.map((key) => {
            const Icon = icons[key]
            return (
              <a key={key} href={to('pilot/' + key)} aria-current={key === group ? 'page' : undefined}>
                <Icon />
                <div>
                  <b>{transferNames[key]}</b>
                  <span>{labels[key]}</span>
                </div>
                <small>
                  {pilotTasks[key].length} / {catalog.panels[key].tasks.length}
                </small>
              </a>
            )
          })}
        </div>
        <p>
          {scores[group]}{' '}
          {heldOut > 0 &&
            t(
              'Sei prove selezionate per lunghezza del testo. Ne restano ' +
                heldOut +
                ' per il confronto indipendente.',
              'Six tasks sampled by prompt length. ' + heldOut + ' remain for independent comparison.',
            )}
        </p>
        <TransferBrowser key={group} group={group} lang={lang} pilot />
        <p className="uSource">
          <a href={catalog.qwen} target="_blank" rel="noreferrer">
            Qwen4-35B-A3B
          </a>{' '}
          ·{' '}
          <a href={catalog.chart} target="_blank" rel="noreferrer">
            {t('Grafico ufficiale', 'Official chart')}
          </a>{' '}
          ·{' '}
          {t(
            'Il pilot usa sottoinsiemi locali. Il punteggio pubblicato di Terminal-Bench copre l’intera suite.',
            'The pilot uses local subsets. The published Terminal-Bench score covers the whole suite.',
          )}
        </p>
        <div className="uTransferNote">
          <b>{t('Prima di partire', 'Before launch')}</b> · {requirements[group]}{' '}
          {t(
            'Validare il contesto, gli strumenti e la verifica isolata su un esempio fuori classifica.',
            'Validate context, tools and isolated grading on an unscored example.',
          )}
        </div>
      </section>
      <footer className="pilotNext">
        <span>
          {t(
            'Le varianti verranno scelte dalle classifiche di GPQA Breve ed Esteso. Il pilot resta separato.',
            'Variants will be selected from the GPQA Short and Long rankings. The pilot stays separate.',
          )}
        </span>
        <a className="uLink" href={to('live')}>
          {t('Torna al live', 'Back to live')} <ArrowUpRight />
        </a>
      </footer>
    </div>
  )
}
