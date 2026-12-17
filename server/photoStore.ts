import { SUPABASE_PUBLISHABLE_KEY } from '../src/account/config'
import { MAX_PHOTOS } from '../src/spots/photos'
import type { PhotoSize } from '../src/spots/photos'
import type { Query } from './spotStore'

export interface PhotoStore {
  /** `null`: el spot no está en el mapa público. */
  add(admin: string, spot: string, photo: string): Promise<'added' | 'limit' | null>
  remove(admin: string, photo: string): Promise<boolean>
}

/** Las imágenes. Subir y borrar usa la sesión de quien lo pide: Supabase también comprueba que es administrador. */
export interface PhotoFiles {
  read(photo: string, size: PhotoSize): Promise<ReadableStream | null>
  save(token: string, photo: string, size: PhotoSize, image: Blob): Promise<void>
  remove(token: string, photo: string): Promise<void>
}

export function createPhotoStore(query: Query): PhotoStore {
  return {
    async add(admin, spot, photo) {
      const [row] = await query('select private.add_photo($1, $2, $3, $4) as result', [admin, spot, photo, MAX_PHOTOS])
      return row.result as 'added' | 'limit' | null
    },
    async remove(admin, photo) {
      const [row] = await query('select private.remove_photo($1, $2) as done', [admin, photo])
      return row.done as boolean
    },
  }
}

const BUCKET = 'spot-photos'
const TIMEOUT = 20_000
const pathOf = (photo: string, size: PhotoSize) => `${photo}/${size}.jpg`

type Request = (url: string, init: RequestInit) => Promise<Response>

export function createPhotoFiles(
  supabaseUrl: string | undefined,
  request: Request = (url, init) => fetch(url, init),
): PhotoFiles {
  async function call(method: string, path: string, init: RequestInit = {}) {
    if (!supabaseUrl) throw new Error('Falta configurar SUPABASE_URL')
    return request(`${supabaseUrl}/storage/v1/object/${path}`, { ...init, method, signal: AbortSignal.timeout(TIMEOUT) })
  }
  const check = (response: Response) => {
    if (!response.ok) throw new Error(`Supabase Storage ha respondido ${response.status}`)
  }
  const session = (token: string) => ({ Authorization: `Bearer ${token}`, apikey: SUPABASE_PUBLISHABLE_KEY })

  return {
    async read(photo, size) {
      const response = await call('GET', `public/${BUCKET}/${pathOf(photo, size)}`)
      // Supabase responde 400, y no 404, cuando el archivo no existe.
      if (response.status === 400 || response.status === 404) return null
      check(response)
      return response.body
    },
    async save(token, photo, size, image) {
      const headers = { ...session(token), 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=31536000' }
      check(await call('POST', `${BUCKET}/${pathOf(photo, size)}`, { headers, body: image }))
    },
    async remove(token, photo) {
      const headers = { ...session(token), 'Content-Type': 'application/json' }
      const prefixes = [pathOf(photo, 'large'), pathOf(photo, 'small')]
      check(await call('DELETE', BUCKET, { headers, body: JSON.stringify({ prefixes }) }))
    },
  }
}
