import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const EXIT = 200

/**
 * Conserva un momento el último valor para que pueda salir con una transición. `keep` dice si todavía se
 * puede enseñar: un spot borrado, o de una cuenta ya cerrada, desaparece en el acto.
 */
export function useLeaving<T>(value: T | undefined, keep: (last: T) => boolean): { shown?: T; leaving: boolean } {
  const [last, setLast] = useState(value)
  if (value !== undefined && value !== last) setLast(value)
  const leaving = value === undefined && last !== undefined
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLast(undefined), EXIT)
    return () => clearTimeout(timer)
  }, [leaving])
  return leaving && !keep(last) ? { leaving: false } : { shown: value ?? last, leaving }
}

/** Cuando cambia el orden de una lista, cada fila se desliza desde donde estaba. `order` identifica el orden. */
export function useSlidingRows(list: RefObject<HTMLElement | null>, order: string) {
  const tops = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const rows = [...(list.current?.children ?? [])] as HTMLElement[]
    const previous = tops.current
    tops.current = new Map(rows.map((row) => [row.dataset.id ?? '', row.offsetTop]))
    if (prefersStill()) return
    for (const row of rows) {
      const before = previous.get(row.dataset.id ?? '')
      if (before === undefined || before === row.offsetTop) continue
      row.animate([{ transform: `translateY(${before - row.offsetTop}px)` }, { transform: 'none' }], {
        duration: 400,
        easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
      })
    }
  }, [list, order])
}
