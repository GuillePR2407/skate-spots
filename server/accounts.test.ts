import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { SpotDraft } from '../src/spots/types'
import { MAX_SPOTS, createAccountStore } from './accountStore'
import { createApp } from './app'
import { createPhotoStore } from './photoStore'
import { createProposalStore } from './proposalStore'
import { openTestDb } from './testDb'

const [ANA, BEA, ID, ID2] = ['1', '2', 'a', 'b'].map((d) => `${d.repeat(8)}-${d.repeat(4)}-4${d.repeat(3)}-8${d.repeat(3)}-${d.repeat(12)}`)
const draft: SpotDraft = {
  name: 'Mi bordillo', city: 'Badalona', country: 'Spain', lat: 41.4, lng: 2.2,
  type: 'street', status: 'active', description: "L'altre", obstacles: ['ledge', 'manual-pad'],
}
const saved = { ...draft, id: ID, source: 'user', createdAt: expect.any(String) }

let fixture: Awaited<ReturnType<typeof openTestDb>>
beforeAll(async () => { fixture = await openTestDb() }, 60_000)
afterAll(() => fixture.db.close())
beforeEach(async () => {
  await fixture.db.exec(`reset role; delete from auth.users;
    insert into auth.users (id) values ('${ANA}'), ('${BEA}'); set role api_accounts`)
})

const noPhotos = () => { throw new Error('las cuentas no usan fotos') }
const app = createApp(
  () => { throw new Error('las cuentas no usan el catálogo') },
  () => ({
    // La sesión de prueba es directamente el id del usuario.
    readSession: async (token) => ([ANA, BEA].includes(token) ? token : null),
    store: createAccountStore(fixture.query),
    proposals: createProposalStore(fixture.query),
    photos: createPhotoStore(fixture.query),
  }),
  noPhotos,
)
const call = (method: string, path: string, user?: string, body?: unknown) =>
  app.request(path, {
    method,
    headers: user ? { Authorization: `Bearer ${user}` } : {},
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
const join = (user: string) => call('POST', '/api/me', user, { over16: true })
const put = (user: string, id = ID, change: object = {}) => call('PUT', `/api/me/spots/${id}`, user, { ...draft, ...change })
const spotsOf = async (user: string) => ((await (await call('GET', '/api/me/spots', user)).json()) as { spots: { id: string }[] }).spots
const admin = async (sql: string) => {
  await fixture.db.exec('reset role')
  try { return (await fixture.db.query<Record<string, unknown>>(sql)).rows } finally { await fixture.db.exec('set role api_accounts') }
}

const ROUTES = [
  ['GET', '/api/me'], ['POST', '/api/me'], ['DELETE', '/api/me'],
  ['GET', '/api/me/spots'], ['PUT', `/api/me/spots/${ID}`], ['DELETE', `/api/me/spots/${ID}`],
]
test.each(ROUTES)('%s %s exige una sesión válida', async (method, path) => {
  for (const user of [undefined, 'falsa']) {
    const response = await call(method, path, user, method === 'GET' ? undefined : {})
    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: 'unauthenticated' } })
    expect(response.headers.get('cache-control')).toBe('no-store')
  }
})

test('la cuenta se crea al declarar la edad, y repetirlo no falla', async () => {
  expect(await (await call('GET', '/api/me', ANA)).json()).toEqual({ account: null })
  for (const body of [{}, { over16: false }, { over16: 'true' }, null, '{roto']) {
    expect((await call('POST', '/api/me', ANA, body)).status).toBe(400)
  }
  expect((await join(ANA)).status).toBe(200)
  expect((await join(ANA)).status).toBe(200)
  const response = await call('GET', '/api/me', ANA)
  expect(await response.json()).toEqual({ account: { id: ANA, admin: false } })
  expect(response.headers.get('cache-control')).toBe('no-store')
})

test('sin crear la cuenta no se pueden leer ni guardar spots', async () => {
  for (const response of [await call('GET', '/api/me/spots', ANA), await put(ANA)]) {
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ error: { code: 'account_required' } })
  }
})

test('guarda, lee, cambia y borra un spot', async () => {
  await join(ANA)
  expect(await spotsOf(ANA)).toEqual([])
  expect(await (await put(ANA)).json()).toEqual({ spot: saved })
  const response = await call('GET', '/api/me/spots', ANA)
  expect(await response.json()).toEqual({ spots: [saved] })
  expect(response.headers.get('cache-control')).toBe('no-store')
  await put(ANA, ID, { name: ' Otro ', obstacles: [] })
  expect(await spotsOf(ANA)).toEqual([{ ...saved, name: 'Otro', obstacles: [] }])
  expect((await call('DELETE', `/api/me/spots/${ID}`, ANA)).status).toBe(204)
  expect((await call('DELETE', `/api/me/spots/${ID}`, ANA)).status).toBe(404)
  expect(await spotsOf(ANA)).toEqual([])
})

test('repetir una importación no duplica', async () => {
  await join(ANA)
  await put(ANA)
  await put(ANA)
  expect(await spotsOf(ANA)).toHaveLength(1)
})

test('una cuenta no puede leer, cambiar ni borrar los spots de otra', async () => {
  await Promise.all([join(ANA), join(BEA)])
  await put(ANA)
  expect(await spotsOf(BEA)).toEqual([])
  expect((await call('DELETE', `/api/me/spots/${ID}`, BEA)).status).toBe(404)
  // Con el mismo identificador, cada cuenta tiene el suyo.
  await put(BEA, ID, { name: 'De Bea' })
  expect(await spotsOf(ANA)).toEqual([saved])
  await call('DELETE', '/api/me', BEA)
  expect(await spotsOf(ANA)).toEqual([saved])
})

