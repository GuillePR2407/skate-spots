import { describe, expect, test } from 'vitest'
import { distanceBetween, filterSpots, findNearby, formatDistance, isSpot, isSuggested, sortByDistance, validateDraft } from './logic'
import { NO_FILTERS } from './types'
import type { Spot, SpotDraft, SpotFilters } from './types'

const draft: SpotDraft = {
  name: 'Plaza', city: '', country: '', lat: 1, lng: 2, type: 'plaza', status: 'active', description: '', obstacles: [],
}
const macba: Spot = { ...draft, id: 'macba', name: 'MACBA', city: 'Barcelona', obstacles: ['ledge', 'stairs'], source: 'curated' }
const filters = (change: Partial<SpotFilters>): SpotFilters => ({ ...NO_FILTERS, ...change })
const malaga: Spot = { ...draft, id: 'm', name: 'Ruben Alcantara', city: 'Málaga', type: 'skatepark', source: 'user' }
const all = [macba, malaga]

describe('filterSpots', () => {
  test('ignora tildes', () => expect(filterSpots(all, filters({ query: 'malaga' }))).toEqual([malaga]))
  test.each(['MACBA', ' macba '])('ignora mayúsculas y espacios: "%s"', (q) =>
    expect(filterSpots(all, filters({ query: q }))).toEqual([macba]))
  test('combina texto y tipo', () => {
    expect(filterSpots(all, filters({ query: 'a', types: ['skatepark'] }))).toEqual([malaga])
    expect(filterSpots(all, filters({ query: 'macba', types: ['skatepark'] }))).toEqual([])
  })
  test('sin filtros devuelve todo', () => expect(filterSpots(all, NO_FILTERS)).toEqual(all))
  test('con varios tipos vale cualquiera', () => {
    expect(filterSpots(all, filters({ types: ['plaza', 'skatepark'] }))).toEqual(all)
    expect(filterSpots(all, filters({ types: ['plaza', 'diy'] }))).toEqual([macba])
  })
  test('con varios obstáculos hacen falta todos', () => {
    expect(filterSpots(all, filters({ obstacles: ['stairs'] }))).toEqual([macba])
    expect(filterSpots(all, filters({ obstacles: ['stairs', 'ledge'] }))).toEqual([macba])
    expect(filterSpots(all, filters({ obstacles: ['stairs', 'bowl'] }))).toEqual([])
  })
})

test('mide la distancia en metros', () =>
  expect(distanceBetween({ lat: 41.38276, lng: 2.16707 }, { lat: 41.38566, lng: 2.16394 })).toBeCloseTo(415, -1))

test.each([[0, '0 m'], [847, '850 m'], [994, '990 m'], [996, '1.0 km'], [1234, '1.2 km'], [9960, '10 km'], [12400, '12 km']])(
  'escribe %d metros como %s', (metres, text) => expect(formatDistance(metres)).toBe(text))

describe('sortByDistance', () => {
  const at = (id: string, lat: number, lng: number): Spot => ({ ...macba, id, lat, lng })
  const ids = (spots: Spot[]) => spots.map((s) => s.id)

  test('pone primero el más cercano y no altera la lista original', () => {
    const spots = [at('lejos', 41.5, 2.3), at('cerca', 41.39, 2.17), at('medio', 41.41, 2.2)]
    expect(ids(sortByDistance(spots, { lat: 41.387, lng: 2.17 }))).toEqual(['cerca', 'medio', 'lejos'])
    expect(ids(spots)).toEqual(['lejos', 'cerca', 'medio'])
  })
  test('tiene en cuenta que un grado de longitud mide menos que uno de latitud', () =>
    expect(ids(sortByDistance([at('norte', 60.8, 0), at('este', 60, 1)], { lat: 60, lng: 0 }))).toEqual(['este', 'norte']))
  test('mide bien al cruzar el antimeridiano', () =>
    expect(ids(sortByDistance([at('a', 0, 170), at('b', 0, -179)], { lat: 0, lng: 179 }))).toEqual(['b', 'a']))
})

describe('validateDraft', () => {
  test('rechaza un nombre con solo espacios', () =>
    expect(validateDraft({ ...draft, name: '   ' })).toEqual({
      ok: false, errors: { name: 'Give the spot a name' },
    }))
  test.each([[370, 10], [-190, 170], [180, -180], [2.17, 2.17]])('normaliza la longitud %d a %d', (lng, expected) => {
    const result = validateDraft({ ...draft, lng })
    expect(result.ok && result.draft.lng).toBe(expected)
  })
  test.each([91, NaN])('rechaza la latitud %d', (lat) => {
    const result = validateDraft({ ...draft, lat })
    expect(!result.ok && result.errors.lat).toBeTruthy()
  })
  test('rechaza una longitud no finita', () => {
    const result = validateDraft({ ...draft, lng: NaN })
    expect(!result.ok && result.errors.lng).toBeTruthy()
  })
  test('recorta los textos y acepta ciudad y país vacíos', () =>
    expect(validateDraft({ ...draft, name: ' A ', city: ' ', description: ' b ' })).toEqual({
      ok: true, draft: { ...draft, name: 'A', city: '', description: 'b' },
    }))
})

describe('isSpot', () => {
  test('acepta un spot válido', () => expect(isSpot(macba)).toBe(true))
  test.each([
    ['null', null],
    ['tipo desconocido', { ...macba, type: 'rampa' }],
    ['tipo en una lista', { ...macba, type: ['plaza'] }],
    ['obstáculo en una lista', { ...macba, obstacles: [['ledge']] }],
    ['latitud como texto', { ...macba, lat: '41' }],
    ['latitud fuera de rango', { ...macba, lat: 120 }],
    ['sin obstáculos', { ...macba, obstacles: undefined }],
    ['obstáculo desconocido', { ...macba, obstacles: ['piscina'] }],
    ['sin ciudad', { ...macba, city: undefined }],
    ['foto con un identificador extraño', { ...macba, photos: ['../otra'] }],
  ])('rechaza %s', (_, value) => expect(isSpot(value)).toBe(false))
})

test('avisa solo del spot más cercano a menos de 100 m', () => {
  const at = (id: string, lat: number): Spot => ({ ...macba, id, lat, lng: 2 })
  const spots = [at('lejos', 41.002), at('a 78 m', 41.0007), at('a 33 m', 41.0003)]
  expect(findNearby({ lat: 41, lng: 2 }, spots)?.spot.id).toBe('a 33 m')
  expect(findNearby({ lat: 41, lng: 2 }, [spots[0]])).toBeUndefined()
  expect(findNearby({ lat: 41, lng: 2 }, [])).toBeUndefined()
})

test('solo se pueden retirar los spots públicos que propuso alguien', () => {
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  expect([macba, { ...macba, id }, { ...malaga, id }].map(isSuggested)).toEqual([false, true, false])
})
