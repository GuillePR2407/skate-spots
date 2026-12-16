import { CURATED_SPOTS } from './curated'
import { isSpot } from './logic'
import type { Spot } from './types'

export type LoadCatalogue = () => Promise<readonly Spot[]>

interface Options {
  request?: (url: string, init: { signal: AbortSignal }) => Promise<Response>
  fallback?: readonly Spot[]
  /** Milisegundos. */
  timeout?: number
}

/** Un catálogo vacío tampoco vale: dejaría el mapa sin spots. */
function readSpots(body: unknown): Spot[] {
  const spots = (body as { spots?: unknown } | null)?.spots
  const valid =
    Array.isArray(spots) && spots.length > 0 && spots.every((spot) => isSpot(spot) && spot.source === 'curated')
  if (!valid) throw new Error('La API ha devuelto un catálogo no válido')
  return spots
}

/** Pide el catálogo una vez por visita. Si algo falla, usa el que va incluido en la aplicación. */
export function createCatalogue({
  request = (url, init) => fetch(url, init),
  fallback = CURATED_SPOTS,
  timeout = 4_000,
}: Options = {}): LoadCatalogue {
  async function load() {
    try {
      const response = await request('/api/spots', { signal: AbortSignal.timeout(timeout) })
      if (!response.ok) throw new Error(`La API ha respondido ${response.status}`)
      return readSpots(await response.json())
    } catch (error) {
      console.warn('Se usa el catálogo incluido en la aplicación.', error)
      return fallback
    }
  }

  let loaded: Promise<readonly Spot[]> | undefined
  return () => (loaded ??= load())
}
