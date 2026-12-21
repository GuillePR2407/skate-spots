/** Un vídeo de un canal de skate en YouTube. Solo se enlaza: ni el vídeo ni sus datos se guardan. */
export interface Video {
  /** Identificador de YouTube. */
  id: string
  title: string
  channel: string
  /** Fecha de publicación, ISO 8601. */
  published: string
  /** El principio de la descripción del canal, sin enlaces. Puede estar vacío. */
  summary: string
  views?: number
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

export const isYoutubeId = (value: unknown): value is string => typeof value === 'string' && YOUTUBE_ID.test(value)

export function isVideo(value: unknown): value is Video {
  if (typeof value !== 'object' || value === null) return false
  const { id, title, channel, published, summary, views } = value as Record<string, unknown>
  return (
    isYoutubeId(id) &&
    typeof title === 'string' &&
    typeof channel === 'string' &&
    typeof published === 'string' &&
    !Number.isNaN(Date.parse(published)) &&
    typeof summary === 'string' &&
    (views === undefined || (typeof views === 'number' && Number.isFinite(views) && views >= 0))
  )
}

export const videoUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
export const thumbnailUrl = (id: string) => `/api/videos/${id}/thumbnail.jpg`

const TIMEOUT = 10_000

type Request = (url: string, init: RequestInit) => Promise<Response>

/** Del más reciente al más antiguo. Los que no se entienden se descartan. */
export async function loadVideos(request: Request = (url, init) => fetch(url, init)): Promise<Video[]> {
  const response = await request('/api/videos', { signal: AbortSignal.timeout(TIMEOUT) })
  if (!response.ok) throw new Error(`La API ha respondido ${response.status}`)
  const { videos } = (await response.json()) as { videos?: unknown }
  if (!Array.isArray(videos)) throw new Error('La API ha devuelto una lista no válida')
  return videos.filter(isVideo)
}
