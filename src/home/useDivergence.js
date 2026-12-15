import { useMemo } from 'react'
import shortPlan from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import longPlan from '../../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import { linkedPanels } from './divergence.js'
import { useRun } from './useRun.js'

// Long can only be released after all seven controls and candidates have finished.
export function useDivergence(enabled, parent) {
  const short = useRun(enabled ? shortPlan : null)
  const long = useRun(enabled && parent?.state === 'complete' ? longPlan : null)
  const supplements = useMemo(() => linkedPanels(parent, short.feed, long.feed), [parent, short.feed, long.feed])
  return { short, long, supplements }
}
