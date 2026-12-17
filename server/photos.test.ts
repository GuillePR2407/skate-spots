import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { MAX_PHOTOS, photoUrl } from '../src/spots/photos'
import type { Spot } from '../src/spots/types'
import { createAccountStore } from './accountStore'
import { createApp } from './app'
import { createPhotoFiles, createPhotoStore } from './photoStore'
import { createProposalStore } from './proposalStore'
import { createSpotStore } from './spotStore'
import { openTestDb } from './testDb'

const [ANA, ADMIN, PHOTO] = ['1', '3', 'f'].map((d) => `${d.repeat(8)}-${d.repeat(4)}-4${d.repeat(3)}-8${d.repeat(3)}-${d.repeat(12)}`)
const jpeg = (size = 10) => new Blob([new Uint8Array([0xff, 0xd8, 0xff]), new Uint8Array(size)], { type: 'image/jpeg' })

let fixture: Awaited<ReturnType<typeof openTestDb>>
beforeAll(async () => { fixture = await openTestDb() }, 60_000)
afterAll(() => fixture.db.close())

const files = {
  read: vi.fn(async () => jpeg().stream() as ReadableStream | null),
  save: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
}
beforeEach(async () => {
  vi.clearAllMocks()
  await fixture.db.exec(`reset role; delete from auth.users; delete from public.spot_photos;
    insert into auth.users (id) values ('${ANA}'), ('${ADMIN}');
    insert into private.accounts (id, is_admin) values ('${ANA}', false), ('${ADMIN}', true);
    set role api_accounts`)
})

const app = createApp(
  // El catálogo se lee con su propio usuario, como en producción.
  () => createSpotStore(async (text, params) => {
    await fixture.db.exec('reset role; set role api_reader')
    try { return await fixture.query(text, params) } finally { await fixture.db.exec('reset role; set role api_accounts') }
  }),
  () => ({
    readSession: async (token) => ([ANA, ADMIN].includes(token) ? token : null),
    store: createAccountStore(fixture.query),
    proposals: createProposalStore(fixture.query),
    photos: createPhotoStore(fixture.query),
  }),
  () => files,
)
function upload(user?: string, parts: Record<string, Blob | string> = { large: jpeg(), small: jpeg() }, spot = 'macba') {
  const body = new FormData()
  for (const [name, value] of Object.entries(parts)) body.set(name, value)
  return app.request(`/api/admin/spots/${spot}/photos`, { method: 'POST', body, headers: user ? { Authorization: `Bearer ${user}` } : {} })
}
const remove = (id: string, user = ADMIN) =>
  app.request(`/api/admin/photos/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${user}` } })
const photosOf = async (id = 'macba') => ((await (await app.request(`/api/spots/${id}`)).json()) as { spot: Spot }).spot.photos
const idOf = async (response: Response) => ((await response.json()) as { id: string }).id

test('el administrador sube una foto y sale en el catálogo', async () => {
  const response = await upload(ADMIN)
  expect(response.status).toBe(201)
  const id = await idOf(response)
  expect(files.save).toHaveBeenCalledWith(ADMIN, id, 'large', expect.any(Blob))
  expect(files.save).toHaveBeenCalledWith(ADMIN, id, 'small', expect.any(Blob))
  expect(await photosOf()).toEqual([id])
  const second = await idOf(await upload(ADMIN))
  expect(await photosOf()).toEqual([id, second])
  expect(await photosOf('sants')).toBeUndefined()
})

test('nadie más puede subir ni quitar fotos', async () => {
  const id = await idOf(await upload(ADMIN))
  files.save.mockClear()
  expect((await upload()).status).toBe(401)
  expect((await upload(ANA)).status).toBe(404)
  expect((await remove(id, ANA)).status).toBe(404)
  expect(files.save).not.toHaveBeenCalled()
  expect(files.remove).not.toHaveBeenCalled()
  // La base de datos tampoco lo permite, aunque la API se equivocara.
  const store = createPhotoStore(fixture.query)
  expect(await store.add(ANA, 'macba', PHOTO)).toBeNull()
  expect(await store.remove(ANA, id)).toBe(false)
  await expect(fixture.query(`insert into public.spot_photos (id, spot_id) values ('${PHOTO}', 'macba')`, [])).rejects.toThrow('permission denied')
  expect(await photosOf()).toEqual([id])
})

test.each([
  ['sin la pequeña', { large: jpeg() }],
  ['un texto', { large: 'hola', small: jpeg() }],
  ['otro tipo de archivo', { large: new Blob(['<svg onload="x">'], { type: 'image/jpeg' }), small: jpeg() }],
  ['la pequeña demasiado grande', { large: jpeg(), small: jpeg(300_000) }],
])('rechaza %s', async (_, parts) => {
  expect((await upload(ADMIN, parts as Record<string, Blob | string>)).status).toBe(400)
  expect(files.save).not.toHaveBeenCalled()
})

