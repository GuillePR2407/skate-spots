import { isYoutubeId } from '../src/videos'
import type { Video } from '../src/videos'

/** Canales que se siguen. El identificador está en la dirección de cada canal, después de "/channel/". */
export const CHANNELS = [
  { name: 'Thrasher', id: 'UCt16NSYjauKclK67LCXvQyA' },
  { name: 'The Berrics', id: 'UCVq1Crat76rKsgu6WosKwmA' },
  { name: 'Jenkem', id: 'UCndVTMFzqnWRWR1VggXTM1w' },
]

/** Cada cuánto se vuelve a preguntar a YouTube. */
const FRESH = 30 * 60_000
const TIMEOUT = 8_000

/**
 * Lista pública de YouTube con los 15 últimos vídeos de un canal, sin clave. "UULF" en lugar de "UC" deja solo
 * los vídeos largos: sin ella casi todo son Shorts.
 */
export const feedUrl = (channel: string) => `https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${channel.slice(2)}`

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decode(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return ENTITIES[name] ?? whole
    const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : Number(name.slice(1))
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
  })
}

const read = (entry: string, tag: string) => {
  const found = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(entry)
  return found ? decode(found[1]).trim() : ''
}

const SUMMARY_LENGTH = 280

/**
 * El principio de la descripción, como la entradilla de una noticia. Se saltan las líneas con enlaces: suelen ser
 * publicidad o las redes del canal, y lo que las anuncia ("Keep up with… here:") también. Si lo que queda empieza
 * repitiendo el título, en la entradilla sobra.
 */
export function summarize(description: string, title = '') {
  const lines = description
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => !/https?:\/\/|www\.|\bhere:\s*$/i.test(line))
  let paragraphs = lines.join('\n').split(/\n{2,}/).map((text) => text.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (title && paragraphs[0]?.startsWith(title)) {
    paragraphs = [paragraphs[0].slice(title.length).trim(), ...paragraphs.slice(1)].filter(Boolean)
  }
  let summary = ''
  for (const paragraph of paragraphs) {
    if (summary.length >= SUMMARY_LENGTH / 2) break
    summary = summary ? `${summary} ${paragraph}` : paragraph
  }
  if (summary.length <= SUMMARY_LENGTH) return summary
  const cut = summary.slice(0, SUMMARY_LENGTH)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,.;:!?-]+$/, '')}…`
}

/** Lee el XML de YouTube. Un Worker no tiene DOMParser, y para esto basta con buscar cada etiqueta. */
export function parseFeed(xml: string, channel: string): Video[] {
  return xml
    .split('<entry>')
    .slice(1)
    .flatMap((entry) => {
      const views = Number(/<media:statistics views="(\d+)"/.exec(entry)?.[1])
      const title = read(entry, 'title')
      const video: Video = {
        id: read(entry, 'yt:videoId'),
        title,
        channel,
        published: read(entry, 'published'),
        summary: summarize(read(entry, 'media:description'), title),
        ...(Number.isFinite(views) ? { views } : {}),
      }
      return isYoutubeId(video.id) && video.title && !Number.isNaN(Date.parse(video.published)) ? [video] : []
    })
}

export interface VideoFeed {
  /** Del más reciente al más antiguo. */
  list(): Promise<Video[]>
  /** Solo de los vídeos de la lista: no es una puerta abierta a cualquier imagen de YouTube. */
  thumbnail(id: string): Promise<ReadableStream | null>
}

type Request = (url: string, init: RequestInit) => Promise<Response>

/**
 * Lo leído se guarda en memoria y se comparte entre visitas mientras Cloudflare mantiene el Worker. Si un canal
 * falla, se sigue usando lo último que se leyó de él.
 */
export function createVideoFeed(request: Request = (url, init) => fetch(url, init), now = () => Date.now()): VideoFeed {
  const saved = new Map<string, { videos: Video[]; at: number }>()
  let reading: Promise<Video[]> | undefined

  async function readChannel({ name, id }: (typeof CHANNELS)[number]) {
    const last = saved.get(id)
    if (last && now() - last.at < FRESH) return last.videos
    try {
      const response = await request(feedUrl(id), { signal: AbortSignal.timeout(TIMEOUT) })
      if (!response.ok) throw new Error(`YouTube ha respondido ${response.status} para ${name}`)
      const videos = parseFeed(await response.text(), name)
      saved.set(id, { videos, at: now() })
      return videos
    } catch (error) {
      if (!last) throw error
      console.error((error as Error).message)
      return last.videos
    }
  }

  async function readAll() {
    const results = await Promise.allSettled(CHANNELS.map(readChannel))
    const videos = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
    const failed = results.filter((result) => result.status === 'rejected')
    for (const { reason } of failed) console.error((reason as Error).message)
    if (failed.length === CHANNELS.length) throw new Error('YouTube no responde')
    const unique = new Map(videos.map((video) => [video.id, video]))
    return [...unique.values()].sort((a, b) => Date.parse(b.published) - Date.parse(a.published))
  }

  // Varias visitas a la vez esperan a la misma lectura.
  const list = () => (reading ??= readAll().finally(() => { reading = undefined }))

  return {
    list,
    async thumbnail(id) {
      if (!isYoutubeId(id) || !(await list()).some((video) => video.id === id)) return null
      // 480 × 360, con franjas negras arriba y abajo que la web recorta al dejarla en 16:9.
      const response = await request(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`, { signal: AbortSignal.timeout(TIMEOUT) })
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`YouTube ha respondido ${response.status} a una miniatura`)
      return response.body
    },
  }
}
