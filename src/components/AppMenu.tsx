import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Icon from './Icon'

export type View = 'map' | 'videos'

const VIEWS: [View, string][] = [['map', 'Map'], ['videos', 'Videos']]

/** La barra de arriba: el nombre, las secciones y un menú con los ajustes. */
export default function AppMenu({ badge = false, view, onView, children }: {
  /** Hay algo pendiente dentro del menú. */
  badge?: boolean
  view: View
  onView(view: View): void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    // Al capturar: Leaflet no deja llegar hasta aquí algunas pulsaciones del mapa.
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <header ref={root} className="topbar">
      <h1>Skate Spots</h1>
      <nav className="views" aria-label="Sections">
        {VIEWS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-current={view === value ? 'page' : undefined}
            onClick={() => onView(value)}
          >
            {label}
          </button>
        ))}
      </nav>
      <button
        ref={button}
        type="button"
        className={badge ? 'menu-button badge' : 'menu-button'}
        aria-label="Settings"
        aria-expanded={open}
        aria-controls="settings"
        onClick={() => setOpen(!open)}
      >
        <Icon name="settings" />
      </button>
      <div
        id="settings"
        className={open ? 'menu open' : 'menu'}
        onClick={() => {
          if (!open) return
          setOpen(false)
          button.current?.focus()
        }}
      >
        {children}
      </div>
    </header>
  )
}
