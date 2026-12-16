import { expect, test } from 'vitest'
import sources from '../../docs/spot-sources.md?raw'
import { CURATED_SPOTS } from './curated'
import { isSpot } from './logic'

test('hay entre 20 y 30 spots con id único', () => {
  expect(CURATED_SPOTS.length).toBeGreaterThanOrEqual(20)
  expect(CURATED_SPOTS.length).toBeLessThanOrEqual(30)
  expect(new Set(CURATED_SPOTS.map((s) => s.id)).size).toBe(CURATED_SPOTS.length)
})

test('todos son válidos, fijos y tienen descripción', () => {
  const invalid = CURATED_SPOTS.filter((s) => !isSpot(s) || s.source !== 'curated' || !s.description)
  expect(CURATED_SPOTS).not.toHaveLength(0)
  expect(invalid).toEqual([])
})

test('cada spot documenta su fuente', () => {
  const missing = CURATED_SPOTS.filter((s) => !new RegExp(`\\| ${s.id} \\|.*https://`).test(sources))
  expect(CURATED_SPOTS).not.toHaveLength(0)
  expect(missing.map((s) => s.id)).toEqual([])
})
