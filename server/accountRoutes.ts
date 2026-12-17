import { Hono } from 'hono'
import { UNAUTHENTICATED, limitBody, requireSession } from './auth'
import type { Accounts, SessionEnv } from './auth'
import { failure } from './failure'
import { readDraft } from './readBody'
import { isUuid } from '../src/uuid'

const ACCOUNT_REQUIRED = failure('account_required', 'Finish creating your account first')
const BAD_ID = failure('invalid_request', 'The spot id must be a UUID')
const NOT_FOUND = failure('not_found', 'Spot not found')

export function createAccountRoutes<Bindings extends object>(getAccounts: (env: Bindings) => Accounts) {
  const app = new Hono<SessionEnv<Bindings>>()

  app.use(requireSession(getAccounts))
  app.use(limitBody)

  app.get('/', async (c) => {
    const user = c.get('user')
    const account = await c.get('store').find(user)
    return c.json({ account: account && { id: user, ...account } })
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
    if (spot === 'locked') return c.json(failure('locked', "A spot can't be edited while in review or once on the public map"), 409)
    return c.json({ spot })
  })

  app.delete('/spots/:id', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.json(BAD_ID, 400)
    const removed = await c.get('store').removeSpot(c.get('user'), id)
    return removed ? c.body(null, 204) : c.json(NOT_FOUND, 404)
  })

  app.post('/spots/:id/proposal', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.json(BAD_ID, 400)
    const body = (await c.req.json().catch(() => null)) as { confirmed?: unknown } | null
    if (body?.confirmed !== true) return c.json(failure('invalid_request', "Confirm that it's a public place"), 400)
    switch (await c.get('proposals').submit(c.get('user'), id)) {
      case 'pending':
        return c.json({ proposal: { state: 'pending' } })
      case 'missing':
        return c.json(NOT_FOUND, 404)
      case 'incomplete':
        return c.json(failure('incomplete', 'Add the city, country and description, and check that the spot still exists'), 400)
      case 'limit':
        return c.json(failure('limit_reached', 'You have too many suggestions in review'), 409)
      case 'approved':
        return c.json(failure('locked', 'This spot is already on the public map'), 409)
    }
  })

  app.delete('/spots/:id/proposal', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.json(BAD_ID, 400)
    const withdrawn = await c.get('proposals').withdraw(c.get('user'), id)
    return withdrawn ? c.body(null, 204) : c.json(failure('already_resolved', "This spot isn't in review"), 409)
  })

  return app
}
