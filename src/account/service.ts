import type { AuthClient } from '@supabase/auth-js'
import { isSpot } from '../spots/logic'
import type { Spot } from '../spots/types'
import { UserError } from '../userError'
import type { AccountSpots } from './accountRepository'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'

/** `unfinished`: ha entrado con Google, pero aún no ha declarado su edad. */
export type Account = { kind: 'signed-out' } | { kind: 'unfinished' | 'ready'; email: string }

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
}

export type Auth = Pick<
  InstanceType<typeof AuthClient>,
  'exchangeCodeForSession' | 'getSession' | 'onAuthStateChange' | 'signInWithOAuth' | 'signOut'
>

export const SESSION_KEY = 'skate-spots:session'
const SIGNED_OUT: Account = { kind: 'signed-out' }
const TIMEOUT = 15_000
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
  async function callApi(token: string, method: string, path = '', body?: unknown) {
    const response = await request(`/api/me${path}`, {
      method,
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (response.status === 401) return null
    return response
  }

  function check(response: Response) {
    if (!response.ok) throw new Error(`La API ha respondido ${response.status}`)
    return response
  }

  async function callSpots(method: string, path: string, body?: unknown) {
    const session = await getSession()
    const response = session && (await callApi(session.access_token, method, `/spots${path}`, body))
    if (response) return response
    await forgetSession()
    throw new UserError('Your session has ended. Sign in again.')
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
    const response = await callApi(session.access_token, method, '', method === 'POST' ? { over16: true } : undefined)
    if (!response) {
      await forgetSession()
      return SIGNED_OUT
    }
    const { account } = (await check(response).json()) as { account: object | null }
    return { kind: account ? 'ready' : 'unfinished', email: session.user.email ?? '' }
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
      const response = session && (await callApi(session.access_token, 'DELETE'))
      if (response) check(response)
      await forgetSession()
    },
    onSignedOut(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    spots: {
      async list() {
        const { spots } = (await check(await callSpots('GET', '')).json()) as { spots: unknown[] }
        return spots.map(readSpot)
      },
      async save(id, draft) {
        const response = await callSpots('PUT', `/${id}`, draft)
        if (response.status === 409) throw new UserError('Your account is full. Delete a spot to add another one.')
        return readSpot(((await check(response).json()) as { spot: unknown }).spot)
      },
      async remove(id) {
        const response = await callSpots('DELETE', `/${id}`)
        // Ya se borró desde otro dispositivo.
        if (response.status !== 404) check(response)
      },
    },
  }
}