test.each<[string, unknown]>([
  ['JSON roto', '{roto'], ['null', null], ['una lista', []], ['sin campos', {}],
  ['nombre vacío', { ...draft, name: ' ' }], ['nombre largo', { ...draft, name: 'a'.repeat(101) }],
  ['ciudad larga', { ...draft, city: 'a'.repeat(101) }], ['descripción larga', { ...draft, description: 'a'.repeat(2001) }],
  ['tipo desconocido', { ...draft, type: 'rampa' }], ['tipo en una lista', { ...draft, type: ['plaza'] }],
  ['obstáculo en una lista', { ...draft, obstacles: [['ledge']] }],
  ['latitud imposible', { ...draft, lat: 91 }], ['carácter nulo', { ...draft, description: 'a\0b' }],
])('rechaza un spot no válido: %s', async (_case, body) => {
  await join(ANA)
  const response = await call('PUT', `/api/me/spots/${ID}`, ANA, body)
  expect(response.status).toBe(400)
  expect(await response.json()).toMatchObject({ error: { code: 'invalid_request' } })
})

test('rechaza identificadores que no son UUID y cuerpos enormes', async () => {
  await join(ANA)
  expect((await put(ANA, 'macba')).status).toBe(400)
  expect((await call('DELETE', '/api/me/spots/macba', ANA)).status).toBe(400)
  expect((await put(ANA, ID, { extra: 'a'.repeat(40_000) })).status).toBe(413)
})

test('ignora los campos que no puede elegir quien guarda', async () => {
  await join(ANA)
  const response = await put(ANA, ID, { id: ID2, source: 'curated', owner_id: BEA, obstacles: ['ledge', 'ledge'] })
  expect(await response.json()).toEqual({ spot: { ...saved, obstacles: ['ledge'] } })
})

test('al llegar al límite no se añaden más, pero se pueden cambiar', async () => {
  await join(ANA)
  await put(ANA)
  await admin(`insert into private.user_spots (owner_id, id, name, city, country, lat, lng, type, status, description)
    select '${ANA}', gen_random_uuid(), 'x', '', '', 41, 2, 'street', 'active', '' from generate_series(2, ${MAX_SPOTS})`)
  const response = await put(ANA, ID2)
  expect(response.status).toBe(409)
  expect(await response.json()).toMatchObject({ error: { code: 'limit_reached' } })
  expect((await put(ANA, ID, { name: 'Otro' })).status).toBe(200)
})

test('borrar la cuenta elimina el usuario y sus spots, y la sesión antigua no la recrea', async () => {
  await Promise.all([join(ANA), join(BEA)])
  await put(ANA)
  expect((await call('DELETE', '/api/me', ANA)).status).toBe(204)
  expect(await admin('select id from auth.users')).toEqual([{ id: BEA }])
  expect(await admin('select id from private.user_spots')).toEqual([])
  expect((await put(ANA)).status).toBe(403)
  expect((await join(ANA)).status).toBe(401)
})

test('se puede cancelar sin haber creado la cuenta', async () => {
  expect((await call('DELETE', '/api/me', ANA)).status).toBe(204)
  expect(await admin('select id from auth.users')).toEqual([{ id: BEA }])
})

test('limpia a quien no terminó de crear la cuenta en 24 horas', async () => {
  await join(ANA)
  const [NEW] = [ID]
  await admin("update auth.users set created_at = now() - interval '25 hours'")
  await admin(`insert into auth.users (id) values ('${NEW}')`)
  await createAccountStore(fixture.query).removeUnfinished()
  expect((await admin('select id from auth.users order by id')).map((u) => u.id)).toEqual([ANA, NEW])
})

test('los demás usuarios de la base de datos no llegan a las cuentas', async () => {
  await join(ANA)
  for (const role of ['api_reader', 'anon', 'authenticated']) {
    for (const sql of ['select * from private.accounts', 'select * from private.user_spots', `select private.delete_user('${ANA}')`]) {
      await fixture.db.exec(`reset role; set role ${role}`)
      await expect(fixture.db.query(sql), `${role}: ${sql}`).rejects.toThrow(/permission denied/)
    }
  }
})

test('el usuario de las cuentas no llega al catálogo ni a los usuarios de Supabase', async () => {
  for (const sql of ["update public.spots set name = 'x'", 'select * from auth.users', 'delete from auth.users', "update private.accounts set over16_at = now()", `insert into private.accounts (id, is_admin) values ('${ANA}', true)`]) {
    await expect(fixture.db.query(sql), sql).rejects.toThrow(/permission denied/)
  }
})

test('un fallo no deja datos personales en el registro', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const broken = createApp(() => { throw new Error() }, () => ({
    readSession: async () => ANA,
    proposals: createProposalStore(fixture.query),
    photos: createPhotoStore(fixture.query),
    store: { ...createAccountStore(fixture.query), list: async () => { throw Object.assign(new Error('falla'), { detail: 'Mi bordillo' }) } },
  }), noPhotos)
  expect((await broken.request('/api/me/spots', { headers: { Authorization: 'Bearer x' } })).status).toBe(503)
  expect(JSON.stringify(log.mock.calls)).toContain('falla')
  expect(log.mock.calls.flat().every((value) => typeof value === 'string' && !value.includes('Mi bordillo'))).toBe(true)
  log.mockRestore()
})
