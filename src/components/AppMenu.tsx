import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Icon from './Icon'

/**
 * El nombre de la aplicación y sus ajustes. En móvil, el nombre es el botón que los abre en un menú;
 * con más sitio, styles.css esconde el botón y los deja siempre a la vista.
 */
export default function AppMenu({ badge = false, children }: {
  /** Hay algo pendiente dentro del menú. */
  badge?: boolean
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
    <header ref={root}>
      <div className="brand">
        <h1>Skate Spots</h1>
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
      </div>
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
