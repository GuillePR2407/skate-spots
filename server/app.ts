import { Hono } from 'hono'
import { PHOTO_SIZES } from '../src/spots/photos'
import type { Coordinates } from '../src/spots/types'
import { isUuid } from '../src/uuid'
import { createAccountRoutes } from './accountRoutes'
import { createAdminRoutes } from './adminRoutes'
import type { Accounts } from './auth'
import { failure } from './failure'
import type { PhotoFiles } from './photoStore'
import type { SpotStore } from './spotStore'
import type { VideoFeed } from './videos'

const DEFAULT_RADIUS = 2_000
const MAX_RADIUS = 50_000

/** Number('') es 0: un texto vacío no debe pasar por una coordenada válida. */
const toNumber = (text: string) => (text.trim() === '' ? NaN : Number(text))

function parsePoint(text: string): Coordinates | null {
  const parts = text.split(',').map(toNumber)
  const [lat, lng] = parts
  return parts.length === 2 && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

/** Las funciones se llaman en cada petición: un Worker no puede compartir conexiones entre peticiones. */
export function createApp<Bindings extends object>(
  getStore: (env: Bindings) => SpotStore,
  getAccounts: (env: Bindings) => Accounts,
  getFiles: (env: Bindings) => PhotoFiles,
  getVideos: (env: Bindings) => VideoFeed = () => {
    throw new Error('Falta configurar los vídeos')
  },
) {
  const app = new Hono<{ Bindings: Bindings }>()

  app.use(async (c, next) => {
    await next()
    // Solo el catálogo, las fotos y los vídeos son públicos: cualquier otra ruta puede llevar datos personales.
    const isPublic = (path: string) => c.res.ok && c.req.path.startsWith(path)
    const cache = isPublic('/api/photos/')
      ? // Una foto no cambia nunca: otra foto tiene otro identificador.
        'public, max-age=31536000, immutable'
      : isPublic('/api/spots')
        ? 'public, max-age=300'
        : isPublic('/api/videos/')
          ? 'public, max-age=86400'
          : isPublic('/api/videos')
            ? 'public, max-age=1800'
            : 'no-store'
    c.res.headers.set('Cache-Control', cache)
  })

  app.get('/api/videos', async (c) => c.json({ videos: await getVideos(c.env).list() }))

  app.get('/api/videos/:id/thumbnail.jpg', async (c) => {
    const image = await getVideos(c.env).thumbnail(c.req.param('id'))
    if (!image) return c.json(failure('not_found', 'Video not found'), 404)
    return c.body(image, 200, { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff' })
  })

  app.get('/api/spots', async (c) => {
    const { near, radius } = c.req.query()
    if (near === undefined) {
      if (radius !== undefined) return c.json(failure('invalid_request', 'radius needs near'), 400)
      return c.json({ spots: await getStore(c.env).list() })
    }
    const point = parsePoint(near)
    if (!point) return c.json(failure('invalid_request', 'near must be "lat,lng"'), 400)
    const metres = radius === undefined ? DEFAULT_RADIUS : toNumber(radius)
    if (!(metres > 0 && metres <= MAX_RADIUS)) {
      return c.json(failure('invalid_request', `radius must be between 1 and ${MAX_RADIUS} metres`), 400)
    }
    return c.json({ spots: await getStore(c.env).near(point, metres) })
  })

  app.get('/api/spots/:id', async (c) => {
    const spot = await getStore(c.env).find(c.req.param('id'))
    return spot ? c.json({ spot }) : c.json(failure('not_found', 'Spot not found'), 404)
  })

  app.get('/api/photos/:id/:file', async (c) => {
    const { id, file } = c.req.param()
    const size = PHOTO_SIZES.find((name) => file === `${name}.jpg`)
    const image = isUuid(id) && size ? await getFiles(c.env).read(id, size) : null
    if (!image) return c.json(failure('not_found', 'Photo not found'), 404)
    return c.body(image, 200, { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff' })
  })

  app.route('/api/me', createAccountRoutes(getAccounts))
  app.route('/api/admin', createAdminRoutes(getAccounts, getFiles))

  app.notFound((c) => c.json(failure('not_found', 'Not found'), 404))

  // Aquí solo falla la base de datos o Supabase. Se registra el mensaje y no el error entero, porque
  // los de PostgreSQL pueden incluir los datos de la fila.
  app.onError((error, c) => {
    console.error(error.stack ?? error.message)
    return c.json(failure('unavailable', 'The service is temporarily unavailable'), 503)
  })

  return app
}
