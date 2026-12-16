import postgres from 'postgres'
import { createApp } from './app'
import { createSpotStore } from './spotStore'
import type { Query } from './spotStore'

interface Env {
  /** Falta hasta que se configura la base de datos (docs/api.md). */
  HYPERDRIVE?: { connectionString: string }
}

/** Abre una conexión por consulta: Hyperdrive mantiene las de verdad, así que es barato. */
function connect(env: Env): Query {
  return async (text, params) => {
    if (!env.HYPERDRIVE) throw new Error('Falta configurar Hyperdrive')
    const sql = postgres(env.HYPERDRIVE.connectionString, { max: 1, connect_timeout: 5, fetch_types: false })
    try {
      return await sql.unsafe(text, params)
    } finally {
      await sql.end({ timeout: 1 })
    }
  }
}

const app = createApp<Env>((env) => createSpotStore(connect(env)))

export default {
  fetch: (request: Request, env: Env) => app.fetch(request, env),

  /** Supabase pausa los proyectos gratuitos sin actividad. now() evita que Hyperdrive responda de su caché. */
  async scheduled(_controller: unknown, env: Env) {
    if (env.HYPERDRIVE) await connect(env)('select now(), count(*) from public.spots', [])
  },
}
