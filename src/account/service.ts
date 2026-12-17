import type { AuthClient } from '@supabase/auth-js'
import { isSpot } from '../spots/logic'
import { isUuid } from '../uuid'
import type { Photo } from '../spots/photos'
import type { PendingProposal, Spot } from '../spots/types'
import { UserError } from '../userError'
import type { AccountSpots } from './accountRepository'
import type { Review } from './useReview'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'

/** `unfinished`: ha entrado con Google, pero aún no ha declarado su edad. */
export type Account = { kind: 'signed-out' } | { kind: 'unfinished' | 'ready'; email: string; admin?: true }

export interface AccountService {
  /** Al abrir la página: termina la entrada con Google o recupera la sesión guardada. */
  resume(): Promise<Account>
  /** Lleva a Google; la página se descarga. */
  signIn(): Promise<void>
  create(): Promise<Account>
  signOut(): Promise<void>
  /** Borra la cuenta y todos sus datos. También sirve para cancelar antes de crearla. */
  remove(): Promise<void>
  /** La sesión puede acabar sola o desde otra pestaña. */
  onSignedOut(listener: () => void): () => void
  spots: AccountSpots
  /** Estas dos solo responden a los administradores. */
  review: Review
  photos: {
    /** Devuelve el identificador de la foto. */
    add(spot: string, photo: Photo): Promise<string>
    remove(id: string): Promise<void>
  }
}

export type Auth = Pick<
  InstanceType<typeof AuthClient>,
  'exchangeCodeForSession' | 'getSession' | 'onAuthStateChange' | 'signInWithOAuth' | 'signOut'
>

export const SESSION_KEY = 'skate-spots:session'
const SIGNED_OUT: Account = { kind: 'signed-out' }
const TIMEOUT = 15_000
/** Una foto con poca cobertura. */
const UPLOAD_TIMEOUT = 60_000
const RESOLVED = { already_resolved: 'This suggestion was withdrawn or already reviewed.' }
const CALLBACK_PARAMS = ['code', 'error', 'error_code', 'error_description']

/** Se descarga solo cuando hace falta: quien únicamente mira el mapa no la necesita. */
async function loadAuth(): Promise<Auth> {
  const { AuthClient } = await import('@supabase/auth-js')
  return new AuthClient({
    url: `${SUPABASE_URL}/auth/v1`,
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    storageKey: SESSION_KEY,
    flowType: 'pkce',
    // La vuelta de Google se trata en `resume`.
    detectSessionInUrl: false,
  })
}

/** Lee la respuesta de Google y la quita de la dirección, para que no se quede en el historial. */
function takeCallback() {
  const url = new URL(location.href)
  const [code, error] = [url.searchParams.get('code'), url.searchParams.get('error')]
  if (code === null && error === null) return { code, error }
  for (const param of CALLBACK_PARAMS) url.searchParams.delete(param)
  url.hash = ''
  history.replaceState(history.state, '', url)
  return { code, error }
}

function hasStoredSession() {
  try {
    return localStorage.getItem(SESSION_KEY) !== null
  } catch {
    return false
  }
}

type Request = (url: string, init: RequestInit) => Promise<Response>

