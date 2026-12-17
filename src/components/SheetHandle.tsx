import { useRef } from 'react'

/** Píxeles que hay que deslizar para que cuente como gesto y no como pulsación. */
const SWIPE = 20

/** Tirador del panel en móvil: se toca, o se desliza hacia arriba para abrir y hacia abajo para cerrar. */
export default function SheetHandle({ open, onChange }: { open: boolean; onChange(open: boolean): void }) {
  const start = useRef(0)
  const swiped = useRef(false)
  return (
    <button
      type="button"
      className="handle"
      aria-label={open ? 'Close list' : 'Open list'}
      onPointerDown={(event) => {
        start.current = event.clientY
        swiped.current = false
        event.currentTarget.setPointerCapture?.(event.pointerId)
      }}
      onPointerUp={(event) => {
        const distance = event.clientY - start.current
        swiped.current = Math.abs(distance) > SWIPE
        if (swiped.current) onChange(distance < 0)
      }}
      onClick={(event) => {
        // Tras deslizar, el navegador puede mandar también una pulsación. Con el teclado, detail es 0.
        if (swiped.current && event.detail > 0) return
        onChange(!open)
      }}
    />
  )
}
