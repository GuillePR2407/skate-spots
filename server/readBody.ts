import { isSpot, validateDraft } from '../src/spots/logic'
import { PHOTO_LIMITS } from '../src/spots/photos'
import type { Photo, PhotoSize } from '../src/spots/photos'
import { MAX_NOTE, REJECTION_REASONS } from '../src/spots/types'
import type { Rejection, RejectionReason, SpotDraft } from '../src/spots/types'

/** PostgreSQL no admite el carácter nulo en los textos. */
const hasNull = (text: string) => text.includes('\0')

/** Copia solo los campos que puede elegir quien guarda. */
export function readDraft(body: unknown): SpotDraft | null {
  const value: unknown = typeof body === 'object' && body !== null ? { ...body, id: '', source: 'user' } : null
  if (!isSpot(value)) return null
  const { name, city, country, lat, lng, type, status, description, obstacles } = value
  const result = validateDraft({
    name, city, country, lat, lng, type, status, description, obstacles: [...new Set(obstacles)],
  })
  if (!result.ok) return null
  const { draft } = result
  return [draft.name, draft.city, draft.country, draft.description].some(hasNull) ? null : draft
}

export function readRejection(body: unknown): Rejection | null {
  const { reason, note = '' } = (body ?? {}) as { reason?: unknown; note?: unknown }
  if (typeof reason !== 'string' || !Object.hasOwn(REJECTION_REASONS, reason) || typeof note !== 'string') return null
  const text = note.trim()
  return text.length > MAX_NOTE || hasNull(text) ? null : { reason: reason as RejectionReason, note: text }
}

const JPEG = [0xff, 0xd8, 0xff]

/** Mira el contenido: el tipo que declara quien envía no demuestra nada. */
async function readImage(form: FormData, size: PhotoSize): Promise<Blob | null> {
  const value = form.get(size)
  if (value === null || typeof value === 'string' || value.size > PHOTO_LIMITS[size]) return null
  const start = new Uint8Array(await value.slice(0, JPEG.length).arrayBuffer())
  return JPEG.every((byte, index) => start[index] === byte) ? value : null
}

export async function readPhoto(form: FormData | null): Promise<Photo | null> {
  if (!form) return null
  const [large, small] = [await readImage(form, 'large'), await readImage(form, 'small')]
  return large && small ? { large, small } : null
}
