import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { CURATED_SPOTS } from '../src/spots/curated'
import { REJECTION_REASONS } from '../src/spots/types'
import type { Spot, SpotDraft } from '../src/spots/types'
import { createAccountStore } from './accountStore'
import { MAX_PENDING, createProposalStore } from './proposalStore'
import { createPhotoStore } from './photoStore'
import { createApp } from './app'
import { createSpotStore } from './spotStore'
import { openTestDb } from './testDb'

const [ANA, BEA, ADMIN, ID, ID2] = ['1', '2', '3', 'a', 'b'].map((d) => `${d.repeat(8)}-${d.repeat(4)}-4${d.repeat(3)}-8${d.repeat(3)}-${d.repeat(12)}`)
const draft: SpotDraft = {
  name: 'Mi bordillo', city: 'Melbourne', country: 'Australia', lat: -37.8, lng: 144.9,
  type: 'street', status: 'active', description: "L'altre", obstacles: ['ledge', 'manual-pad'],
}

let fixture: Awaited<ReturnType<typeof openTestDb>>
beforeAll(async () => { fixture = await openTestDb() }, 60_000)
afterAll(() => fixture.db.close())

const asOwner = async (sql: string) => {
  await fixture.db.exec('reset role')
  try { return (await fixture.db.query<Record<string, unknown>>(sql)).rows } finally { await fixture.db.exec('set role api_accounts') }
}
beforeEach(async () => {
  await fixture.db.exec(`reset role; delete from auth.users; delete from public.spots where origin = 'proposal';
    insert into auth.users (id) values ('${ANA}'), ('${BEA}'), ('${ADMIN}');
    insert into private.accounts (id, is_admin) values ('${ANA}', false), ('${BEA}', false), ('${ADMIN}', true);
    set role api_accounts`)
  await put(ANA)
})

