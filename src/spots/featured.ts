export interface Point {
  id: string
  x: number
  y: number
}

export interface Area {
  left: number
  right: number
  top: number
  bottom: number
}

/** Cuánto más cerca tiene que estar otro spot para quitarle el sitio al actual. */
const STICKINESS = 0.85

/**
 * El spot más cercano al centro de la pantalla, en píxeles. Solo cuentan los que caben en `area`.
 * El actual tiene algo de ventaja: sin ella, dos spots a la misma distancia se alternarían sin parar.
 */
export function pickFeatured(
  points: readonly Point[],
  area: Area,
  center: { x: number; y: number },
  current: string | null,
): string | null {
  let best: string | null = null
  let shortest = Infinity
  for (const { id, x, y } of points) {
    if (x < area.left || x > area.right || y < area.top || y > area.bottom) continue
    const distance = Math.hypot(x - center.x, y - center.y) * (id === current ? STICKINESS : 1)
    if (distance < shortest) {
      best = id
      shortest = distance
    }
  }
  return best
}
