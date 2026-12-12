import { useEffect, useState } from 'react'
import { Battery, BatteryCharging, ChevronDown, Cpu } from 'lucide-react'
import limits from '../benchmark/unified-budget.json'
import { currentSample, localRead, duration } from './unifiedView'

function useMac(active) {
  const [sample, setSample] = useState(null)
  useEffect(() => {
    if (active || !import.meta.env.DEV) return
    const controller = new AbortController()
    let timer,
      pending = false
    async function read() {
      if (document.hidden || controller.signal.aborted || pending) return
      pending = true
      try {
        const next = await localRead('system', controller.signal)
        if (!controller.signal.aborted) setSample(next)
      } catch {
        if (!controller.signal.aborted) setSample(null)
      }
      pending = false
      if (!controller.signal.aborted) timer = setTimeout(read, limits.sampleSeconds * 1000)
    }
    function resume() {
      clearTimeout(timer)
      if (!document.hidden) read()
    }
    read()
    document.addEventListener('visibilitychange', resume)
    return () => {
      controller.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [active])
  return sample
}

export default function ResourceStrip({ lang, data }) {
  const { t, fmt } = lang
  const profile = data?.profile ?? limits
  const active = ['calibrating', 'running'].includes(data?.status)
  const local = useMac(!data || active)
  const run = data?.resources
  const system = currentSample(active ? run : local, Date.now(), profile.sampleSeconds)
  const pressure = {
    normal: t('normale', 'normal'),
    warning: t('elevata', 'warning'),
    critical: t('critica', 'critical'),
  }
  const memory = (v) => (v == null ? '—' : fmt(v / 1024, 1) + ' GiB')
  const percent = (v) => (v == null ? '—' : fmt(v) + '%')
  const power = system?.charging ? t('In carica', 'Charging') : t('Batteria', 'Battery')
  const BatteryIcon = system?.charging ? BatteryCharging : Battery
  const time = system ? new Date(system.sampledAt).toLocaleTimeString(t('it-IT', 'en-GB')) : '—'
  const rate = active && system ? run?.tokensPerSecond : null
  return (
    <details
      className="uStrip"
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.open = false
      }}
    >
      <summary aria-label={t('Consumo del Mac e metriche di Ultima', 'Mac usage and Ultima metrics')}>
        <span className="uMachine">
          <span className="uHost">
            <Cpu /> Mac
          </span>
          <span>
            GPU <b>{percent(system?.devicePct)}</b>
          </span>
          <span>
            RAM <b>{memory(system?.ramMiB)}</b>
          </span>
          <span className="uWide">
            Swap <b>{memory(system?.swapMiB)}</b>
          </span>
          <span className={'uPressure ' + (system?.pressure ?? '')}>
            {t('Pressione', 'Pressure')} <b>{pressure[system?.pressure] ?? '—'}</b>
          </span>
          <span className="uPower" title={power} aria-label={power + ' ' + percent(system?.batteryPct)}>
            <BatteryIcon className={system?.charging ? 'gain' : ''} />
            <b>{percent(system?.batteryPct)}</b>
          </span>
        </span>
        <span className="uEngine">
          <span>
            {t('Attivo', 'Duty')}{' '}
            <b>{run?.observedDuty != null && active && system ? percent(run.observedDuty * 100) : '—'}</b> /{' '}
            {percent(profile.duty * 100)}
          </span>
          <span>
            <b>{rate == null ? '—' : fmt(rate, 1)}</b> tok/s
          </span>
          <span className="uWide">
            {t('Lavoro', 'Work')} <b>{duration(run?.workSeconds)}</b>
          </span>
          <span className="uStamp">{system ? time : t('In attesa', 'Waiting')}</span>
        </span>
        <ChevronDown />
      </summary>
      <div className="uResourceInfo">
        <div>
          <strong>
            {t('Intero Mac', 'Whole Mac')} · {time}
          </strong>
          <p>
            {system
              ? t(
                  'RAM stimata da pagine anonime, memoria wired e compressore. I valori includono le altre app.',
                  'RAM estimates include anonymous pages, wired memory and the compressor. Readings include other apps.',
                )
              : t(
                  'Nessuna lettura recente del Mac. Le misure a riposo sono disponibili solo sul server locale.',
                  'No recent Mac reading. Idle measurements require the local server.',
                )}
          </p>
          <p>
            {power} {percent(system?.batteryPct)} · Swap {memory(system?.swapMiB)} ·{' '}
            {t('Pressione memoria', 'Memory pressure')} {pressure[system?.pressure] ?? '—'}
          </p>
        </div>
        <div>
          <strong>
            Qwen4 · {profile.workers} {t('processo', 'worker')} · {t('contesto', 'context')}{' '}
            {fmt(profile.context)}
          </strong>
          <p>
            {t(
              'Tempo attivo misurato / obiettivo. A 20 ms di lavoro seguono 20 ms di pausa. Sono possibili picchi GPU al 100%. Con pressione critica il test si ferma.',
              'Measured duty / target. 20 ms of work is followed by 20 ms of rest. GPU can peak at 100%. Critical memory pressure stops the run.',
            )}
          </p>
        </div>
        <div>
          <strong>
            {t('Sessione motore', 'Engine session')} · {run?.tokens == null ? '—' : fmt(run.tokens)} token
            {t('', 's')}
          </strong>
          <p>
            {t(
              'Velocità media sulle richieste, incluse calibrazione e pause. La classifica esclude pause e monitoraggio.',
              'Mean request throughput includes calibration and rest. Rankings exclude rest and monitoring.',
            )}
          </p>
          <p>
            {t('Lavoro', 'Work')} {duration(run?.workSeconds)} · {t('Pausa', 'Rest')}{' '}
            {duration(run?.pauseSeconds)} · {t('Monitoraggio', 'Monitoring')} {duration(run?.monitorSeconds)}
          </p>
        </div>
      </div>
    </details>
  )
}
