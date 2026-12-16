import { useEffect, useState } from 'react'
import type { Account, AccountService } from './service'

const SIGNED_OUT: Account = { kind: 'signed-out' }

/** Sin servicio, las cuentas no existen para quien usa la web. */
export function useAccount(service: AccountService | null) {
  const [account, setAccount] = useState<Account | { kind: 'loading' | 'failed' }>(
    service ? { kind: 'loading' } : SIGNED_OUT,
  )

  useEffect(() => {
    if (!service) return
    let active = true
    service.resume().then(
      (next) => active && setAccount(next),
      (error: unknown) => {
        console.warn('No se ha podido recuperar la sesión.', error)
        if (active) setAccount({ kind: 'failed' })
      },
    )
    const unsubscribe = service.onSignedOut(() => setAccount(SIGNED_OUT))
    return () => {
      active = false
      unsubscribe()
    }
  }, [service])

  return {
    account,
    async retry() {
      if (service) setAccount(await service.resume())
    },
    async signIn() {
      await service?.signIn()
    },
    async create() {
      if (service) setAccount(await service.create())
    },
    async signOut() {
      await service?.signOut()
      setAccount(SIGNED_OUT)
    },
    async remove() {
      await service?.remove()
      setAccount(SIGNED_OUT)
    },
  }
}

export type AccountState = ReturnType<typeof useAccount>
