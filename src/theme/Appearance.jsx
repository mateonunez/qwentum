import { useEffect, useRef, useState } from 'react'
import { Check, Monitor, Moon, Sun } from 'lucide-react'
import './appearance.css'

const key = 'qwentum.appearance'
const preference = value => ['light', 'system'].includes(value) ? value : 'dark'

export default function Appearance({ t }) {
  const [mode, setMode] = useState(() => preference(document.documentElement.dataset.appearance))
  const trigger = useRef(null)
  const menu = useRef(null)
  const options = [
    ['light', Sun, t('Chiaro', 'Light')],
    ['dark', Moon, t('Scuro', 'Dark')],
    ['system', Monitor, t('Sistema', 'System')],
  ]
  const [, Icon, label] = options.find(([id]) => id === mode)
  const title = t('Tema', 'Theme') + ' · ' + label

  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)')
    function apply() {
      const dark = mode === 'system' ? system.matches : mode === 'dark'
      document.documentElement.dataset.appearance = mode
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name=theme-color]').content = dark ? '#0a0c11' : '#f4f6fa'
    }
    function sync(event) {
      if (event.key === key || event.key === null) setMode(preference(event.newValue))
    }
    apply()
    document.documentElement.style.removeProperty('background-color')
    system.addEventListener('change', apply)
    window.addEventListener('storage', sync)
    return () => {
      system.removeEventListener('change', apply)
      window.removeEventListener('storage', sync)
    }
  }, [mode])

  function choose(id) {
    setMode(id)
    try { localStorage.setItem(key, id) } catch { /* Tab-only when storage is disabled. */ }
    menu.current.hidePopover()
    trigger.current.focus({ preventScroll: true })
  }

  return <>
    <button className="themeTrigger" ref={trigger} popoverTarget="appearance" title={title} aria-label={title}
      onClick={() => {
        const rect = trigger.current.getBoundingClientRect()
        menu.current.style.top = rect.bottom + 8 + 'px'
        menu.current.style.left = Math.max(8, rect.right - 180) + 'px'
      }}>
      <Icon />
    </button>
    <div id="appearance" ref={menu} popover="auto" role="group" aria-label={t('Tema', 'Theme')}>
      {options.map(([id, Symbol, name]) =>
        <button key={id} type="button" aria-pressed={mode === id} onClick={() => choose(id)}>
          <Symbol />{name}{mode === id && <Check />}
        </button>)}
    </div>
  </>
}
