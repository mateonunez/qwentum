import { cloneElement, useState } from 'react'
import { ArrowUpRight, ListChecks, FlaskConical } from 'lucide-react'
import catalog from '../benchmark/transfer-v1.json'
import { isolation, preflight } from '../benchmark/transfer-environment-v1.json'
import { pilotCaps, pilotSize, pilotTasks, transferNames } from './transfer.js'
import { TransferBrowser } from './TestCatalog'
import RunBoard, { jump } from './home/RunBoard'
import PilotReasoning from './home/PilotReasoning'
import { PilotBadge, NextNights } from './home/NightPanel'
import { Overview, TaskMatrix, BudgetRanking, LiveStatus, labels } from './home/BudgetLive'
import { focusSlot, matches, slots } from './home/budgetResults'
import useTabPreference from './useTabPreference'
import './budget-pilot.css'

const ceiling = pilotCaps.reduce((sum, cap) => sum + cap * pilotSize, 0)

export default function BudgetPilot({ group: route = 'live', lang, resources, feed, names }) {
  const [pinned, pin] = useTabPreference(
    'pilot.live',
    null,
    (slot) =>
      slot === null || ((route === 'live' || slot?.suite === route) && slots.some((s) => matches(s, slot))),
  )
  const selected = pinned ?? focusSlot(feed, route === 'live' ? null : route)
  const group = selected.suite
  const pick = (slot) => pin(slot && { suite: slot.suite, id: slot.id, cap: slot.cap })
  const follow = () => {
    pin(null)
    toggle(true)
    if (route !== 'live') {
      window.location.hash = '#home/live' + t('/it', '/en')
    }
  }
  const { t, fmt } = lang
  const bank = catalog.panels[group]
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
  const heldOut = bank.tasks.length - pilotTasks[group].length
  const [open, toggle] = useState(true)
  const viewReasoning = () => {
    toggle(true)
    jump('home-reasoning')
  }
  const [exploring, explore] = useState(false)
  const viewTests = () => {
    const details = document.getElementById('pilot-tests')
    details.open = true
    jump('pilot-tests')
  }
  const isPinned = !!pinned || route !== 'live'
  return (
    <div className="uBudgetPilot">
      <RunBoard
        lang={lang}
        title={transferNames[group]}
        status={<PilotBadge feed={feed} t={t} />}
        live={feed?.state === 'running'}
        subtitle={
          <>
            {t('Originale', 'Original')} · {t('Pilot dei budget', 'Budget pilot')} · {pilotSize}{' '}
            {t('prove', 'tasks')} × {pilotCaps.length} {t('budget', 'budgets')} ·{' '}
            {t('Aggiornamento ogni 5 s', 'Updates every 5 s')}
          </>
        }
        count={feed?.rows.length}
        total={slots.length}
        caption={
          <>
            {t('Valutate nel pilot', 'Graded in pilot')}{' '}
            <strong>
              {feed ? feed.rows.filter((r) => r.reward === 1).length + ' ' + t('risolte', 'solved') : '—'}
            </strong>
          </>
        }
        resources={resources && cloneElement(resources, { pilot: feed ?? {} })}
        viewTests={viewTests}
        viewReasoning={viewReasoning}
        reasoning={
          <>
            <PilotReasoning
              open={open}
              toggle={toggle}
              lang={lang}
              feed={feed}
              selected={selected}
              follow={follow}
              pinned={isPinned}
              labels={labels(t)}
            />
            <LiveStatus feed={feed} lang={lang} pinned={isPinned} />
          </>
        }
        questions={
          <TaskMatrix
            viewReasoning={viewReasoning}
            feed={feed}
            lang={lang}
            selected={selected}
            pick={pick}
            pinned={isPinned}
            follow={follow}
          />
        }
        ranking={<BudgetRanking feed={feed} lang={lang} names={names} selected={selected} pick={pick} />}
        plan={
          <div className="benchmark confirmation research uUnified bpPlan">
            <Overview feed={feed} lang={lang} selected={selected} pick={pick} />
            <details className="hmFoot">
              <summary>
                <ListChecks />
                {t('Metodo e ambiente', 'Method and environment')} ·{' '}
                {pilotCaps.map((n) => fmt(n)).join(' → ')} tok
              </summary>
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
                    'sulla versione alterata. Il pilot usa un agente locale e verificatori separati, senza rete.',
                    'on the altered version. The pilot uses a local agent and separate offline graders.',
                  )}
                </p>
              </details>
            </details>
            <section className="panel rBoard uTestBoard uTransfer">
              <div className="row">
                <h2>
                  <FlaskConical />
                  {transferNames[group]} · {t('Prove del pilot', 'Pilot tasks')}
                </h2>
                <a className="uLink" href={bank.source} target="_blank" rel="noreferrer">
                  {t('Fonte dei test', 'Task source')} <ArrowUpRight />
                </a>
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
              <details
                id="pilot-tests"
                className="pilotMethod"
                onToggle={(e) => explore(e.currentTarget.open)}
              >
                <summary>
                  {t('Esplora i test', 'Explore tests')} · {selected.id}
                </summary>
                {exploring && (
                  <TransferBrowser
                    key={group}
                    group={group}
                    lang={lang}
                    pilot
                    selectedId={selected.id}
                    onSelect={(id) => pick({ ...selected, id })}
                  />
                )}
              </details>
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
            </section>
            <NextNights names={names} group={group} lang={lang} feed={feed} />
          </div>
        }
      />
    </div>
  )
}