test('rechaza un envío enorme', async () => {
  expect((await upload(ADMIN, { large: jpeg(3_000_000), small: jpeg() })).status).toBe(413)
})

test('si no se puede apuntar en el catálogo, borra los archivos', async () => {
  expect((await upload(ADMIN, undefined, 'no-existe')).status).toBe(404)
  expect(files.remove).toHaveBeenCalledOnce()
  for (let count = 0; count < MAX_PHOTOS; count++) expect((await upload(ADMIN)).status).toBe(201)
  const full = await upload(ADMIN)
  expect(full.status).toBe(409)
  expect(await full.json()).toMatchObject({ error: { code: 'limit_reached' } })
  expect(await photosOf()).toHaveLength(MAX_PHOTOS)
})

test('si falla el almacén, la foto no sale en el catálogo', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  files.save.mockRejectedValueOnce(new Error('sin espacio'))
  expect((await upload(ADMIN)).status).toBe(503)
  expect(files.remove).toHaveBeenCalledOnce()
  expect(await photosOf()).toBeUndefined()
  log.mockRestore()
})

test('quitar una foto la saca del catálogo, aunque no se pueda borrar el archivo', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const id = await idOf(await upload(ADMIN))
  files.remove.mockRejectedValueOnce(new Error('falla'))
  expect((await remove(id)).status).toBe(204)
  expect(files.remove).toHaveBeenCalledWith(ADMIN, id)
  expect(await photosOf()).toBeUndefined()
  expect((await remove(id)).status).toBe(404)
  expect((await remove('x')).status).toBe(404)
  log.mockRestore()
})

test('las imágenes son públicas y se guardan en caché', async () => {
  const response = await app.request(photoUrl(PHOTO, 'small'))
  expect(response.status).toBe(200)
  expect(files.read).toHaveBeenCalledWith(PHOTO, 'small')
  expect(response.headers.get('content-type')).toBe('image/jpeg')
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
})

test('una imagen que no existe da 404 y no se guarda en caché', async () => {
  files.read.mockResolvedValueOnce(null)
  const response = await app.request(photoUrl(PHOTO, 'large'))
  expect(response.status).toBe(404)
  expect(response.headers.get('cache-control')).toBe('no-store')
  for (const path of ['/api/photos/..%2Fotra/large.jpg', `/api/photos/${PHOTO}/otra.jpg`]) {
    expect((await app.request(path)).status).toBe(404)
  }
  expect(files.read).toHaveBeenCalledOnce()
})

test('en Supabase Storage solo escribe un administrador, y solo en su carpeta', async () => {
  const as = (user: string, sql: string) =>
    fixture.db.exec(`reset role; set test.uid = '${user}'; set role authenticated; ${sql}`)
  const insert = (bucket = 'spot-photos') => `insert into storage.objects (bucket_id, name) values ('${bucket}', 'x')`
  await as(ADMIN, insert())
  await expect(as(ADMIN, insert('otra'))).rejects.toThrow('row-level security')
  await expect(as(ANA, insert())).rejects.toThrow('row-level security')
  await as(ANA, 'delete from storage.objects')
  await fixture.db.exec('reset role')
  expect(await fixture.query('select name from storage.objects', [])).toHaveLength(1)
  await as(ADMIN, 'delete from storage.objects')
  await fixture.db.exec('reset role')
  expect(await fixture.query('select name from storage.objects', [])).toEqual([])
})

test('habla con Supabase Storage con la sesión del administrador', async () => {
  const request = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}'))
  const storage = createPhotoFiles('https://x.supabase.co', request)
  await storage.save('ficha', PHOTO, 'large', jpeg())
  await storage.remove('ficha', PHOTO)
  await storage.read(PHOTO, 'small')
  const base = 'https://x.supabase.co/storage/v1/object'
  expect(request.mock.calls.map(([url, { method }]) => `${method} ${url}`)).toEqual([
    `POST ${base}/spot-photos/${PHOTO}/large.jpg`, `DELETE ${base}/spot-photos`, `GET ${base}/public/spot-photos/${PHOTO}/small.jpg`,
  ])
  expect(request.mock.calls[0][1].headers).toMatchObject({ Authorization: 'Bearer ficha', 'Content-Type': 'image/jpeg' })
  expect(request.mock.calls[2][1].headers).toBeUndefined()
  request.mockResolvedValue(new Response('{}', { status: 400 }))
  expect(await storage.read(PHOTO, 'small')).toBeNull()
  await expect(storage.save('ficha', PHOTO, 'large', jpeg())).rejects.toThrow('400')
})
