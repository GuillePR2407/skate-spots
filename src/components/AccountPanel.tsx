import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccountState } from '../account/useAccount'

interface Props {
  state: AccountState
  onClose(): void
  /** Lo que se puede hacer con los spots que siguen en el navegador. */
  children?: ReactNode
}

export default function AccountPanel({ state, onClose, children }: Props) {
  const { account } = state
  const heading = useRef<HTMLHeadingElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [over16, setOver16] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => heading.current?.focus({ preventScroll: true }), [account.kind])

  async function run(action: () => Promise<void>, failure: string, close = false) {
    setBusy(true)
    setError(null)
    try {
      await action()
      if (close) onClose()
    } catch (cause) {
      console.warn(cause)
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  const title = { loading: 'Account', failed: 'Account', 'signed-out': 'Sign in', unfinished: 'One last step', ready: 'Your account' }
  return (
    <section className="account" aria-busy={busy}>
      <h2 ref={heading} tabIndex={-1}>{title[account.kind]}</h2>
      {account.kind === 'loading' && <p>Checking your account…</p>}
      {account.kind === 'failed' && (
        <>
          <p>We couldn't reach your account. The map still works.</p>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => void run(state.retry, "Still can't reach it. Try again in a few minutes.")}
          >
            Try again
          </button>
        </>
      )}
      {account.kind === 'signed-out' && (
        <>
          <p>You don't need an account to use the map. With one, the spots you add are saved privately and you can see them on any device.</p>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => void run(state.signIn, "Couldn't open Google. Check your connection and try again.")}
          >
            Continue with Google
          </button>
        </>
      )}
      {account.kind === 'unfinished' && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void run(state.create, "Couldn't create your account. Try again.")
          }}
        >
          <p>You're signing in as {account.email}.</p>
          <label className="check">
            <input type="checkbox" required checked={over16} onChange={(e) => setOver16(e.target.checked)} />
            I'm 16 or older
          </label>
          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>Create account</button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(state.remove, "Couldn't cancel. Try again.", true)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {account.kind === 'ready' && (
        <>
          <p>Signed in as {account.email}.</p>
          {children}
          {confirming ? (
            <div className="actions">
              <p>Delete your account and everything saved in it? This can't be undone.</p>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => void run(state.remove, "Couldn't delete your account. Check your connection and try again.", true)}
              >
                Yes, delete my account
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)}>No, keep it</button>
            </div>
          ) : (
            <div className="actions">
              <button type="button" disabled={busy} onClick={() => void run(state.signOut, "Couldn't sign out. Try again.", true)}>
                Sign out
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirming(true)}>Delete account</button>
            </div>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {account.kind !== 'unfinished' && (
        <button type="button" className="back" disabled={busy} onClick={onClose}>Back to the spots</button>
      )}
    </section>
  )
}
