import postgres from 'postgres'
import { createAccountStore } from './accountStore'
import { createApp } from './app'
import { createPhotoFiles, createPhotoStore } from './photoStore'
import { createProposalStore } from './proposalStore'
import { createSessionReader } from './session'
import type { ReadSession } from './session'
import { createSpotStore } from './spotStore'
import type { Query } from './spotStore'
import { createVideoFeed } from './videos'

interface Database {
  connectionString: string
}

interface Env {
  /** Falta hasta que se configura la base de datos (docs/api.md). */
  HYPERDRIVE?: Database
  /** Sin caché y con otro usuario. Faltan hasta que se configuran las cuentas (docs/accounts.md). */
  HYPERDRIVE_ACCOUNTS?: Database
  SUPABASE_URL?: string
}

/** Abre una conexión por consulta: Hyperdrive mantiene las de verdad, así que es barato. */
function connect(database: Database | undefined): Query {
  return async (text, params) => {
    if (!database) throw new Error('Falta configurar Hyperdrive')
    const sql = postgres(database.connectionString, { max: 1, connect_timeout: 5, fetch_types: false })
    try {
      return await sql.unsafe(text, params)
    } finally {
      await sql.end({ timeout: 1 })
    }
  }
}

/** Se conserva entre peticiones para no pedir las claves públicas cada vez. No guarda datos de nadie. */
let sessions: { url: string; read: ReadSession } | undefined

function sessionReader(url: string | undefined): ReadSession {
  if (!url) throw new Error('Falta configurar SUPABASE_URL')
  if (sessions?.url !== url) sessions = { url, read: createSessionReader(url) }
  return sessions.read
}

/** La lista de vídeos se guarda aquí media hora: así no se pregunta a YouTube en cada visita. */
const videos = createVideoFeed()

const app = createApp<Env>(
  (env) => createSpotStore(connect(env.HYPERDRIVE)),
  (env) => ({
    readSession: sessionReader(env.SUPABASE_URL),
    store: createAccountStore(connect(env.HYPERDRIVE_ACCOUNTS)),
    proposals: createProposalStore(connect(env.HYPERDRIVE_ACCOUNTS)),
    photos: createPhotoStore(connect(env.HYPERDRIVE_ACCOUNTS)),
  }),
  (env) => createPhotoFiles(env.SUPABASE_URL),
  () => videos,
)

export default {
  fetch: (request: Request, env: Env) => app.fetch(request, env),

  /**
   * Supabase pausa los proyectos gratuitos sin actividad; now() evita que Hyperdrive responda de su caché.
   * También borra a quien no terminó de crear la cuenta.
   */
  async scheduled(_controller: unknown, env: Env) {
    await Promise.all([
      env.HYPERDRIVE && connect(env.HYPERDRIVE)('select now(), count(*) from public.spots', []),
      env.HYPERDRIVE_ACCOUNTS && createAccountStore(connect(env.HYPERDRIVE_ACCOUNTS)).removeUnfinished(),
    ])
  },
}
