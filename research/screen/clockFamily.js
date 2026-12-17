import study from '../../benchmark/redux-clock-v1.json' with { type: 'json' }
import family from '../../benchmark/redux-clock-v2.json' with { type: 'json' }

export { study, family }
export const phaseSize = Object.keys(study.sources).length * study.eachPhasePerSubject
export const candidates = Object.keys(family.members)

// Keep shared controls on the same draw. A parent can be a control without
// becoming an additional claim in the family.
export function clockRoster(picked) {
  if (!Array.isArray(picked) || !picked.length ||
    picked.some(id => !candidates.includes(id)) || new Set(picked).size !== picked.length)
    throw Error('Invalid confirmation roster')
  const ids = candidates.filter(id => picked.includes(id))
  const variants = [...new Set(['Original', 'Deadline', ...ids.map(id => family.members[id].control), ...ids])]
  const controls = variants.filter(id => !ids.includes(id))
  const clocks = {}
  let ms = 0
  for (const [lane, cap] of Object.entries(study.caps)) {
    const ref = study.timing[lane]
    clocks[lane] = { Deadline: cap - study.reserve }
    // Estimate Deadline as Original and each fixed clock as its matched edit.
    let panel = 2 * ref.originalMs
    for (const id of variants) {
      const item = family.members[id]
      if (!item) continue
      const { fixed, ms: time } = item.timing[lane]
      panel += time
      if (item.goal === 'speed' && ids.includes(id)) {
        clocks[lane][item.control] = fixed
        panel += time
      }
    }
    ms += (2 * phaseSize * panel) / ref.questions
  }
  return { picked: ids, variants, controls, clocks, hours: ms / 3600000,
    trials: 2 * phaseSize * variants.length * Object.keys(study.caps).length }
}
