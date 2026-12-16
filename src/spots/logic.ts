import { STATUS_LABELS, TYPE_LABELS } from './types'
import type { Coordinates, Spot, SpotDraft, TypeFilter } from './types'

export type DraftErrors = Partial<Record<keyof SpotDraft, string>>
export type DraftResult = { ok: true; draft: SpotDraft } | { ok: false; errors: DraftErrors }

const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

export function filterSpots(spots: Spot[], query: string, type: TypeFilter): Spot[] {
  const needle = normalize(query)
  return spots.filter(
    (spot) =>
      (type === 'all' || spot.type === type) &&
      (normalize(spot.name).includes(needle) || normalize(spot.city).includes(needle)),
  )
}

const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Parte de la fórmula del semiverseno: crece con la distancia, que es lo que hace falta para ordenar. */
function haversine(a: Coordinates, b: Coordinates): number {
  const lat = Math.sin(radians(b.lat - a.lat) / 2)
  const lng = Math.sin(radians(b.lng - a.lng) / 2)
  return lat * lat + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * lng * lng
}

export function sortByDistance(spots: readonly Spot[], center: Coordinates): Spot[] {
  return [...spots].sort((a, b) => haversine(a, center) - haversine(b, center))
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

export function isSpot(value: unknown): value is Spot {
  if (typeof value !== 'object' || value === null) return false
  const spot = value as Record<string, unknown>
  return (
    ['id', 'name', 'city', 'country', 'description'].every((key) => typeof spot[key] === 'string') &&
    isLatitude(spot.lat) &&
    Number.isFinite(spot.lng) &&
    Object.hasOwn(TYPE_LABELS, String(spot.type)) &&
    Object.hasOwn(STATUS_LABELS, String(spot.status)) &&
    (spot.source === 'curated' || spot.source === 'user')
  )
}
