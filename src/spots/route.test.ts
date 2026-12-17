import { expect, test } from 'vitest'
import { CURATED_SPOTS } from './curated'
import { distanceBetween } from './logic'
import { MAX_STOPS, routeUrl, shortestOrder } from './route'
import type { Coordinates } from './types'

const at = (lng: number) => ({ lat: 41, lng })
const lengthOf = (stops: Coordinates[]) =>
  stops.slice(1).reduce((sum, stop, index) => sum + distanceBetween(stops[index], stop), 0)

test('ordena desde donde está la persona', () => {
  expect(shortestOrder([at(3), at(1), at(2)], at(0))).toEqual([at(1), at(2), at(3)])
})
test('sin ubicación empieza por el primer spot elegido', () => {
  expect(shortestOrder([at(3), at(1), at(2)])).toEqual([at(3), at(2), at(1)])
})
test('ir siempre al más cercano no es lo más corto, y encuentra el mejor', () => {
  // Desde 0, el más cercano es 1; pero conviene hacer antes el de la izquierda.
  expect(shortestOrder([at(1), at(-1.2), at(5)], at(0))).toEqual([at(-1.2), at(1), at(5)])
})
test('funciona con ninguno, con uno y con dos en el mismo sitio', () => {
  expect(shortestOrder([], at(0))).toEqual([])
  expect(shortestOrder([])).toEqual([])
  expect(shortestOrder([at(1)])).toEqual([at(1)])
  expect(shortestOrder([at(1), at(1)], at(0))).toHaveLength(2)
})
test('con el máximo de spots reales no pierde ninguno y no alarga el recorrido', () => {
  const stops = CURATED_SPOTS.slice(0, MAX_STOPS)
  const order = shortestOrder(stops)
  expect(new Set(order)).toEqual(new Set(stops))
  expect(order[0]).toBe(stops[0])
  expect(lengthOf(order)).toBeLessThanOrEqual(lengthOf(stops))
})

test('mide lo mismo que el mejor de todos los órdenes posibles', () => {
  const stops = CURATED_SPOTS.slice(5, 11)
  const orders = (rest: Coordinates[]): Coordinates[][] =>
    rest.length === 0 ? [[]] : rest.flatMap((first) => orders(rest.filter((stop) => stop !== first)).map((tail) => [first, ...tail]))
  const start = { lat: 41.39, lng: 2.17 }
  const best = Math.min(...orders(stops).map((order) => lengthOf([start, ...order])))
  expect(lengthOf([start, ...shortestOrder(stops, start)])).toBeCloseTo(best, 6)
})

const params = (stops: Coordinates[], fromHere: boolean) =>
  Object.fromEntries(new URL(routeUrl(stops, fromHere)).searchParams)

test('desde la ubicación, Google decide el origen', () => {
  expect(params([at(1), at(2), at(3)], true)).toEqual({ api: '1', travelmode: 'walking', destination: '41,3', waypoints: '41,1|41,2' })
})
test('sin ubicación, el origen es la primera parada', () => {
  expect(params([at(1), at(2), at(3)], false)).toEqual({ api: '1', travelmode: 'walking', origin: '41,1', destination: '41,3', waypoints: '41,2' })
  expect(params([at(1), at(2)], false)).toEqual({ api: '1', travelmode: 'walking', origin: '41,1', destination: '41,2' })
})
test('con una sola parada es el destino', () => {
  expect(params([at(1)], false)).toEqual({ api: '1', travelmode: 'walking', destination: '41,1' })
})
test('con el máximo cabe en lo que admite Google', () => {
  const stops = Array.from({ length: MAX_STOPS }, (_, i) => ({ lat: -41.123456789012, lng: -120.12345678901 - i }))
  const url = routeUrl(stops, true)
  expect(new URL(url).searchParams.get('waypoints')!.split('|')).toHaveLength(9)
  expect(url.length).toBeLessThan(2048)
})
