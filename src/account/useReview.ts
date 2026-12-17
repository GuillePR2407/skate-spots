import { useCallback, useEffect, useRef, useState } from 'react'
import type { PendingProposal, Rejection, SpotDraft } from '../spots/types'
import { UserError } from '../userError'

/** Lo que puede hacer el administrador con las propuestas de la gente. */
export interface Review {
  /** De la más antigua a la más nueva. */
  list(): Promise<PendingProposal[]>
  approve(id: string, draft: SpotDraft): Promise<void>
  reject(id: string, rejection: Rejection): Promise<void>
  /** Quita del mapa público un spot propuesto. */
  retire(publicId: string, rejection: Rejection): Promise<void>
}

/** Las propuestas en revisión. Con `null`, quien usa la web no es administrador. */
export function useReview(review: Review | null) {
  const [state, setState] = useState<{ from: Review | null; pending?: PendingProposal[]; failed?: boolean }>({ from: null })
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const turn = ++latest.current
    if (!review) return
    const next = await review.list().then(
      (pending) => ({ from: review, pending }),
      (error: unknown) => {
        console.warn('No se han podido cargar las propuestas.', error)
        return { from: review, failed: true }
      },
    )
    if (turn === latest.current) setState(next)
  }, [review])

  useEffect(() => {
    void reload()
    return () => void (latest.current += 1)
  }, [reload])

  const current = review && state.from === review ? state : undefined
  const change = (edit: (pending: PendingProposal[]) => PendingProposal[]) =>
    setState((last) => ({ ...last, pending: edit(last.pending ?? []) }))

  async function decide(id: string, action: Promise<void> | undefined) {
    try {
      await action
    } catch (error) {
      // Ya estaba resuelta o retirada. Con un fallo de red no se recarga: se perderían las correcciones.
      if (error instanceof UserError) await reload()
      throw error
    }
    change((pending) => pending.filter((proposal) => proposal.id !== id))
  }

  return {
    pending: current?.pending,
    failed: current?.failed === true,
    reload,
    /** Cambia lo que se publicaría al aprobar. No se guarda hasta entonces. */
    correct: (id: string, draft: SpotDraft) =>
      change((pending) => pending.map((p) => (p.id === id ? { ...p, spot: { ...p.spot, ...draft } } : p))),
    approve: (id: string, draft: SpotDraft) => decide(id, review?.approve(id, draft)),
    reject: (id: string, rejection: Rejection) => decide(id, review?.reject(id, rejection)),
  }
}
