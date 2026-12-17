import { Hono } from 'hono'
import { missingForProposal } from '../src/spots/logic'
import { limitBody, requireSession } from './auth'
import type { Accounts, SessionEnv } from './auth'
import { failure } from './failure'
import { readDraft, readRejection } from './readBody'
import { isUuid } from '../src/uuid'

const NOT_FOUND = failure('not_found', 'Not found')
const RESOLVED = failure('already_resolved', 'This suggestion is no longer waiting for review')
const BAD_REJECTION = failure('invalid_request', 'Choose a reason')

/** Revisión de propuestas. Para quien no es administrador, estas rutas no existen. */
export function createAdminRoutes<Bindings extends object>(getAccounts: (env: Bindings) => Accounts) {
  const app = new Hono<SessionEnv<Bindings>>()

  app.use(requireSession(getAccounts))
  app.use(async (c, next) => {
    if (!(await c.get('proposals').isAdmin(c.get('user')))) return c.json(NOT_FOUND, 404)
    await next()
  })
  app.use(limitBody)

  app.get('/proposals', async (c) => c.json({ proposals: await c.get('proposals').listPending() }))

  app.post('/proposals/:id/approve', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.json(NOT_FOUND, 404)
    const draft = readDraft(await c.req.json().catch(() => null))
    if (!draft || missingForProposal(draft).length > 0) {
      return c.json(failure('invalid_request', "The spot isn't valid"), 400)
    }
    const publicId = await c.get('proposals').approve(c.get('user'), id, draft)
    return publicId ? c.json({ id: publicId }) : c.json(RESOLVED, 409)
  })

  app.post('/proposals/:id/reject', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.json(NOT_FOUND, 404)
    const rejection = readRejection(await c.req.json().catch(() => null))
    if (!rejection) return c.json(BAD_REJECTION, 400)
    return (await c.get('proposals').reject(c.get('user'), id, rejection)) ? c.body(null, 204) : c.json(RESOLVED, 409)
  })

  app.post('/spots/:id/retire', async (c) => {
    const id = c.req.param('id')
    // Los spots propuestos siempre tienen un UUID; los del catálogo propio, no.
    if (!isUuid(id)) return c.json(NOT_FOUND, 404)
    const rejection = readRejection(await c.req.json().catch(() => null))
    if (!rejection) return c.json(BAD_REJECTION, 400)
    return (await c.get('proposals').retire(c.get('user'), id, rejection)) ? c.body(null, 204) : c.json(NOT_FOUND, 404)
  })

  return app
}
