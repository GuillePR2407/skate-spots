import { sign } from 'hono/jwt'
import { beforeAll, expect, test, vi } from 'vitest'
import { createSessionReader } from './session'

const URL = 'https://proyecto.supabase.co'
const USER = '11111111-1111-4111-8111-111111111111'
const hour = 3600
const now = () => Math.floor(Date.now() / 1000)

async function createKey(kid: string) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const [secret, open] = await Promise.all(
    [pair.privateKey, pair.publicKey].map((key) => crypto.subtle.exportKey('jwk', key)),
  )
  return { secret: { ...secret, kid, alg: 'ES256' }, open: { ...open, kid, alg: 'ES256' } }
}
type Key = Awaited<ReturnType<typeof createKey>>
let key: Key
let other: Key
beforeAll(async () => { [key, other] = [await createKey('a'), await createKey('a')] })

const claims = (change: object = {}) => ({
  iss: `${URL}/auth/v1`, aud: 'authenticated', sub: USER, iat: now(), exp: now() + hour, ...change,
})
const token = (change?: object, signer = key) => sign(claims(change), signer.secret, 'ES256')
const serve = () => vi.fn(async () => Response.json({ keys: [key.open] }))

test('reconoce a quien ha entrado', async () => {
  const request = serve()
  expect(await createSessionReader(URL, request)(await token())).toBe(USER)
  expect(request).toHaveBeenCalledWith(`${URL}/auth/v1/.well-known/jwks.json`, expect.anything())
})

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
test.each<[string, () => Promise<string>]>([
  ['caducada', () => token({ exp: now() - 10 })],
  ['sin caducidad', () => token({ exp: undefined })],
  ['de otro proyecto', () => token({ iss: 'https://otro.supabase.co/auth/v1' })],
  ['para otro uso', () => token({ aud: 'anon' })],
  ['sin usuario', () => token({ sub: undefined })],
  ['con un usuario que no es un UUID', () => token({ sub: 'x' })],
  ['firmada con otra clave', () => token({}, other)],
  ['firmada con un secreto compartido', () => sign(claims(), 'secreto', 'HS256')],
  ['sin firma', async () => `${base64({ alg: 'none', typ: 'JWT', kid: 'a' })}.${base64(claims())}.`],
  ['manipulada', async () => {
    const [header, , signature] = (await token()).split('.')
    return `${header}.${base64(claims({ sub: USER.replace('1', '2') }))}.${signature}`
  }],
  ['que no es una sesión', async () => 'hola'],
])('rechaza una sesión %s', async (_case, create) => {
  expect(await createSessionReader(URL, serve())(await create())).toBeNull()
})

test('pide las claves una vez cada diez minutos', async () => {
  const request = serve()
  const read = createSessionReader(URL, request)
  const session = await token()
  await read(session)
  await read(session)
  expect(request).toHaveBeenCalledOnce()
  vi.useFakeTimers({ now: Date.now() + 601_000, toFake: ['Date'] })
  try { await read(session) } finally { vi.useRealTimers() }
  expect(request).toHaveBeenCalledTimes(2)
})

test('si no hay claves es un fallo del servicio, no de la sesión, y se vuelve a intentar', async () => {
  const request = vi.fn(async () => new Response('', { status: 500 }))
  const read = createSessionReader(URL, request)
  await expect(read(await token())).rejects.toThrow()
  request.mockImplementation(serve())
  expect(await read(await token())).toBe(USER)
})
