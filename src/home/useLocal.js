import { useEffect, useState } from 'react'
import { localRead } from '../unifiedView.js'

export default function useLocal(path, revision) {
  const [record, set] = useState(null)
  useEffect(() => {
    if (!path || !import.meta.env.DEV) return
    const req = new AbortController()
    localRead(path, req.signal)
      .then((data) => {
        if (!req.signal.aborted) set({ path, data })
      })
      .catch(() => {
        if (!req.signal.aborted) set({ path, error: true })
      })
    return () => req.abort()
  }, [path, revision])
  return record?.path === path ? record : null
}
