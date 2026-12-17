import { beforeEach, expect, test, vi } from 'vitest'
import { STORAGE_KEY, createLocalRepository } from '../spots/repository'
import { macba } from '../test-spots'
import { TEXT_LIMITS } from '../spots/types'
import type { Spot, SpotDraft } from '../spots/types'
import { UserError } from '../userError'
import { createAccountRepository, importSpots } from './accountRepository'
import type { AccountSpots } from './accountRepository'

const draft: SpotDraft = {
  name: 'Mi bordillo', city: 'Madrid', country: 'Spain', lat: 40.4, lng: -3.7,
  type: 'street', status: 'active', description: '', obstacles: ['ledge'],
}

/** Servidor en memoria. `lost` simula que guarda el spot, pero la respuesta no llega. */
function createServer() {
  const saved = new Map<string, Spot>()
  const server = { lost: false, save: vi.fn<AccountSpots['save']>() }
  server.save.mockImplementation(async (id, change) => {
    const spot: Spot = { ...change, id, source: 'user' }
    saved.set(id, spot)
    if (server.lost) throw new TypeError('sin conexión')
    return spot
  })
  const api: AccountSpots = {
    list: vi.fn(async () => [...saved.values()]),
    save: server.save,
    remove: vi.fn(async (id) => void saved.delete(id)),
    propose: vi.fn(),
    withdraw: vi.fn(),
  }
  return { server, saved, api }
}
function setup() {
  const local = createLocalRepository(localStorage, async () => [macba])
  const { server, saved, api } = createServer()
  return { local, server, saved, api, repository: createAccountRepository(local, api) }
}
const inBrowser = () => (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Spot[]).map((s) => s.name)

beforeEach(() => localStorage.clear())

test('los spots nuevos van a la cuenta y no al navegador', async () => {
  const { repository, saved } = setup()
  const spot = await repository.create(draft)
  expect(spot).toMatchObject({ ...draft, inAccount: true })
  expect([...saved.keys()]).toEqual([spot.id])
  expect(inBrowser()).toEqual([])
  expect(await repository.list()).toEqual({ spots: [macba, spot] })
})

test('cada spot se cambia y se borra donde está guardado', async () => {
  const { local, repository, saved, api } = setup()
  const old = await local.create({ ...draft, name: 'Del navegador' })
  const own = await repository.create(draft)
  await repository.list()
  await repository.update(old.id, { ...draft, name: 'Navegador 2' })
  await repository.update(own.id, { ...draft, name: 'Cuenta 2' })
  expect(inBrowser()).toEqual(['Navegador 2'])
  expect([...saved.values()].map((s) => s.name)).toEqual(['Cuenta 2'])
  await repository.remove(old.id)
  expect(api.remove).not.toHaveBeenCalled()
  await repository.remove(own.id)
  expect((await repository.list()).spots).toEqual([macba])
})

test('reintentar un guardado cuya respuesta se perdió no duplica el spot', async () => {
  const { repository, server, saved } = setup()
  server.lost = true
  await expect(repository.create(draft)).rejects.toThrow()
  server.lost = false
  await repository.create(draft)
  expect(saved.size).toBe(1)
  await repository.create(draft)
  expect(saved.size).toBe(2)
})

test('un spot distinto después de un fallo no pisa al anterior', async () => {
  const { repository, server, saved } = setup()
  server.lost = true
  await expect(repository.create(draft)).rejects.toThrow()
  server.lost = false
  await repository.create({ ...draft, name: 'Otro' })
  expect([...saved.values()].map((s) => s.name)).toEqual(['Mi bordillo', 'Otro'])
})

test('si la cuenta no responde, queda lo demás con un aviso', async () => {
  const { api, local, repository } = setup()
  const old = await local.create(draft)
  vi.mocked(api.list).mockRejectedValue(new Error('503'))
  const result = await repository.list()
  expect(result.spots).toEqual([macba, old])
  expect(result.warning).toContain("couldn't load the spots in your account")
})

test('importar pasa los spots a la cuenta con el mismo identificador y los quita del navegador', async () => {
  const { api, local, repository, saved } = setup()
  const old = await local.create(draft)
  const spots = (await repository.list()).spots.filter((s) => s.source === 'user')
  expect(await importSpots(spots, local, api)).toEqual({ added: 1 })
  expect(inBrowser()).toEqual([])
  expect([...saved.keys()]).toEqual([old.id])
  expect(saved.get(old.id)).not.toHaveProperty('createdAt')
})

test('si la importación se corta, lo que falta sigue en el navegador y repetirla no duplica', async () => {
  const { api, local, server, saved, repository } = setup()
  for (const name of ['A', 'B', 'C']) await local.create({ ...draft, name })
  const pending = async () => (await repository.list()).spots.filter((s) => s.source === 'user' && !s.inAccount)
  const save = server.save.getMockImplementation()!
  server.save.mockImplementation(async (id, change) => {
    if (change.name !== 'A') server.lost = true
    return save(id, change)
  })
  const result = await importSpots(await pending(), local, api)
  expect(result).toMatchObject({ added: 1, error: expect.any(TypeError) })
  expect(inBrowser()).toEqual(['B', 'C'])
  // B llegó al servidor aunque no lo supiéramos: se ve una vez, desde la cuenta.
  expect((await repository.list()).spots.filter((s) => s.name === 'B')).toEqual([expect.objectContaining({ inAccount: true })])
  server.save.mockImplementation(save)
  server.lost = false
  expect(await importSpots(await pending(), local, api)).toEqual({ added: 1 })
  expect([...saved.values()].map((s) => s.name).sort()).toEqual(['A', 'B', 'C'])
})

test('borrar un spot que quedó en los dos sitios no lo hace reaparecer', async () => {
  const { local, repository, saved } = setup()
  const old = await local.create(draft)
  saved.set(old.id, old)
  await repository.list()
  await repository.remove(old.id)
  expect((await repository.list()).spots).toEqual([macba])
})

test('un spot que no cumple los límites se queda en el navegador y los demás pasan', async () => {
  const { api, local } = setup()
  await local.create({ ...draft, name: 'a'.repeat(TEXT_LIMITS.name + 1) })
  await local.create({ ...draft, name: 'Corto' })
  const spots = (await local.list()).spots.filter((s) => s.source === 'user')
  const result = await importSpots(spots, local, api)
  expect(result).toMatchObject({ added: 1, error: expect.any(UserError) })
  expect(inBrowser()).toEqual(['a'.repeat(TEXT_LIMITS.name + 1)])
})

test('un spot aprobado se ve privado hasta que el público está en el catálogo, y nunca los dos', async () => {
  const { repository, saved } = setup()
  const copy: Spot = { ...draft, id: 'copia', source: 'user', proposal: { state: 'approved', publicId: 'nuevo' } }
  saved.set(copy.id, copy)
  expect((await repository.list()).spots.map(({ id }) => id)).toEqual(['macba', 'copia'])
  saved.set(copy.id, { ...copy, proposal: { state: 'approved', publicId: 'macba' } })
  expect((await repository.list()).spots.map(({ id }) => id)).toEqual(['macba'])
})
