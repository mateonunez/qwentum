import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { hypothesisHelp, metricHelp } from './ultimaHelp.js'
import './ultima-tips.css'

const dictionaries = [0, 1].map((i) => {
  const t = (...labels) => labels[i]
  return { ...hypothesisHelp(t), ...metricHelp(t) }
})

// The label remains visible and the explanation is available to screen readers at rest.
export function hint(t, key, label, focusable = true) {
  const description = dictionaries[t(0, 1)][key]
  return description
    ? {
        'data-u-tip': label,
        'aria-description': description,
        ...(focusable ? { tabIndex: 0 } : {}),
      }
    : {}
}

// A single floating layer serves the whole dashboard, outside nested scroll containers.
export default function UltimaTips() {
  const ref = useRef(null)
  useEffect(() => {
    const tip = ref.current
    let anchor,
      timer,
      pinned = false
    const changes = new MutationObserver(refresh)
    const visibility = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.target === anchor && !e.isIntersecting)) close()
    })
    function close() {
      clearTimeout(timer)
      changes.disconnect()
      visibility.disconnect()
      tip.hidden = true
      anchor = null
      pinned = false
    }
    function refresh() {
      if (!anchor?.isConnected || !anchor.dataset.uTip) return close()
      tip.querySelector('strong').textContent = anchor.dataset.uTip
      tip.querySelector('span').textContent = anchor.getAttribute('aria-description')
      const note = tip.querySelector('small')
      note.hidden = !pinned
      if (pinned) {
        const it = anchor.closest('[lang]')?.lang === 'it'
        note.textContent = matchMedia('(pointer: coarse)').matches
          ? (it ? 'Fissato · Tocca fuori per chiudere' : 'Pinned · Tap outside to close')
          : (it ? 'Fissato · Esc per chiudere' : 'Pinned · Esc to close')
      }
      place()
    }
    function place() {
      if (!anchor) return
      const box = anchor.getBoundingClientRect()
      const { width, height } = tip.getBoundingClientRect()
      const center = box.left + box.width / 2
      const left = Math.min(window.innerWidth - width - 12, Math.max(12, center - width / 2))
      const above = box.top > height + 18
      const top = above ? box.top - height - 8 : box.bottom + 8
      tip.style.left = left + 'px'
      tip.style.top = Math.max(8, Math.min(top, window.innerHeight - height - 8)) + 'px'
      tip.style.setProperty('--bridge', center - left + 'px')
      tip.dataset.side = above ? 'above' : 'below'
    }
    function open(target, pin = false) {
      if (!target.isConnected) return
      close()
      pinned = pin
      anchor = target
      tip.hidden = false
      refresh()
      changes.observe(target, { attributes: true, attributeFilter: ['data-u-tip', 'aria-description'] })
      visibility.observe(target)
    }
    function show(e) {
      if (tip.contains(e.target)) return clearTimeout(timer)
      if (pinned || (e.type === 'pointerover' && e.pointerType === 'touch')) return
      const target = e.target.closest?.('[data-u-tip]')
      if (!target) return
      clearTimeout(timer)
      if (anchor === target) return
      if (e.type === 'pointerover') timer = setTimeout(() => open(target), 150)
      else open(target)
    }
    function leave(e) {
      if (pinned) return
      const part = e.target.closest?.('[data-u-tip],.uTooltip')
      if (
        !part ||
        (e.relatedTarget instanceof Node && (part.contains(e.relatedTarget) || tip.contains(e.relatedTarget)))
      )
        return
      clearTimeout(timer)
      timer = setTimeout(close, 300)
    }
    function toggle(e) {
      if (tip.contains(e.target)) return
      const target = e.target.closest?.('[data-u-tip]')
      if (!target || target.hasAttribute('data-u-preview') || (target === anchor && pinned)) return close()
      open(target, true)
    }
    function press(e) {
      if (e.key === 'Escape' || e.key === 'Tab' || (pinned && e.target === anchor &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key))) close()
      if (
        (e.key === 'Enter' || e.key === ' ') &&
        e.target.matches?.('[data-u-tip][tabindex]:not(button):not(a)')
      ) {
        e.preventDefault()
        toggle(e)
      }
    }
    function outside(e) {
      if (!tip.contains(e.target) && !anchor?.contains(e.target)) close()
    }
    const events = {
      pointerover: show,
      pointerout: leave,
      focusin: show,
      focusout: leave,
      pointerdown: outside,
      click: toggle,
      keydown: press,
      scroll: place,
    }
    for (const [type, handler] of Object.entries(events)) document.addEventListener(type, handler, true)
    window.addEventListener('resize', place)
    return () => {
      close()
      for (const [type, handler] of Object.entries(events)) document.removeEventListener(type, handler, true)
      window.removeEventListener('resize', place)
    }
  }, [])
  return createPortal(
    <div ref={ref} className="uTooltip" role="tooltip" hidden>
      <strong />
      <span />
      <small hidden />
    </div>,
    document.body,
  )
}
