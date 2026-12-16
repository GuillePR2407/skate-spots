import { Hono } from 'hono'
import type { Coordinates } from '../src/spots/types'
import type { SpotStore } from './spotStore'

const DEFAULT_RADIUS = 2_000
const MAX_RADIUS = 50_000

const failure = (code: string, message: string) => ({ error: { code, message } })

/** Number('') es 0: un texto vacío no debe pasar por una coordenada válida. */
const toNumber = (text: string) => (text.trim() === '' ? NaN : Number(text))

function parsePoint(text: string): Coordinates | null {
  const parts = text.split(',').map(toNumber)
  const [lat, lng] = parts
  return parts.length === 2 && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

/** `getStore` se llama en cada petición: un Worker no puede compartir conexiones entre peticiones. */
export function createApp<Bindings extends object>(getStore: (env: Bindings) => SpotStore) {
  const app = new Hono<{ Bindings: Bindings }>()

  app.use(async (c, next) => {
    await next()
    c.res.headers.set('Cache-Control', c.res.ok ? 'public, max-age=300' : 'no-store')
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

  app.notFound((c) => c.json(failure('not_found', 'Not found'), 404))

  // Lo único que puede fallar aquí es la base de datos. El detalle queda en el registro de Cloudflare.
  app.onError((error, c) => {
    console.error(error)
    return c.json(failure('unavailable', 'Spots are temporarily unavailable'), 503)
  })

  return app
}
