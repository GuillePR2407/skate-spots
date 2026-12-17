import { expect, test } from 'vitest'
import { CIRCLE, SHAPES } from './shapes'

const points = (shape: string) =>
  shape
    .slice('polygon('.length, -1)
    .split(', ')
    .map((point) => point.split(' ').map(parseFloat))

test('todas las formas tienen los mismos puntos, para poder pasar de una a otra', () => {
  for (const shape of Object.values(SHAPES)) expect(points(shape)).toHaveLength(points(CIRCLE).length)
})

test('cada forma llena su caja sin salirse', () => {
  for (const shape of [CIRCLE, ...Object.values(SHAPES)]) {
    const all = points(shape).flat()
    expect(Math.min(...all)).toBeCloseTo(0, 0)
    expect(Math.max(...all)).toBeCloseTo(100, 0)
  }
})

test('cada tipo de spot tiene una forma distinta', () => {
  expect(new Set(Object.values(SHAPES)).size).toBe(Object.keys(SHAPES).length)
})
