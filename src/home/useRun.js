import { useEffect, useState } from 'react'
import { localRead } from '../unifiedView.js'
import { fresh } from './benchWorkspace.js'

export function useRun(plan) {
  const [record, set] = useState(null)
  const [cycle, update] = useState(0)
  const [request, requested] = useState(null)
  const digest = plan?.digest
  useEffect(() => {
    if (!import.meta.env.DEV || !digest) return
    let timer,
      reading = false
    const req = new AbortController()
    async function read() {
      if (reading || req.signal.aborted) return
      reading = true
      let delay = 5000
      try {
        const { live, pending, failed, other, gpqaWorker, installation } = await localRead('bench/' + digest, req.signal)
        if (req.signal.aborted) return
        const feed = fresh(live, digest)
        if (plan.version === 12 && feed?.state === 'running') delay = 1000
        if (live && !feed) throw Error('Run identity mismatch')
        set({ digest, feed, pending, failed, other, gpqaWorker, installation, loaded: true })
        requested((prev) =>
          prev &&
          (Date.now() - prev.at > 30000 ||
            (prev.pause ? feed?.state === 'paused' : pending || feed?.state === 'running'))
            ? null
            : prev,
        )
      } catch {
        if (req.signal.aborted) return
        set((prev) => ({
          digest,
          error: true,
          feed: prev?.digest === digest && prev.feed ? { ...prev.feed, state: 'stale', current: null } : null,
        }))
      } finally {
        reading = false
        if (!req.signal.aborted) timer = setTimeout(read, document.hidden ? 30000 : delay)
      }
    }
    function resume() {
      if (!document.hidden) {
        clearTimeout(timer)
        read()
      }
    }
    document.addEventListener('visibilitychange', resume)
    read()
    return () => {
      req.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [digest, cycle, plan?.version])
  const refresh = (pause) => {
    requested({ pause, at: Date.now() })
    update((c) => c + 1)
  }
  return { ...(record?.digest === digest ? record : {}), refresh, request }
}
