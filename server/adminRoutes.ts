import { Hono } from 'hono'
import { missingForProposal } from '../src/spots/logic'
import { limitBody, limitPhoto, requireSession } from './auth'
import type { Accounts, SessionEnv } from './auth'
import { failure } from './failure'
import type { PhotoFiles } from './photoStore'
import { readDraft, readPhoto, readRejection } from './readBody'
import { isUuid } from '../src/uuid'

const NOT_FOUND = failure('not_found', 'Not found')
const RESOLVED = failure('already_resolved', 'This suggestion is no longer waiting for review')
const BAD_REJECTION = failure('invalid_request', 'Choose a reason')

/** Si no se puede borrar, queda un archivo suelto que nadie ve: no debe estropear lo demás. */
const removeFiles = (files: PhotoFiles, token: string, photo: string) =>
  files.remove(token, photo).catch((error: Error) => console.error(error.stack ?? error.message))

/** Revisión de propuestas y fotos. Para quien no es administrador, estas rutas no existen. */
export function createAdminRoutes<Bindings extends object>(
  getAccounts: (env: Bindings) => Accounts,
  getFiles: (env: Bindings) => PhotoFiles,
) {
  const app = new Hono<SessionEnv<Bindings>>()

  app.use(requireSession(getAccounts))
  app.use(async (c, next) => {
    if (!(await c.get('proposals').isAdmin(c.get('user')))) return c.json(NOT_FOUND, 404)
    await next()
  })

  // Antes de `limitBody`, que es demasiado poco para una foto.
  app.use('/spots/:id/photos', limitPhoto)
  app.post('/spots/:id/photos', async (c) => {
    const photo = await readPhoto(await c.req.formData().catch(() => null))
    if (!photo) return c.json(failure('invalid_request', "The photo isn't valid"), 400)
    const [files, token, id] = [getFiles(c.env), c.get('token'), crypto.randomUUID()]
    let result: 'added' | 'limit' | null = null
    try {
      await files.save(token, id, 'large', photo.large)
      await files.save(token, id, 'small', photo.small)
      result = await c.get('photos').add(c.get('user'), c.req.param('id'), id)
    } finally {
      if (result !== 'added') await removeFiles(files, token, id)
    }
    if (result === 'limit') return c.json(failure('limit_reached', 'This spot has too many photos'), 409)
    return result ? c.json({ id }, 201) : c.json(NOT_FOUND, 404)
  })

  app.use(limitBody)

  app.delete('/photos/:id', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id) || !(await c.get('photos').remove(c.get('user'), id))) return c.json(NOT_FOUND, 404)
    await removeFiles(getFiles(c.env), c.get('token'), id)
    return c.body(null, 204)
  })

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
