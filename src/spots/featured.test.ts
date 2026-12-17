import { expect, test } from 'vitest'
import { pickFeatured } from './featured'

const area = { left: 50, right: 250, top: 100, bottom: 300 }
const center = { x: 150, y: 200 }
const pick = (points: [string, number, number][], current: string | null = null) =>
  pickFeatured(points.map(([id, x, y]) => ({ id, x, y })), area, center, current)

test('elige el más cercano al centro', () => {
  expect(pick([['lejos', 240, 290], ['cerca', 160, 210]])).toBe('cerca')
})
test('no elige ninguno si no cabe su imagen en la pantalla', () => {
  expect(pick([])).toBeNull()
  expect(pick([['borde', 20, 200], ['arriba', 150, 90]])).toBeNull()
})
test('no alterna entre dos spots casi a la misma distancia', () => {
  expect(pick([['a', 150, 300], ['b', 150, 105]], 'a')).toBe('a')
  expect(pick([['a', 150, 300], ['b', 150, 105]])).toBe('b')
})
test('cambia cuando el otro está claramente más cerca', () => {
  expect(pick([['a', 150, 300], ['b', 150, 190]], 'a')).toBe('b')
})
