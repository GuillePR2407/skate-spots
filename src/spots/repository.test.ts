import { beforeEach, describe, expect, test } from 'vitest'
import { BACKUP_KEY, STORAGE_KEY, createLocalRepository } from './repository'
import type { Spot, SpotDraft } from './types'

const draft: SpotDraft = {
  name: 'Mi bordillo', city: 'Madrid', country: 'Spain', lat: 40.4, lng: -3.7,
  type: 'street', status: 'active', description: '', obstacles: ['ledge'],
}
const fixed: Spot = { ...draft, id: 'macba', name: 'MACBA', source: 'curated' }
const open = (storage: Storage = localStorage) => createLocalRepository(storage, async () => [fixed])
const names = async () => (await open().list()).spots.map((s) => s.name)

/** Storage real con algunos métodos sustituidos para simular fallos del navegador. */
const faulty = (overrides: Partial<Storage>): Storage => ({
  length: 0, key: () => null, clear: () => {}, removeItem: () => {},
  getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v), ...overrides,
})
const fail = () => { throw new DOMException('lleno', 'QuotaExceededError') }

beforeEach(() => localStorage.clear())

describe('uso normal', () => {
  test('crea un spot propio que sobrevive a recargar', async () => {
    const created = await open().create(draft)
    expect(created).toMatchObject({ ...draft, source: 'user' })
    expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27}$/)
    expect(Date.parse(created.createdAt!)).not.toBeNaN()
    expect(await open().list()).toEqual({ spots: [fixed, created] })
  })
  test('actualiza conservando id y fecha', async () => {
    const created = await open().create(draft)
    const updated = await open().update(created.id, { ...draft, name: 'Otro' })
    expect(updated).toEqual({ ...created, name: 'Otro' })
    expect((await open().list()).spots).toEqual([fixed, updated])
  })
  test('borra solo el indicado', async () => {
    const a = await open().create(draft)
    await open().create({ ...draft, name: 'B' })
    await open().remove(a.id)
    expect(await names()).toEqual(['MACBA', 'B'])
  })
  test('los spots fijos no se tocan', async () => {
    await expect(open().update('macba', draft)).rejects.toThrow()
    await expect(open().remove('macba')).rejects.toThrow()
  })
  test('dos pestañas no se pisan', async () => {
    const [one, two] = [open(), open()]
    await one.list()
    await two.list()
    await one.create({ ...draft, name: 'Uno' })
    await two.create({ ...draft, name: 'Dos' })
    expect(await names()).toEqual(['MACBA', 'Uno', 'Dos'])
  })
  test('incluye lo que se guarda mientras carga el catálogo', async () => {
    let respond!: (spots: Spot[]) => void
    const slow = new Promise<Spot[]>((resolve) => { respond = resolve })
    const repository = createLocalRepository(localStorage, () => slow)
    const listing = repository.list()
    const created = await repository.create(draft)
    respond([fixed])
    expect(await listing).toEqual({ spots: [fixed, created] })
  })
})

describe('datos de versiones anteriores', () => {
  test('un spot sin obstáculos se lee como lista vacía, sin aviso', async () => {
    const { id } = await open().create(draft)
    const [{ obstacles: _obstacles, ...saved }] = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([saved]))
    const result = await open().list()
    expect(result.warning).toBeUndefined()
    expect(result.spots.find((s) => s.id === id)?.obstacles).toEqual([])
  })
  test.each([['activo', 'active'], ['modificado', 'modified'], ['desaparecido', 'gone']])(
    'traduce el estado %s a %s sin dar aviso',
    async (old, current) => {
      const { id } = await open().create(draft)
      const [saved] = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
      localStorage.setItem(STORAGE_KEY, JSON.stringify([{ ...saved, status: old }]))
      const result = await open().list()
      expect(result.warning).toBeUndefined()
      expect(result.spots.find((s) => s.id === id)?.status).toBe(current)
    },
  )
})

describe('datos dañados', () => {
  test.each(['{roto', '{"a":1}'])('avisa y no toca el original: %s', async (raw) => {
    localStorage.setItem(STORAGE_KEY, raw)
    const result = await open().list()
    expect(result.spots).toEqual([fixed])
    expect(result.warning).toBeTruthy()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw)
  })
  test('guarda una copia antes de escribir', async () => {
    localStorage.setItem(STORAGE_KEY, '{roto')
    await open().create(draft)
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{roto')
    expect(await names()).toEqual(['MACBA', 'Mi bordillo'])
  })
  test('no pisa una copia anterior', async () => {
    localStorage.setItem(BACKUP_KEY, 'antigua')
    localStorage.setItem(STORAGE_KEY, '{roto')
    await open().create(draft)
    expect(localStorage.getItem(BACKUP_KEY)).toBe('antigua')
    const newer = Object.keys(localStorage).filter((k) => k.startsWith(BACKUP_KEY) && k !== BACKUP_KEY)
    expect(newer.map((k) => localStorage.getItem(k))).toEqual(['{roto'])
  })
  test('si la copia falla, no escribe', async () => {
    localStorage.setItem(STORAGE_KEY, '{roto')
    const storage = faulty({
      setItem: (k, v) => (k.startsWith(BACKUP_KEY) ? fail() : localStorage.setItem(k, v)),
    })
    await expect(open(storage).create(draft)).rejects.toThrow()
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{roto')
  })
  test('conserva los válidos si uno está dañado', async () => {
    const good = await open().create(draft)
    const raw = JSON.stringify([good, { name: 'sin datos' }])
    localStorage.setItem(STORAGE_KEY, raw)
    const result = await open().list()
    expect(result.spots).toEqual([fixed, good])
    expect(result.warning).toBeTruthy()
    await open().create({ ...draft, name: 'Nuevo' })
    expect(localStorage.getItem(BACKUP_KEY)).toBe(raw)
  })
})

describe('almacenamiento no disponible', () => {
  test('si no se puede leer, quedan los fijos con aviso', async () => {
    const result = await open(faulty({ getItem: fail })).list()
    expect(result.spots).toEqual([fixed])
    expect(result.warning).toBeTruthy()
  })
  test('si no se puede guardar, crear falla', async () =>
    expect(open(faulty({ setItem: fail })).create(draft)).rejects.toThrow())
})
