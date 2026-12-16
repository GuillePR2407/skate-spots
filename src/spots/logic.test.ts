import { describe, expect, test } from 'vitest'
import { filterSpots, isSpot, validateDraft } from './logic'
import type { Spot, SpotDraft } from './types'

const draft: SpotDraft = {
  name: 'Plaza', city: '', country: '', lat: 1, lng: 2, type: 'plaza', status: 'activo', description: '',
}
const macba: Spot = { ...draft, id: 'macba', name: 'MACBA', city: 'Barcelona', source: 'curated' }
const malaga: Spot = { ...draft, id: 'm', name: 'Ruben Alcantara', city: 'Málaga', type: 'skatepark', source: 'user' }
const all = [macba, malaga]

describe('filterSpots', () => {
  test('ignora tildes', () => expect(filterSpots(all, 'malaga', 'all')).toEqual([malaga]))
  test.each(['MACBA', ' macba '])('ignora mayúsculas y espacios: "%s"', (q) =>
    expect(filterSpots(all, q, 'all')).toEqual([macba]))
  test('combina texto y tipo', () => {
    expect(filterSpots(all, 'a', 'skatepark')).toEqual([malaga])
    expect(filterSpots(all, 'macba', 'skatepark')).toEqual([])
  })
  test('sin filtros devuelve todo', () => expect(filterSpots(all, '', 'all')).toEqual(all))
})

describe('validateDraft', () => {
  test('rechaza un nombre con solo espacios', () =>
    expect(validateDraft({ ...draft, name: '   ' })).toEqual({
      ok: false, errors: { name: 'Ponle un nombre al spot' },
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
    ['latitud como texto', { ...macba, lat: '41' }],
    ['latitud fuera de rango', { ...macba, lat: 120 }],
    ['sin ciudad', { ...macba, city: undefined }],
  ])('rechaza %s', (_, value) => expect(isSpot(value)).toBe(false))
})
