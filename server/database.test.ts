import { afterAll, beforeAll, expect, test } from 'vitest'
import { CURATED_SPOTS } from '../src/spots/curated'
import { isSpot } from '../src/spots/logic'
import { OBSTACLE_LABELS, STATUS_LABELS, TYPE_LABELS } from '../src/spots/types'
import committedSeed from './seed.sql?raw'
import { buildSeed } from './seed'
import { createSpotStore } from './spotStore'
import type { SpotStore } from './spotStore'
import { openTestDb } from './testDb'

let fixture: Awaited<ReturnType<typeof openTestDb>>
let store: SpotStore
beforeAll(async () => {
  fixture = await openTestDb()
  store = createSpotStore(fixture.query)
}, 60_000)
afterAll(() => fixture.db.close())

const insert = (change: object) => {
  const spot = { id: 'x', name: 'X', city: '', country: '', lat: 41, lng: 2, type: 'street', status: 'active', description: '', obstacles: [], ...change }
  return fixture.db.query(
    `insert into spots (id, name, city, country, lat, lng, type, status, description, obstacles)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`, Object.values(spot))
}
/** Deshace lo que haga el test, también si falla. */
async function rollback(run: () => Promise<void>) {
  await fixture.db.exec('begin')
  try { await run() } finally { await fixture.db.exec('rollback; reset role') }
}

test('devuelve el catálogo tal como está en el código', async () => {
  const spots = await store.list()
  expect(spots.every(isSpot)).toBe(true)
  const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)
  expect([...spots].sort(byId)).toEqual([...CURATED_SPOTS].sort(byId))
})

test('seed.sql está al día con el catálogo', () =>
  expect(committedSeed.replace(/\r\n/g, '\n'), 'ejecuta npm run db:seed').toBe(buildSeed(CURATED_SPOTS)))

test('repetir la carga actualiza sin duplicar y quita lo que ya no está', () => rollback(async () => {
  const [first, ...rest] = CURATED_SPOTS
  // La carga lleva su propia transacción: aquí se quita para poder deshacerla.
  const sql = buildSeed([{ ...first, name: "L'altre" }, ...rest.slice(1)]).replace(/^(begin|commit);$/gm, '')
  await fixture.db.exec(sql)
  const spots = await store.list()
  expect(spots).toHaveLength(CURATED_SPOTS.length - 1)
  expect(spots.find((s) => s.id === first.id)?.name).toBe("L'altre")
}))

test('la carga del catálogo respeta los spots propuestos por la gente', () => rollback(async () => {
  await insert({ id: 'propuesto' })
  await fixture.db.exec("update spots set origin = 'proposal' where id = 'propuesto'")
  await fixture.db.exec(buildSeed(CURATED_SPOTS).replace(/^(begin|commit);$/gm, ''))
  expect(await store.find('propuesto')).not.toBeNull()
  expect(await store.list()).toHaveLength(CURATED_SPOTS.length + 1)
}))

test('busca por id', async () => {
  expect((await store.find('macba'))?.name).toBe('MACBA')
  expect(await store.find('nada')).toBeNull()
})

test('busca alrededor de un punto, del más cercano al más lejano', async () => {
  const near = await store.near({ lat: 41.38276, lng: 2.16707 }, 1000)
  expect(near.map((s) => s.id)).toEqual(['macba', 'universitat'])
})

test('acepta todos los valores que conoce la web', () => rollback(async () => {
  for (const type of Object.keys(TYPE_LABELS)) await insert({ id: `t-${type}`, type })
  for (const status of Object.keys(STATUS_LABELS)) await insert({ id: `s-${status}`, status })
  await insert({ id: 'o', obstacles: Object.keys(OBSTACLE_LABELS) })
}))

test.each([
  ['tipo', { type: 'rampa' }], ['estado', { status: 'activo' }], ['obstáculo', { obstacles: ['piscina'] }],
  ['latitud', { lat: 91 }], ['longitud', { lng: 181 }], ['latitud no numérica', { lat: NaN }], ['nombre vacío', { name: ' ' }],
])('rechaza %s que no vale', (_, change) => rollback(async () => {
  await expect(insert(change)).rejects.toThrow()
}))

test('el usuario de la API lee y busca, pero no escribe', () => rollback(async () => {
  await fixture.db.exec('set role api_reader')
  expect(await store.list()).toHaveLength(CURATED_SPOTS.length)
  expect(await store.near({ lat: 41.38276, lng: 2.16707 }, 1000)).toHaveLength(2)
  await expect(fixture.db.exec("update spots set name = 'x'")).rejects.toThrow(/permission denied/)
}))

test('otro usuario con permiso de lectura no ve nada', () => rollback(async () => {
  await fixture.db.exec('set role anon')
  expect((await fixture.db.query('select id from spots')).rows).toEqual([])
}))
