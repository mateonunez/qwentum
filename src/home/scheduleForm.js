const day = 86400

export const isPlanned = slot => ['scheduled','reserved','missed','inactive','expired'].includes(slot?.state)
export const isLocked = (slot, now) => slot?.state === 'scheduled' && slot.start - now <= 30 ||
  slot?.state === 'inactive' && slot.start - now <= 30 && now < slot.start + 60

// datetime-local has no offset. Round-trip wall times to reject missing minutes
// in spring and repeated minutes in autumn before requesting a unique instant.
export function localMinute(seconds) {
  const d = new Date(seconds * 1000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16)
}

function instant(value) {
  const date = new Date(value)
  const seconds = date.getTime() / 1000
  if (!Number.isFinite(seconds) || localMinute(seconds) !== value) return null
  const tomorrow = new Date((seconds + day) * 1000)
  const extra = tomorrow.getTimezoneOffset() - date.getTimezoneOffset()
  if (extra > 0 && localMinute(seconds + extra * 60) === value) return null
  return seconds
}

export function initialWindow(slot, now) {
  if (isPlanned(slot) && slot.start > now) return { start:localMinute(slot.start), deadline:localMinute(slot.deadline) }
  const start = Math.ceil((now + 300) / 900) * 900
  const end = new Date(start * 1000)
  end.setHours(8,0,0,0)
  if (end.getTime() / 1000 <= start) end.setDate(end.getDate() + 1)
  return { start:localMinute(start), deadline:localMinute(Math.min(start + day, end.getTime() / 1000)) }
}

export function checkWindow(fields, slot, schedules, official, now) {
  const start = instant(fields.start)
  const deadline = instant(fields.deadline)
  if (start === null || deadline === null) return { issue:'clock' }
  if (start < now + 60 || start > now + 30 * day) return { issue:'start' }
  if (deadline <= start || deadline > start + day) return { issue:'deadline' }
  if (isPlanned(slot) && start === slot.start && deadline === slot.deadline) return { issue:'same' }
  const overlap = !official && schedules.find(other =>
    other.id !== slot?.id && ['scheduled','starting','running','inactive'].includes(other.state) &&
    other.start < deadline && start < other.deadline)
  if (overlap) return { issue:'conflict', overlap }
  return { start, deadline, zone:Intl.DateTimeFormat().resolvedOptions().timeZone }
}

// Propose an equal-length window after the conflict. The operator still has to
// accept the new times, and moving the window always clears approval.
export function afterConflicts(fields, slot, schedules, now) {
  const duration = instant(fields.deadline) - instant(fields.start)
  let next = fields
  for (let i=0; i<=schedules.length; ++i) {
    const result = checkWindow(next,slot,schedules,false,now)
    if (!result.overlap) return result.issue || next === fields ? null : next
    const start = result.overlap.deadline + 60
    next = { start:localMinute(start), deadline:localMinute(start + duration) }
  }
  return null
}
