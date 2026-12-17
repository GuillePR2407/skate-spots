import { useCallback, useEffect, useRef, useState } from 'react'
import type { SpotRepository } from './repository'
import type { Spot, SpotDraft } from './types'

export function useSpots(repository: SpotRepository) {
  const [state, setState] = useState<{ spots: Spot[]; warning?: string; from?: SpotRepository }>({ spots: [] })
  const latest = useRef(0)
  const active = useRef<SpotRepository>(null)

  /** Solo cuenta la última carga: una anterior podría traer spots de una cuenta ya cerrada. */
  const reload = useCallback(async () => {
    if (active.current !== repository) return
    const turn = ++latest.current
    const result = await repository.list()
    if (turn === latest.current) setState({ ...result, from: repository })
  }, [repository])

  useEffect(() => {
    active.current = repository
    void reload()
    return () => {
      active.current = null
      latest.current += 1
    }
  }, [repository, reload])

  return {
    spots: state.spots,
    warning: state.warning,
    loading: state.from === undefined,
    /** Falso mientras se ven los spots del repositorio anterior. */
    settled: state.from === repository,
    reload,
    async create(draft: SpotDraft) {
      const spot = await repository.create(draft)
      await reload()
      return spot
    },
    async update(id: string, draft: SpotDraft) {
      const spot = await repository.update(id, draft)
      await reload()
      return spot
    },
    async remove(id: string) {
      await repository.remove(id)
      await reload()
    },
  }
}
