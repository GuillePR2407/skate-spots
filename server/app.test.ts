import { expect, test, vi } from 'vitest'
import type { Spot } from '../src/spots/types'
import { createApp } from './app'
import type { SpotStore } from './spotStore'

const macba: Spot = {
  id: 'macba', name: 'MACBA', city: 'Barcelona', country: 'Spain', lat: 41.38, lng: 2.16,
  type: 'plaza', status: 'active', description: '', obstacles: ['ledge'], source: 'curated',
}
const noPhotos = () => { throw new Error('aquí no se usan fotos') }

function setup(overrides: Partial<SpotStore> = {}) {
  const store = {
    list: vi.fn(async () => [macba]),
    near: vi.fn(async () => [macba]),
    find: vi.fn(async (id: string) => (id === 'macba' ? macba : null)),
    ...overrides,
  }
  const app = createApp(() => store, () => { throw new Error('el catálogo no usa cuentas') }, noPhotos)
  return { store, get: (path: string, init?: RequestInit) => app.request(path, init) }
}

test('lista el catálogo y deja guardarlo cinco minutos', async () => {
  const response = await setup().get('/api/spots')
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ spots: [macba] })
  expect(response.headers.get('cache-control')).toBe('public, max-age=300')
})

test('busca cerca de un punto', async () => {
  const { store, get } = setup()
  expect((await get('/api/spots?near=41.38,-2.5&radius=800')).status).toBe(200)
  expect(store.near).toHaveBeenCalledWith({ lat: 41.38, lng: -2.5 }, 800)
  expect(store.list).not.toHaveBeenCalled()
})

test('sin radio busca a 2 km', async () => {
  const { store, get } = setup()
  await get('/api/spots?near=41.38,2.17')
  expect(store.near).toHaveBeenCalledWith({ lat: 41.38, lng: 2.17 }, 2000)
})

test.each([
  'near=', 'near=41.38', 'near=a,b', 'near=41.38,2.17,3', 'near=91,2', 'near=41,181', 'near=,',
  'near=41,2&radius=0', 'near=41,2&radius=-5', 'near=41,2&radius=50001', 'near=41,2&radius=x', 'near=41,2&radius=',
  'radius=500',
])('rechaza ?%s', async (query) => {
  const { store, get } = setup()
  const response = await get(`/api/spots?${query}`)
  expect(response.status).toBe(400)
  expect(await response.json()).toMatchObject({ error: { code: 'invalid_request' } })
  expect(store.near).not.toHaveBeenCalled()
  expect(store.list).not.toHaveBeenCalled()
})

test('devuelve un spot', async () => {
  const response = await setup().get('/api/spots/macba')
  expect(await response.json()).toEqual({ spot: macba })
})

test.each(['/api/spots/nada', '/api/otra'])('404 en JSON y sin guardar: %s', async (path) => {
  const response = await setup().get(path)
  expect(response.status).toBe(404)
  expect(await response.json()).toMatchObject({ error: { code: 'not_found' } })
  expect(response.headers.get('cache-control')).toBe('no-store')
})

test('si la base de datos falla, 503 sin dar detalles', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { get } = setup({ list: async () => { throw new Error('password=secreto') } })
  const response = await get('/api/spots')
  const body = await response.text()
  expect(response.status).toBe(503)
  expect(JSON.parse(body)).toMatchObject({ error: { code: 'unavailable' } })
  expect(body).not.toContain('secreto')
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(log).toHaveBeenCalled()
  log.mockRestore()
})