export function createAccountService(
  load: () => Promise<Auth> = loadAuth,
  request: Request = (url, init) => fetch(url, init),
): AccountService {
  const listeners = new Set<() => void>()
  let loading: Promise<Auth> | undefined
  let resuming: Promise<Account> | undefined

  function getAuth() {
    loading ??= load().then(
      (auth) => {
        auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') for (const listener of listeners) listener()
        })
        return auth
      },
      (error: unknown) => {
        // Sin conexión no se descarga: hay que poder intentarlo otra vez.
        loading = undefined
        throw error
      },
    )
    return loading
  }

  async function getSession() {
    const { data, error } = await (await getAuth()).getSession()
    if (error) throw error
    return data.session
  }

  /** Devuelve null si el servidor ya no acepta la sesión. */
  async function callApi(token: string, method: string, path: string, body?: unknown) {
    const form = body instanceof FormData
    const response = await request(`/api${path}`, {
      method,
      signal: AbortSignal.timeout(form ? UPLOAD_TIMEOUT : TIMEOUT),
      // El navegador pone el tipo de los formularios.
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined && !form && { 'Content-Type': 'application/json' }) },
      body: body === undefined || form ? body : JSON.stringify(body),
    })
    if (response.status === 401) return null
    return response
  }

  function check(response: Response) {
    if (!response.ok) throw new Error(`La API ha respondido ${response.status}`)
    return response
  }

  async function call(method: string, path: string, body?: unknown) {
    const session = await getSession()
    const response = session && (await callApi(session.access_token, method, path, body))
    if (response) return response
    await forgetSession()
    throw new UserError('Your session has ended. Sign in again.')
  }

  /** Los errores con un motivo conocido se explican con su mensaje; los demás son fallos. */
  async function explain(response: Response, messages: Record<string, string>) {
    if (response.ok) return response
    const body = (await response.json().catch(() => null)) as { error?: { code?: string } } | null
    const message = messages[body?.error?.code ?? '']
    if (message) throw new UserError(message)
    return check(response)
  }

  function readSpot(value: unknown): Spot {
    if (!isSpot(value) || value.source !== 'user') throw new Error('La API ha devuelto un spot no válido')
    return value
  }

  /** Solo en este dispositivo. Funciona sin conexión, así que un aviso de Supabase no importa. */
  async function forgetSession() {
    await (await getAuth()).signOut({ scope: 'local' })
  }

  async function run(method: 'GET' | 'POST'): Promise<Account> {
    const session = await getSession()
    if (!session) return SIGNED_OUT
    const response = await callApi(session.access_token, method, '/me', method === 'POST' ? { over16: true } : undefined)
    if (!response) {
      await forgetSession()
      return SIGNED_OUT
    }
    const { account } = (await check(response).json()) as { account: { admin?: boolean } | null }
    return {
      kind: account ? 'ready' : 'unfinished',
      email: session.user.email ?? '',
      ...(account?.admin === true && { admin: true }),
    }
  }

  async function resume() {
    const { code, error } = takeCallback()
    // Cancelar en la pantalla de Google no es un fallo.
    if (error !== null && error !== 'access_denied') throw new Error(`Google o Supabase han respondido ${error}`)
    if (code !== null) {
      const result = await (await getAuth()).exchangeCodeForSession(code)
      if (result.error) throw result.error
    } else if (!hasStoredSession()) return SIGNED_OUT
    return run('GET')
  }

  return {
    // React repite los efectos en desarrollo, y el código de Google solo se puede usar una vez.
    resume: () => (resuming ??= resume().finally(() => { resuming = undefined })),
    async signIn() {
      const back = new URL('/', location.origin)
      const spot = new URLSearchParams(location.search).get('spot')
      if (spot !== null) back.searchParams.set('spot', spot)
      const { error } = await (await getAuth()).signInWithOAuth({
        provider: 'google',
        // Elegir cuenta siempre: el dispositivo puede ser compartido.
        options: { redirectTo: back.href, queryParams: { prompt: 'select_account' } },
      })
      if (error) throw error
    },
    create: () => run('POST'),
    signOut: forgetSession,
    async remove() {
      const session = await getSession()
      const response = session && (await callApi(session.access_token, 'DELETE', '/me'))
      if (response) check(response)
      await forgetSession()
    },
    onSignedOut(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    spots: {
      async list() {
        const { spots } = (await check(await call('GET', '/me/spots')).json()) as { spots: unknown[] }
        return spots.map(readSpot)
      },
      async save(id, draft) {
        const response = await explain(await call('PUT', `/me/spots/${id}`, draft), {
          limit_reached: 'Your account is full. Delete a spot to add another one.',
          locked: "This spot is in review or already on the public map, so it can't be edited.",
        })
        return readSpot(((await response.json()) as { spot: unknown }).spot)
      },
      async remove(id) {
        const response = await call('DELETE', `/me/spots/${id}`)
        // Ya se borró desde otro dispositivo.
        if (response.status !== 404) check(response)
      },
      async propose(id) {
        await explain(await call('POST', `/me/spots/${id}/proposal`, { confirmed: true }), {
          incomplete: 'Add the city, country and description first.',
          limit_reached: 'You have too many suggestions in review. Wait for some of them to be reviewed.',
          locked: 'This spot is already on the public map.',
          not_found: 'This spot is no longer in your account.',
        })
      },
      async withdraw(id) {
        await explain(await call('DELETE', `/me/spots/${id}/proposal`), {
          already_resolved: 'This suggestion has already been reviewed.',
        })
      },
    },
    review: {
      async list() {
        const { proposals } = (await check(await call('GET', '/admin/proposals')).json()) as { proposals: PendingProposal[] }
        return proposals.map((proposal) => ({ ...proposal, spot: readSpot(proposal.spot) }))
      },
      async approve(id, draft) {
        await explain(await call('POST', `/admin/proposals/${id}/approve`, draft), RESOLVED)
      },
      async reject(id, rejection) {
        await explain(await call('POST', `/admin/proposals/${id}/reject`, rejection), RESOLVED)
      },
      async retire(publicId, rejection) {
        await explain(await call('POST', `/admin/spots/${publicId}/retire`, rejection), {
          not_found: 'This spot is no longer on the map.',
        })
      },
    },
    photos: {
      async add(spot, { large, small }) {
        const form = new FormData()
        form.set('large', large)
        form.set('small', small)
        const response = await explain(await call('POST', `/admin/spots/${encodeURIComponent(spot)}/photos`, form), {
          limit_reached: 'This spot already has the maximum number of photos.',
          not_found: 'This spot is no longer on the map.',
        })
        const { id } = (await response.json()) as { id: unknown }
        if (!isUuid(id)) throw new Error('La API ha devuelto una foto no válida')
        return id
      },
      async remove(id) {
        const response = await call('DELETE', `/admin/photos/${id}`)
        // Ya se quitó desde otro dispositivo.
        if (response.status !== 404) check(response)
      },
    },
  }
}
