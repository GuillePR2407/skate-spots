import { distanceBetween } from './logic'
import type { Coordinates } from './types'

/** Lo máximo que admite un enlace de Google Maps: nueve paradas intermedias y el destino. */
export const MAX_STOPS = 10

/** En el navegador de un móvil, Google solo garantiza tres paradas intermedias y el destino. */
export const SAFE_STOPS_ON_PHONE = 4

/**
 * El orden con el recorrido más corto en línea recta. Empieza en `start` o, si no se sabe dónde está la
 * persona, en la primera parada.
 *
 * Algoritmo de Held-Karp: para cada grupo de paradas y cada final posible guarda solo el mejor recorrido. Con diez
 * tarda siempre lo mismo, unos pocos milisegundos; probar todos los órdenes podía pasar de 100.
 */
export function shortestOrder<T extends Coordinates>(stops: readonly T[], start?: Coordinates | null): T[] {
  const count = stops.length
  if (count < 2) return [...stops]
  // Cada grupo es un número con un bit por parada.
  const everyone = (1 << count) - 1
  const metres = stops.map((from) => stops.map((to) => distanceBetween(from, to)))
  const shortest = Array.from({ length: everyone + 1 }, () => stops.map(() => Infinity))
  const before = Array.from({ length: everyone + 1 }, () => stops.map(() => -1))

  if (start) stops.forEach((stop, index) => { shortest[1 << index][index] = distanceBetween(start, stop) })
  else shortest[1][0] = 0

  for (let group = 1; group < everyone; group++) {
    for (let last = 0; last < count; last++) {
      if (shortest[group][last] === Infinity) continue
      for (let next = 0; next < count; next++) {
        if (group & (1 << next)) continue
        const bigger = group | (1 << next)
        const total = shortest[group][last] + metres[last][next]
        if (total >= shortest[bigger][next]) continue
        shortest[bigger][next] = total
        before[bigger][next] = last
      }
    }
  }

  // De la última parada hacia atrás.
  const order: T[] = []
  let group = everyone
  let last = shortest[everyone].indexOf(Math.min(...shortest[everyone]))
  while (last !== -1) {
    order.unshift(stops[last])
    const previous = before[group][last]
    group ^= 1 << last
    last = previous
  }
  return order
}

const text = ({ lat, lng }: Coordinates) => `${lat},${lng}`

/**
 * Ruta en Google Maps, en el orden recibido. Con `fromHere`, Google empieza donde esté la persona; si no, en la
 * primera parada. Con una sola parada siempre empieza donde esté. Sale andando, y allí se puede cambiar.
 */
export function routeUrl(stops: readonly Coordinates[], fromHere: boolean): string {
  const points = stops.map(text)
  const url = new URL('https://www.google.com/maps/dir/?api=1&travelmode=walking')
  if (!fromHere && points.length > 1) url.searchParams.set('origin', points.shift()!)
  url.searchParams.set('destination', points.pop()!)
  if (points.length > 0) url.searchParams.set('waypoints', points.join('|'))
  return url.href
}
