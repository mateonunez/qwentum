import { useEffect, useState } from 'react'

export default function useReport(url, interval = 15000, watch = false) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let closed = false,
      timer
    async function load() {
      try {
        const res = await fetch(url, { cache: 'no-store' })
        if (!res.ok) throw Error()
        const d = await res.json()
        if (!Array.isArray(d.arms)) throw Error()
        if (closed) return
        setData(d)
        setFailed(false)
        if (interval === 0 || (!watch && d.status === 'complete')) return
      } catch {
        if (!closed) setFailed(true)
      }
      if (!closed) timer = setTimeout(load, interval || 5000)
    }
    load()
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [url, interval, watch])

  return [data, failed]
}
