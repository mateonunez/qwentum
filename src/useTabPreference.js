import { useState } from 'react'

// Per-tab only. A second window can follow the live run independently.
export default function useTabPreference(key, initial, valid) {
  const name = 'qwentum.confirmation.' + key
  const [value, setValue] = useState(() => {
    try {
      const raw = sessionStorage.getItem(name)
      const stored = raw == null ? initial : JSON.parse(raw)
      return valid(stored) ? stored : initial
    } catch {
      return initial
    }
  })
  function update(next) {
    setValue(next)
    try {
      sessionStorage.setItem(name, JSON.stringify(next))
    } catch {
      /* Private browsing may disable storage. Keep the current selection in memory. */
    }
  }
  return [value, update]
}