const app = createApp(
  // El catálogo se lee con su propio usuario, como en producción.
  () => createSpotStore(async (text, params) => {
    await fixture.db.exec('reset role; set role api_reader')
    try { return await fixture.query(text, params) } finally { await fixture.db.exec('reset role; set role api_accounts') }
  }),
  () => ({
    readSession: async (token) => ([ANA, BEA, ADMIN].includes(token) ? token : null),
    store: createAccountStore(fixture.query),
    proposals: createProposalStore(fixture.query),
    photos: createPhotoStore(fixture.query),
  }),
  () => { throw new Error('las propuestas no usan fotos') },
)
const call = (method: string, path: string, user?: string, body?: unknown) =>
  app.request(path, {
    method,
    headers: user ? { Authorization: `Bearer ${user}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const put = (user: string, change: object = {}, id = ID) => call('PUT', `/api/me/spots/${id}`, user, { ...draft, ...change })
const propose = (user = ANA, id = ID) => call('POST', `/api/me/spots/${id}/proposal`, user, { confirmed: true })
const withdraw = (user = ANA, id = ID) => call('DELETE', `/api/me/spots/${id}/proposal`, user)
const spotOf = async (user = ANA) => ((await (await call('GET', '/api/me/spots', user)).json()) as { spots: Spot[] }).spots[0]
const pending = async () =>
  ((await (await call('GET', '/api/admin/proposals', ADMIN)).json()) as { proposals: { id: string; spot: Spot }[] }).proposals
const approve = (id: string, change: object = {}, user = ADMIN) => call('POST', `/api/admin/proposals/${id}/approve`, user, { ...draft, ...change })
const reject = (id: string, body: object = { reason: 'duplicate' }, user = ADMIN) => call('POST', `/api/admin/proposals/${id}/reject`, user, body)
const published = () => asOwner("select id, name, city, origin from public.spots where origin = 'proposal'")
const code = async (response: Response) => ((await response.json()) as { error: { code: string } }).error.code
/** Propone el spot de Ana y devuelve el identificador de la propuesta. */
const submit = async () => {
  expect((await propose()).status).toBe(200)
  return (await pending())[0].id
}

const ADMIN_ROUTES = [
  ['GET', '/api/admin/proposals'], ['POST', `/api/admin/proposals/${ID}/approve`],
  ['POST', `/api/admin/proposals/${ID}/reject`], ['POST', `/api/admin/spots/${ID}/retire`],
]
test.each([...ADMIN_ROUTES, ['POST', `/api/me/spots/${ID}/proposal`], ['DELETE', `/api/me/spots/${ID}/proposal`]])(
  '%s %s exige sesión', async (method, path) => {
    const response = await call(method, path)
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

test.each(ADMIN_ROUTES)('%s %s no existe para una cuenta normal', async (method, path) => {
  expect((await call(method, path, ANA, method === 'GET' ? undefined : draft)).status).toBe(404)
})

test('una cuenta normal no decide sobre una propuesta real', async () => {
  const id = await submit()
  expect((await approve(id, {}, ANA)).status).toBe(404)
  expect((await reject(id, undefined, ANA)).status).toBe(404)
  // La base de datos tampoco lo permite, aunque la API se equivocara.
  const store = createProposalStore(fixture.query)
  expect(await store.approve(ANA, id, draft)).toBeNull()
  expect(await store.reject(ANA, id, { reason: 'other', note: '' })).toBe(false)
  expect(await published()).toEqual([])
  const publicId = ((await (await approve(id)).json()) as { id: string }).id
  expect(await store.retire(ANA, publicId, { reason: 'other', note: '' })).toBe(false)
  expect(await published()).toHaveLength(1)
})

test('la API dice quién es administrador', async () => {
  expect(await (await call('GET', '/api/me', ADMIN)).json()).toEqual({ account: { id: ADMIN, admin: true } })
  expect(await (await call('GET', '/api/me', ANA)).json()).toEqual({ account: { id: ANA, admin: false } })
})

test('proponer deja el spot en revisión y lo ve el administrador, sin datos de quién es', async () => {
  const response = await propose()
  expect(await response.json()).toEqual({ proposal: { state: 'pending' } })
  expect((await spotOf()).proposal).toEqual({ state: 'pending' })
  const list = await pending()
  expect(list).toEqual([{ id: expect.any(String), createdAt: expect.any(String), spot: { ...draft, id: ID, source: 'user', createdAt: expect.any(String) } }])
  expect(JSON.stringify(list)).not.toContain(ANA)
  expect(await published()).toEqual([])
})

test('repetir el envío no cambia nada', async () => {
  const id = await submit()
  expect((await propose()).status).toBe(200)
  expect((await pending()).map((p) => p.id)).toEqual([id])
})

test.each([undefined, {}, { confirmed: 'true' }])('hay que declarar que es un lugar público: %j', async (body) => {
  expect((await call('POST', `/api/me/spots/${ID}/proposal`, ANA, body)).status).toBe(400)
  expect(await pending()).toEqual([])
})

test.each([{ city: ' ' }, { country: '' }, { description: '' }, { status: 'gone' }])('no se propone un spot incompleto: %j', async (change) => {
  await put(ANA, change)
  const response = await propose()
  expect(response.status).toBe(400)
  expect(await code(response)).toBe('incomplete')
})

test('nadie propone ni retira el spot de otra persona', async () => {
  expect((await propose(BEA)).status).toBe(404)
  expect((await propose(ANA, ID2)).status).toBe(404)
  expect((await propose(ANA, 'macba')).status).toBe(400)
  await submit()
  expect((await withdraw(BEA)).status).toBe(409)
  expect(await pending()).toHaveLength(1)
})

test('en revisión no se puede editar, pero sí retirar la propuesta', async () => {
  const id = await submit()
  const response = await put(ANA, { name: 'Cambiado' })
  expect(response.status).toBe(409)
  expect(await code(response)).toBe('locked')
  expect((await withdraw()).status).toBe(204)
  expect((await withdraw()).status).toBe(409)
  expect((await spotOf()).proposal).toBeUndefined()
  expect((await put(ANA, { name: 'Cambiado' })).status).toBe(200)
  expect((await approve(id)).status).toBe(409)
  expect(await published()).toEqual([])
})

test('hay un máximo de propuestas en revisión', async () => {
  await asOwner(`with s as (insert into private.user_spots (owner_id, id, name, city, country, lat, lng, type, status, description)
    select '${ANA}', gen_random_uuid(), 'x', 'x', 'x', 41, 2, 'street', 'active', 'x' from generate_series(1, ${MAX_PENDING}) returning owner_id, id)
    select count(*) from s`)
  await asOwner(`insert into private.proposals (owner_id, spot_id) select owner_id, id from private.user_spots where name = 'x' returning id`)
  const response = await propose()
  expect(response.status).toBe(409)
  expect(await code(response)).toBe('limit_reached')
})

test('aprobar publica lo que ha corregido el administrador y conserva el spot privado', async () => {
  const response = await approve(await submit(), { name: 'Bordillo' })
  expect(response.status).toBe(200)
  const { id } = (await response.json()) as { id: string }
  expect(id).not.toBe(ID)
  expect(await published()).toEqual([{ id, name: 'Bordillo', city: 'Melbourne', origin: 'proposal' }])
  const { spot } = (await (await call('GET', `/api/spots/${id}`)).json()) as { spot: Spot }
  expect(spot).toEqual({ ...draft, name: 'Bordillo', id, source: 'curated' })
  expect(await spotOf()).toMatchObject({ name: 'Mi bordillo', proposal: { state: 'approved', publicId: id } })
  expect(await pending()).toEqual([])
  for (const again of [await put(ANA, { name: 'x' }), await propose(), await withdraw()]) expect(again.status).toBe(409)
})

test('una propuesta solo se decide una vez', async () => {
  const id = await submit()
  const answers = await Promise.all([approve(id), approve(id), reject(id)])
  expect(answers.map((r) => r.status).sort()).toEqual([200, 409, 409])
  expect((await published()).length).toBeLessThanOrEqual(1)
})

test.each([{ name: '' }, { city: '' }, { status: 'gone' }, { lat: 91 }])('no se aprueba con datos no válidos: %j', async (change) => {
  const id = await submit()
  expect((await approve(id, change)).status).toBe(400)
  expect(await pending()).toHaveLength(1)
})

test.each(Object.keys(REJECTION_REASONS))('rechazar con el motivo %s', async (reason) => {
  expect((await reject(await submit(), { reason, note: ' Está cerrado ' })).status).toBe(204)
  expect((await spotOf()).proposal).toEqual({ state: 'rejected', reason, note: 'Está cerrado' })
})

test('tras un rechazo se puede corregir y volver a enviar, y la decisión antigua ya no vale', async () => {
  const old = await submit()
  await reject(old)
  expect((await put(ANA, { name: 'Corregido' })).status).toBe(200)
  const id = await submit()
  expect(id).not.toBe(old)
  expect((await spotOf()).proposal).toEqual({ state: 'pending' })
  expect((await approve(old)).status).toBe(409)
  expect((await approve(id)).status).toBe(200)
})

test.each([{}, { reason: 'porque sí' }, { reason: ['other'] }, { reason: 'other', note: 'a'.repeat(501) }, { reason: 'other', note: 1 }, { reason: 'other', note: 'a\0' }])(
  'rechazar exige un motivo conocido y una nota válida: %j', async (body) => {
    expect((await reject(await submit(), body)).status).toBe(400)
    expect(await pending()).toHaveLength(1)
  })

test('retirar quita el spot del mapa y lo devuelve a su dueño con el motivo', async () => {
  const { id } = (await (await approve(await submit())).json()) as { id: string }
  const retire = (body: object) => call('POST', `/api/admin/spots/${id}/retire`, ADMIN, body)
  expect((await retire({})).status).toBe(400)
  expect((await retire({ reason: 'private-property' })).status).toBe(204)
  expect((await retire({ reason: 'private-property' })).status).toBe(404)
  expect(await published()).toEqual([])
  expect((await spotOf()).proposal).toEqual({ state: 'rejected', reason: 'private-property' })
  expect((await put(ANA, { name: 'Otro' })).status).toBe(200)
})

test('el catálogo propio no se puede retirar', async () => {
  expect((await call('POST', '/api/admin/spots/macba/retire', ADMIN, { reason: 'other' })).status).toBe(404)
  expect(await createProposalStore(fixture.query).retire(ADMIN, 'macba', { reason: 'other', note: '' })).toBe(false)
  expect(await asOwner("select count(*)::int as n from public.spots where origin = 'curated'")).toEqual([{ n: CURATED_SPOTS.length }])
})

test('al borrar la cuenta se van sus propuestas, pero lo publicado sigue y se puede retirar', async () => {
  const { id } = (await (await approve(await submit())).json()) as { id: string }
  await put(ANA, {}, ID2)
  await propose(ANA, ID2)
  await call('DELETE', '/api/me', ANA)
  expect(await pending()).toEqual([])
  expect(await published()).toHaveLength(1)
  expect((await call('POST', `/api/admin/spots/${id}/retire`, ADMIN, { reason: 'unsafe' })).status).toBe(204)
})

test('borrar un spot en revisión retira la propuesta', async () => {
  await submit()
  expect((await call('DELETE', `/api/me/spots/${ID}`, ANA)).status).toBe(204)
  expect(await pending()).toEqual([])
})

test('el usuario de la API no puede dar por aprobada una propuesta ni nombrar administradores', async () => {
  await submit()
  for (const sql of ["update private.proposals set state = 'approved', public_id = 'x'", 'update private.accounts set is_admin = true', "delete from public.spots"]) {
    await expect(fixture.db.query(sql), sql).rejects.toThrow(/permission denied|row-level security/)
  }
})

test('los demás usuarios no llegan a las propuestas', async () => {
  for (const role of ['api_reader', 'anon', 'authenticated']) {
    for (const sql of ['select * from private.proposals', `select private.reject_proposal('${ADMIN}', '${ID}', 'other', '')`, `select private.retire_spot('${ADMIN}', 'x', 'other', '')`]) {
      await fixture.db.exec(`reset role; set role ${role}`)
      await expect(fixture.db.query(sql), `${role}: ${sql}`).rejects.toThrow(/permission denied/)
    }
  }
})
