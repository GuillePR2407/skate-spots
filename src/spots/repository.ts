import type { LoadCatalogue } from './catalogue'
import { isSpot } from './logic'
import type { Spot, SpotDraft, SpotStatus } from './types'

export interface SpotRepository {
  list(): Promise<{ spots: Spot[]; warning?: string }>
  create(draft: SpotDraft): Promise<Spot>
  update(id: string, draft: SpotDraft): Promise<Spot>
  remove(id: string): Promise<void>
}

type SpotStorage = Pick<Storage, 'getItem' | 'setItem'>

export const STORAGE_KEY = 'skate-spots:user:v1'
export const BACKUP_KEY = 'skate-spots:user:v1:backup'

const DAMAGED = "Some of your saved spots are damaged and can't be shown."
const UNAVAILABLE = "Your saved spots can't be read in this browser."

/** Hasta diciembre de 2026 el estado se guardaba en español. */
const OLD_STATUS = new Map<unknown, SpotStatus>([
  ['activo', 'active'],
  ['modificado', 'modified'],
  ['desaparecido', 'gone'],
])

/** Completa los spots guardados antes de que existieran los obstáculos o los estados en inglés. */
function upgrade(item: unknown): unknown {
  if (typeof item !== 'object' || item === null || !('status' in item)) return item
  return { obstacles: [], ...item, status: OLD_STATUS.get(item.status) ?? item.status }
}

/** Devuelve los spots legibles y, si algo está dañado, el texto original completo. */
function parse(raw: string | null): { spots: Spot[]; damaged?: string } {
  if (raw === null) return { spots: [] }
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return { spots: [], damaged: raw }
    const spots = data.map(upgrade).filter((item): item is Spot => isSpot(item) && item.source === 'user')
    return spots.length === data.length ? { spots } : { spots, damaged: raw }
  } catch {
    return { spots: [], damaged: raw }
  }
}

export function createLocalRepository(
  storage: SpotStorage,
  loadCatalogue: LoadCatalogue,
): SpotRepository {
  // Se relee en cada escritura para no pisar cambios de otra pestaña.
  function change(edit: (spots: Spot[]) => Spot[]) {
    const { spots, damaged } = parse(storage.getItem(STORAGE_KEY))
    const next = JSON.stringify(edit(spots))
    if (damaged !== undefined) {
      const taken = storage.getItem(BACKUP_KEY) !== null
      storage.setItem(taken ? `${BACKUP_KEY}:${new Date().toISOString()}` : BACKUP_KEY, damaged)
    }
    storage.setItem(STORAGE_KEY, next)
  }

  function find(spots: Spot[], id: string): Spot {
    const spot = spots.find((s) => s.id === id)
    if (!spot) throw new Error(`No existe un spot propio con id ${id}`)
    return spot
  }

  return {
    async list() {
      // Antes de leer los propios: así se incluye lo que se guarde mientras responde la API.
      const curated = await loadCatalogue()
      try {
        const { spots, damaged } = parse(storage.getItem(STORAGE_KEY))
        const all = [...curated, ...spots]
        return damaged === undefined ? { spots: all } : { spots: all, warning: DAMAGED }
      } catch {
        return { spots: [...curated], warning: UNAVAILABLE }
      }
    },
    async create(draft) {
      const spot: Spot = {
        ...draft,
        id: crypto.randomUUID(),
        source: 'user',
        createdAt: new Date().toISOString(),
      }
      change((spots) => [...spots, spot])
      return spot
    },
    async update(id, draft) {
      let updated!: Spot
      change((spots) => {
        updated = { ...find(spots, id), ...draft }
        return spots.map((s) => (s.id === id ? updated : s))
      })
      return updated
    },
    async remove(id) {
      change((spots) => {
        find(spots, id)
        return spots.filter((s) => s.id !== id)
      })
    },
  }
}

/** Con las cookies bloqueadas, solo leer `window.localStorage` ya lanza un error. */
export const browserStorage: SpotStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
}
