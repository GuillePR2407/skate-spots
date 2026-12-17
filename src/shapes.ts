import type { CSSProperties } from 'react'
import type { SpotType } from './spots/types'

/** Suficientes para que las curvas se vean lisas en la imagen grande. */
const POINTS = 120

type Outline = (angle: number) => [x: number, y: number]

/** Recorte CSS ajustado a su caja. Todos tienen los mismos puntos: así el navegador puede pasar de uno a otro. */
function polygon(outline: Outline): string {
  const points = Array.from({ length: POINTS }, (_, index) => outline((index / POINTS) * 2 * Math.PI))
  const reach = Math.max(...points.flat().map(Math.abs))
  const percent = (value: number) => `${(50 + (value / reach) * 50).toFixed(2)}%`
  return `polygon(${points.map(([x, y]) => `${percent(x)} ${percent(y)}`).join(', ')})`
}

/** Círculo con ondas en el borde. `turn` gira la forma, en grados. */
const wavy = (waves: number, depth: number, turn = 0): Outline => (angle) => {
  const radius = 1 + depth * Math.cos(waves * (angle - (turn * Math.PI) / 180))
  return [radius * Math.cos(angle), radius * Math.sin(angle)]
}

/** Cuadrado de esquinas redondas, inclinado. */
const slanted: Outline = (angle) => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const radius = (Math.abs(cos) ** 5 + Math.abs(sin) ** 5) ** (-1 / 5)
  return [radius * (cos - 0.14 * sin), radius * sin]
}

export const CIRCLE = polygon(wavy(0, 0))

/** Cada tipo de spot tiene su forma, inspiradas en las de Material 3 Expressive. */
export const SHAPES: Record<SpotType, string> = {
  plaza: polygon(wavy(4, 0.13, 45)),
  street: polygon(slanted),
  skatepark: polygon(wavy(8, 0.06)),
  bowl: polygon(wavy(6, 0.055, 30)),
  diy: polygon(wavy(12, 0.075)),
}

/** Deja las formas en variables CSS, para que styles.css decida cuándo usarlas. */
export const shapeStyle = (type: SpotType) => ({ '--circle': CIRCLE, '--shape': SHAPES[type] }) as CSSProperties
