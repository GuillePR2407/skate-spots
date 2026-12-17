import { bodyLimit } from 'hono/body-limit'
import { createMiddleware } from 'hono/factory'
import { PHOTO_LIMITS } from '../src/spots/photos'
import type { AccountStore } from './accountStore'
import { failure } from './failure'
import type { PhotoStore } from './photoStore'
import type { ProposalStore } from './proposalStore'
import type { ReadSession } from './session'

export interface Accounts {
  readSession: ReadSession
  store: AccountStore
  proposals: ProposalStore
  photos: PhotoStore
}

export interface SessionEnv<Bindings extends object> {
  Bindings: Bindings
  Variables: { user: string; token: string } & Omit<Accounts, 'readSession'>
}

const MAX_BODY = 32 * 1024
/** Las dos versiones de la foto y lo que añade el formulario. */
const MAX_PHOTO_BODY = PHOTO_LIMITS.large + PHOTO_LIMITS.small + 10_000

export const UNAUTHENTICATED = failure('unauthenticated', 'Sign in to continue')

export const requireSession = <Bindings extends object>(getAccounts: (env: Bindings) => Accounts) =>
  createMiddleware<SessionEnv<Bindings>>(async (c, next) => {
    const token = /^Bearer (\S+)$/i.exec(c.req.header('Authorization') ?? '')?.[1]
    if (!token) return c.json(UNAUTHENTICATED, 401)
    const { readSession, store, proposals, photos } = getAccounts(c.env)
    const user = await readSession(token)
    if (!user) return c.json(UNAUTHENTICATED, 401)
    c.set('user', user)
    c.set('token', token)
    c.set('store', store)
    c.set('proposals', proposals)
    c.set('photos', photos)
    await next()
  })

const limitTo = (maxSize: number) =>
  bodyLimit({ maxSize, onError: (c) => c.json(failure('invalid_request', 'The request is too large'), 413) })

export const limitBody = limitTo(MAX_BODY)
export const limitPhoto = limitTo(MAX_PHOTO_BODY)
