import { expect, test } from 'vitest'
import sources from '../../docs/spot-sources.md?raw'
import { CURATED_SPOTS } from './curated'
import { isSpot } from './logic'

test('hay al menos 20 spots en la ciudad de Barcelona y ningún id repetido', () => {
  expect(CURATED_SPOTS.filter((s) => s.city === 'Barcelona').length).toBeGreaterThanOrEqual(20)
  expect(new Set(CURATED_SPOTS.map((s) => s.id)).size).toBe(CURATED_SPOTS.length)
})

test('todos son válidos, fijos y tienen descripción', () => {
  const invalid = CURATED_SPOTS.filter((s) => !isSpot(s) || s.source !== 'curated' || !s.description)
  expect(CURATED_SPOTS).not.toHaveLength(0)
  expect(invalid).toEqual([])
})

test('todos están en el área de Barcelona', () => {
  const outside = CURATED_SPOTS.filter((s) => s.lat < 41.3 || s.lat > 41.48 || s.lng < 2.03 || s.lng > 2.28)
  expect(outside.map((s) => s.id)).toEqual([])
})

test('cada spot documenta su fuente', () => {
  const missing = CURATED_SPOTS.filter((s) => !new RegExp(`\\| ${s.id} \\|.*https://`).test(sources))
  expect(CURATED_SPOTS).not.toHaveLength(0)
  expect(missing.map((s) => s.id)).toEqual([])
})
