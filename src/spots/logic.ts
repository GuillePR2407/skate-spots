import { isUuid } from '../uuid'
import { OBSTACLE_LABELS, STATUS_LABELS, TYPE_LABELS, TEXT_LIMITS } from './types'
import type { Coordinates, Spot, SpotDraft, SpotFilters } from './types'

export type DraftErrors = Partial<Record<keyof SpotDraft, string>>
export type DraftResult = { ok: true; draft: SpotDraft } | { ok: false; errors: DraftErrors }

const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

export function filterSpots(spots: Spot[], { query, types, obstacles }: SpotFilters): Spot[] {
  const needle = normalize(query)
  return spots.filter(
    (spot) =>
      (types.length === 0 || types.includes(spot.type)) &&
      obstacles.every((obstacle) => spot.obstacles.includes(obstacle)) &&
      (normalize(spot.name).includes(needle) || normalize(spot.city).includes(needle)),
  )
}

const radians = (degrees: number) => (degrees * Math.PI) / 180

const EARTH_RADIUS = 6_371_000

/** Distancia en metros en línea recta (fórmula del semiverseno). */
export function distanceBetween(a: Coordinates, b: Coordinates): number {
  const lat = Math.sin(radians(b.lat - a.lat) / 2)
  const lng = Math.sin(radians(b.lng - a.lng) / 2)
  const h = lat * lat + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * lng * lng
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function formatDistance(metres: number): string {
  const rounded = Math.round(metres / 10) * 10
  if (rounded < 1000) return `${rounded} m`
  const km = metres / 1000
  return `${km.toFixed(km < 9.95 ? 1 : 0)} km`
}

export interface Nearby {
  spot: Spot
  metres: number
}

/** A menos de esto, dos spots pueden ser el mismo. */
const SAME_PLACE = 100

export function findNearby(at: Coordinates, spots: readonly Spot[]): Nearby | undefined {
  const [spot] = sortByDistance(spots, at)
  const metres = spot && distanceBetween(at, spot)
  return spot && metres < SAME_PLACE ? { spot, metres } : undefined
}

/** Lo propuso alguien y se puede retirar. Los del catálogo propio tienen identificadores legibles. */
export const isSuggested = ({ id, source }: Spot) => source === 'curated' && isUuid(id)

export const toDraft = ({ name, city, country, lat, lng, type, status, description, obstacles }: Spot): SpotDraft => ({
  name, city, country, lat, lng, type, status, description, obstacles,
})

export function sortByDistance(spots: readonly Spot[], center: Coordinates): Spot[] {
  return [...spots].sort((a, b) => distanceBetween(a, center) - distanceBetween(b, center))
}

const isLatitude = (lat: unknown) => Number.isFinite(lat) && Math.abs(lat as number) <= 90

/** Leaflet devuelve longitudes fuera de rango al dar la vuelta al mundo. */
const wrapLongitude = (lng: number) =>
  lng >= -180 && lng < 180 ? lng : ((((lng + 180) % 360) + 360) % 360) - 180

export function validateDraft(draft: SpotDraft): DraftResult {
  const errors: DraftErrors = {}
  const name = draft.name.trim()
  if (!name) errors.name = 'Give the spot a name'
  if (!isLatitude(draft.lat)) errors.lat = "Latitude isn't valid"
  if (!Number.isFinite(draft.lng)) errors.lng = "Longitude isn't valid"
  for (const key of Object.keys(TEXT_LIMITS) as (keyof typeof TEXT_LIMITS)[]) {
    const limit = TEXT_LIMITS[key]
    if (draft[key].trim().length > limit) errors[key] = `Use ${limit.toLocaleString('en')} characters or fewer`
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    draft: {
      ...draft,
      name,
      city: draft.city.trim(),
      country: draft.country.trim(),
      description: draft.description.trim(),
      lng: wrapLongitude(draft.lng),
    },
  }
}

/** Sin comprobar que es texto, una lista como ['plaza'] pasaría por 'plaza'. */
const isKeyOf = (labels: object, value: unknown) => typeof value === 'string' && Object.hasOwn(labels, value)

export function isSpot(value: unknown): value is Spot {
  if (typeof value !== 'object' || value === null) return false
  const spot = value as Record<string, unknown>
  return (
    ['id', 'name', 'city', 'country', 'description'].every((key) => typeof spot[key] === 'string') &&
    isLatitude(spot.lat) &&
    Number.isFinite(spot.lng) &&
    Array.isArray(spot.obstacles) &&
    spot.obstacles.every((obstacle) => isKeyOf(OBSTACLE_LABELS, obstacle)) &&
    isKeyOf(TYPE_LABELS, spot.type) &&
    isKeyOf(STATUS_LABELS, spot.status) &&
    (spot.source === 'curated' || spot.source === 'user') &&
    (spot.photos === undefined || (Array.isArray(spot.photos) && spot.photos.every(isUuid)))
  )
}

const PROPOSAL_LABELS = { pending: 'In review', approved: 'Approved', rejected: 'Not accepted' }

/** Dónde está guardado un spot propio. Sin cuenta no se dice: todos están en el navegador. */
export function storageLabel({ source, inAccount, proposal }: Spot, signedIn: boolean): string | null {
  if (source === 'curated' || !signedIn) return null
  if (!inAccount) return 'Only in this browser'
  return proposal ? PROPOSAL_LABELS[proposal.state] : 'Private'
}

/** Lo que le falta a un spot para proponerlo en el mapa público. Uno desaparecido no se puede proponer. */
export function missingForProposal(spot: SpotDraft): ('name' | 'city' | 'country' | 'description' | 'status')[] {
  const texts = (['name', 'city', 'country', 'description'] as const).filter((key) => !spot[key].trim())
  return spot.status === 'gone' ? [...texts, 'status'] : texts
}
