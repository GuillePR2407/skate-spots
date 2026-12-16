import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { macba, mine } from '../test-spots'
import { createCatalogue } from './catalogue'

const fallback = [{ ...macba, id: 'incluido', name: 'Incluido' }]
const respond = (body: unknown, status = 200) => async () => Response.json(body, { status })

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}))
afterEach(() => vi.restoreAllMocks())

test('devuelve los spots de la API', async () => {
  const request = vi.fn(respond({ spots: [macba] }))
  expect(await createCatalogue({ request, fallback })()).toEqual([macba])
  expect(request).toHaveBeenCalledWith('/api/spots', expect.anything())
  expect(console.warn).not.toHaveBeenCalled()
})

test.each([
  ['error del servidor', respond({ error: { code: 'unavailable', message: '' } }, 503)],
  ['error con spots', respond({ spots: [macba] }, 500)],
  ['sin conexión', async () => { throw new TypeError('Failed to fetch') }],
  ['HTML en vez de JSON', async () => new Response('<!doctype html>')],
  ['null', respond(null)],
  ['sin lista', respond({ spots: 'no' })],
  ['lista vacía', respond({ spots: [] })],
  ['un spot dañado', respond({ spots: [macba, { name: 'sin datos' }] })],
  ['un spot que no es del catálogo', respond({ spots: [macba, mine] })],
])('usa el catálogo incluido y deja constancia: %s', async (_case, request) => {
  expect(await createCatalogue({ request, fallback })()).toEqual(fallback)
  expect(console.warn).toHaveBeenCalledOnce()
})

test('usa el catálogo incluido si la API tarda demasiado', async () => {
  const request = (_url: string, { signal }: { signal: AbortSignal }) =>
    new Promise<Response>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason))
    })
  expect(await createCatalogue({ request, fallback, timeout: 10 })()).toEqual(fallback)
})

test('solo pregunta una vez, aunque falle', async () => {
  const request = vi.fn(respond({}, 503))
  const load = createCatalogue({ request, fallback })
  await Promise.all([load(), load()])
  await load()
  expect(request).toHaveBeenCalledOnce()
})
