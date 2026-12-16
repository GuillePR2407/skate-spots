import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { isSpot, validateDraft } from '../src/spots/logic'
import { TEXT_LIMITS } from '../src/spots/types'
import type { SpotDraft } from '../src/spots/types'
import type { AccountStore } from './accountStore'
import { failure } from './failure'
import type { ReadSession } from './session'
import { isUuid } from './uuid'

export interface Accounts {
  readSession: ReadSession
  store: AccountStore
}

const MAX_BODY = 32 * 1024
const TEXT_FIELDS = ['name', 'city', 'country', 'description'] as const

const UNAUTHENTICATED = failure('unauthenticated', 'Sign in to continue')
const ACCOUNT_REQUIRED = failure('account_required', 'Finish creating your account first')
const BAD_ID = failure('invalid_request', 'The spot id must be a UUID')

/** Copia solo los campos que puede elegir quien guarda. */
function readDraft(body: unknown): SpotDraft | null {
  const value: unknown = typeof body === 'object' && body !== null ? { ...body, id: '', source: 'user' } : null
  if (!isSpot(value)) return null
  const { name, city, country, lat, lng, type, status, description, obstacles } = value
  const result = validateDraft({
    name, city, country, lat, lng, type, status, description, obstacles: [...new Set(obstacles)],
  })
  if (!result.ok) return null
  const { draft } = result
  // PostgreSQL no admite el carácter nulo en los textos.
  const fits = TEXT_FIELDS.every((key) => draft[key].length <= TEXT_LIMITS[key] && !draft[key].includes('\0'))
  return fits ? draft : null
}

export function createAccountRoutes<Bindings extends object>(getAccounts: (env: Bindings) => Accounts) {
  const app = new Hono<{ Bindings: Bindings; Variables: { user: string; store: AccountStore } }>()

  app.use(async (c, next) => {
    const token = /^Bearer (\S+)$/i.exec(c.req.header('Authorization') ?? '')?.[1]
    if (!token) return c.json(UNAUTHENTICATED, 401)
    const { readSession, store } = getAccounts(c.env)
    const user = await readSession(token)
    if (!user) return c.json(UNAUTHENTICATED, 401)
    c.set('user', user)
    c.set('store', store)
    await next()
  })
  app.use(
    bodyLimit({ maxSize: MAX_BODY, onError: (c) => c.json(failure('invalid_request', 'The request is too large'), 413) }),
  )

  app.get('/', async (c) => {
    const user = c.get('user')
    return c.json({ account: (await c.get('store').exists(user)) ? { id: user } : null })
  })

  app.post('/', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { over16?: unknown } | null
    if (body?.over16 !== true) return c.json(failure('invalid_request', 'You must be 16 or older'), 400)
    const user = c.get('user')
    // Una sesión sigue valiendo un rato después de borrar la cuenta: no debe servir para recrearla.
    return (await c.get('store').create(user)) ? c.json({ account: { id: user } }) : c.json(UNAUTHENTICATED, 401)
  })

  app.delete('/', async (c) => {
    await c.get('store').remove(c.get('user'))
    return c.body(null, 204)
  })

  app.get('/spots', async (c) => {
    const spots = await c.get('store').list(c.get('user'))
    return spots ? c.json({ spots }) : c.json(ACCOUNT_REQUIRED, 403)
  })

  app.put('/spots/:id', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.json(BAD_ID, 400)
    const draft = readDraft(await c.req.json().catch(() => null))
    if (!draft) return c.json(failure('invalid_request', "The spot isn't valid"), 400)
    const spot = await c.get('store').save(c.get('user'), id, draft)
    if (spot === null) return c.json(ACCOUNT_REQUIRED, 403)
    if (spot === 'limit') return c.json(failure('limit_reached', "You've reached the maximum number of spots"), 409)
    return c.json({ spot })
  })

  app.delete('/spots/:id', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.json(BAD_ID, 400)
    const removed = await c.get('store').removeSpot(c.get('user'), id)
    return removed ? c.body(null, 204) : c.json(failure('not_found', 'Spot not found'), 404)
  })

  return app
}
