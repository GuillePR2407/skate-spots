import { beforeEach, expect, test, vi } from 'vitest'
import { SESSION_KEY, createAccountService } from './service'
import type { Auth } from './service'

const session = { access_token: 'ficha', user: { email: 'ana@example.com' } }
const respond = (account: object | null, status = 200) => async () => Response.json({ account }, { status })

function setup({ signedIn = true, request = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(respond({ id: '1' })) } = {}) {
  let current: typeof session | null = signedIn ? session : null
  let notify: (event: string) => void = () => {}
  const auth = {
    exchangeCodeForSession: vi.fn(async () => { current = session; return { error: null } }),
    getSession: vi.fn(async () => ({ data: { session: current }, error: null })),
    onAuthStateChange: vi.fn((listener: typeof notify) => { notify = listener }),
    signInWithOAuth: vi.fn(async () => ({ error: null as Error | null })),
    signOut: vi.fn(async () => { current = null; notify('SIGNED_OUT') }),
  }
  const load = vi.fn(async () => auth as unknown as Auth)
  return { auth, load, request, service: createAccountService(load, request), notify: (event: string) => notify(event) }
}

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
})

test('sin sesión guardada no descarga nada ni llama al servidor', async () => {
  const { load, request, service } = setup()
  expect(await service.resume()).toEqual({ kind: 'signed-out' })
  expect(load).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
})

test('recupera la sesión guardada y la envía al servidor', async () => {
  localStorage.setItem(SESSION_KEY, '{}')
  const { request, service } = setup()
  expect(await service.resume()).toEqual({ kind: 'ready', email: 'ana@example.com' })
  expect(request).toHaveBeenCalledWith('/api/me', expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer ficha' } }))
})

test('al volver de Google usa el código una sola vez y limpia la dirección', async () => {
  history.replaceState(null, '', '/?spot=macba&code=abc')
  const { auth, service } = setup({ signedIn: false, request: vi.fn(respond(null)) })
  const results = await Promise.all([service.resume(), service.resume()])
  expect(results).toEqual(Array(2).fill({ kind: 'unfinished', email: 'ana@example.com' }))
  expect(auth.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith('abc')
  expect(location.search).toBe('?spot=macba')
})

test('cancelar en Google no es un error', async () => {
  history.replaceState(null, '', '/?error=access_denied&error_description=x#error=access_denied')
  expect(await setup().service.resume()).toEqual({ kind: 'signed-out' })
  expect(location.href).not.toContain('error')
})

test('otro error al volver de Google sí avisa', async () => {
  history.replaceState(null, '', '/?error=server_error')
  await expect(setup().service.resume()).rejects.toThrow('server_error')
})

test('si el servidor rechaza la sesión, la olvida', async () => {
  localStorage.setItem(SESSION_KEY, '{}')
  const { auth, service } = setup({ request: vi.fn(respond(null, 401)) })
  expect(await service.resume()).toEqual({ kind: 'signed-out' })
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

test('si el servidor falla, conserva la sesión', async () => {
  localStorage.setItem(SESSION_KEY, '{}')
  const { auth, service } = setup({ request: vi.fn(respond(null, 503)) })
  await expect(service.resume()).rejects.toThrow('503')
  expect(auth.signOut).not.toHaveBeenCalled()
})

test('entrar con Google vuelve al spot que se estaba mirando', async () => {
  history.replaceState(null, '', '/?spot=macba&otro=1')
  const { auth, service } = setup()
  await service.signIn()
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google',
    options: { redirectTo: `${location.origin}/?spot=macba`, queryParams: { prompt: 'select_account' } },
  })
})

test('si falla la descarga, se puede volver a intentar', async () => {
  const { auth, load, service } = setup()
  load.mockRejectedValueOnce(new TypeError('sin conexión'))
  await expect(service.signIn()).rejects.toThrow()
  await service.signIn()
  expect(auth.signInWithOAuth).toHaveBeenCalledOnce()
})

test('crea la cuenta declarando la edad', async () => {
  const { request, service } = setup()
  expect(await service.create()).toEqual({ kind: 'ready', email: 'ana@example.com' })
  expect(request).toHaveBeenCalledWith('/api/me', expect.objectContaining({ method: 'POST', body: '{"over16":true}' }))
})

test('borra en el servidor antes de olvidar la sesión', async () => {
  const { auth, request, service } = setup({ request: vi.fn(async () => new Response(null, { status: 204 })) })
  await service.remove()
  expect(request).toHaveBeenCalledWith('/api/me', expect.objectContaining({ method: 'DELETE' }))
  expect(auth.signOut).toHaveBeenCalled()
})

test('si no se puede borrar, la sesión sigue abierta', async () => {
  const { auth, service } = setup({ request: vi.fn(respond(null, 503)) })
  await expect(service.remove()).rejects.toThrow()
  expect(auth.signOut).not.toHaveBeenCalled()
})

const mine = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'X', city: '', country: '', lat: 41, lng: 2, type: 'street', status: 'active', description: '', obstacles: [], source: 'user' } as const
const draftOf = { ...mine, obstacles: [] }

test('lee, guarda y borra spots de la cuenta', async () => {
  const request = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
  const { service } = setup({ request })
  request.mockResolvedValueOnce(Response.json({ spots: [mine] }))
  expect(await service.spots.list()).toEqual([mine])
  request.mockResolvedValueOnce(Response.json({ spot: mine }))
  expect(await service.spots.save(mine.id, draftOf)).toEqual(mine)
  request.mockResolvedValueOnce(new Response(null, { status: 204 }))
  await service.spots.remove(mine.id)
  expect(request.mock.calls.map(([url, init]) => `${init.method} ${url}`)).toEqual([
    'GET /api/me/spots', `PUT /api/me/spots/${mine.id}`, `DELETE /api/me/spots/${mine.id}`,
  ])
})

test('borrar un spot que ya no existe no es un error', async () => {
  const { service } = setup({ request: vi.fn(respond(null, 404)) })
  await expect(service.spots.remove(mine.id)).resolves.toBeUndefined()
})

test('explica que la cuenta está llena', async () => {
  const { service } = setup({ request: vi.fn(respond(null, 409)) })
  await expect(service.spots.save(mine.id, draftOf)).rejects.toThrow('Your account is full')
})

test('no acepta spots dañados ni fallos del servidor', async () => {
  const damaged = setup({ request: vi.fn(async () => Response.json({ spots: [{ ...mine, lat: 'x' }] })) })
  await expect(damaged.service.spots.list()).rejects.toThrow()
  const down = setup({ request: vi.fn(respond(null, 503)) })
  await expect(down.service.spots.list()).rejects.toThrow('503')
  expect(down.auth.signOut).not.toHaveBeenCalled()
})

test('si la sesión ya no vale al usar los spots, la cierra y lo explica', async () => {
  const { auth, service } = setup({ request: vi.fn(respond(null, 401)) })
  await expect(service.spots.list()).rejects.toThrow('Your session has ended')
  expect(auth.signOut).toHaveBeenCalled()
})

test('avisa cuando la sesión acaba en otra pestaña', async () => {
  const { notify, service } = setup()
  const listener = vi.fn()
  const unsubscribe = service.onSignedOut(listener)
  await service.create()
  notify('TOKEN_REFRESHED')
  expect(listener).not.toHaveBeenCalled()
  notify('SIGNED_OUT')
  unsubscribe()
  notify('SIGNED_OUT')
  expect(listener).toHaveBeenCalledOnce()
})
