import { bodyLimit } from 'hono/body-limit'
import { createMiddleware } from 'hono/factory'
import type { AccountStore } from './accountStore'
import { failure } from './failure'
import type { ProposalStore } from './proposalStore'
import type { ReadSession } from './session'

export interface Accounts {
  readSession: ReadSession
  store: AccountStore
  proposals: ProposalStore
}

export interface SessionEnv<Bindings extends object> {
  Bindings: Bindings
  Variables: { user: string; store: AccountStore; proposals: ProposalStore }
}

const MAX_BODY = 32 * 1024

export const UNAUTHENTICATED = failure('unauthenticated', 'Sign in to continue')

export const requireSession = <Bindings extends object>(getAccounts: (env: Bindings) => Accounts) =>
  createMiddleware<SessionEnv<Bindings>>(async (c, next) => {
    const token = /^Bearer (\S+)$/i.exec(c.req.header('Authorization') ?? '')?.[1]
    if (!token) return c.json(UNAUTHENTICATED, 401)
    const { readSession, store, proposals } = getAccounts(c.env)
    const user = await readSession(token)
    if (!user) return c.json(UNAUTHENTICATED, 401)
    c.set('user', user)
    c.set('store', store)
    c.set('proposals', proposals)
    await next()
  })

export const limitBody = bodyLimit({
  maxSize: MAX_BODY,
  onError: (c) => c.json(failure('invalid_request', 'The request is too large'), 413),
})
