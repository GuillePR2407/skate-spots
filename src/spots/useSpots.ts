import { useEffect, useState } from 'react'
import type { SpotRepository } from './repository'
import type { Spot, SpotDraft } from './types'

export function useSpots(repository: SpotRepository) {
  const [state, setState] = useState<{ spots: Spot[]; warning?: string; loading: boolean }>({
    spots: [],
    loading: true,
  })

  async function reload() {
    setState({ ...(await repository.list()), loading: false })
  }

  useEffect(() => {
    let active = true
    void repository.list().then((result) => {
      if (active) setState({ ...result, loading: false })
    })
    return () => {
      active = false
    }
  }, [repository])

  return {
    ...state,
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
