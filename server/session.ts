import { verifyWithJwks } from 'hono/jwt'
import { isUuid } from '../src/uuid'

/** Devuelve el id del usuario, o null si la sesión no vale. Falla si no se puede comprobar. */
export type ReadSession = (token: string) => Promise<string | null>

type PublicKeys = NonNullable<Parameters<typeof verifyWithJwks>[1]['keys']>
type Request = (url: string, init: { signal: AbortSignal }) => Promise<Response>

const KEYS_LIFETIME = 600_000

/** Comprueba las sesiones de Supabase con sus claves públicas, sin preguntarle en cada petición. */
export function createSessionReader(
  supabaseUrl: string,
  request: Request = (url, init) => fetch(url, init),
): ReadSession {
  const iss = `${supabaseUrl}/auth/v1`
  let cached: { keys: PublicKeys; until: number } | undefined

  async function loadKeys(): Promise<PublicKeys> {
    if (cached && Date.now() < cached.until) return cached.keys
    const response = await request(`${iss}/.well-known/jwks.json`, { signal: AbortSignal.timeout(5_000) })
    if (!response.ok) throw new Error(`Supabase ha respondido ${response.status} al pedir las claves`)
    const { keys } = (await response.json()) as { keys?: PublicKeys }
    // Vacío si el proyecto usa todavía el secreto compartido antiguo.
    if (!keys?.length) throw new Error('Supabase no tiene claves públicas para comprobar sesiones')
    cached = { keys, until: Date.now() + KEYS_LIFETIME }
    return keys
  }

  return async (token) => {
    const keys = await loadKeys()
    try {
      const { sub, exp } = await verifyWithJwks(token, {
        keys,
        allowedAlgorithms: ['ES256', 'RS256'],
        // Sin "iat": un segundo de diferencia entre relojes rechazaría a quien acaba de entrar.
        verification: { iss, aud: 'authenticated', iat: false },
      })
      return typeof exp === 'number' && isUuid(sub) ? sub : null
    } catch {
      return null
    }
  }
}
