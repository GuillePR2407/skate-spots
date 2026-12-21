import { beforeEach, expect, test, vi } from 'vitest'
import { thumbnailUrl } from '../src/videos'
import { createApp } from './app'
import { CHANNELS, createVideoFeed, feedUrl, parseFeed, summarize } from './videos'

const entry = (id: string, title: string, published: string) => `
 <entry>
  <id>yt:video:${id}</id>
  <yt:videoId>${id}</yt:videoId>
  <title>${title}</title>
  <link rel="alternate" href="https://www.youtube.com/watch?v=${id}"/>
  <published>${published}</published>
  <media:group><media:title>${title}</media:title><media:description>Otro &lt;texto&gt;</media:description></media:group>
 </entry>`
const feed = (...entries: string[]) =>
  `<?xml version="1.0"?><feed><title>Videos</title><published>2021-10-13T07:10:08+00:00</published>${entries.join('')}</feed>`

const [SUCIU, DUPLEX, WALKER] = ['XLzTsJepLb0', 'ibQwMm2fy6c', 'k1obnAAAAAA']
const FEEDS: Record<string, string> = {
  [feedUrl(CHANNELS[0].id)]: feed(entry(SUCIU, 'Mark Suciu&#39;s &quot;Labyrinth&quot; Part', '2026-12-01T17:04:57+00:00'), entry(DUPLEX, 'Duplex', '2026-12-21T17:00:19+00:00')),
  [feedUrl(CHANNELS[1].id)]: feed(entry(WALKER, 'Kyle Walker &amp; friends', '2026-12-04T17:00:00+00:00')),
  [feedUrl(CHANNELS[2].id)]: feed(),
}

let clock = 0
let down = new Set<string>()
const request = vi.fn(async (url: string, _init: RequestInit) => {
  if (down.has(url)) return new Response('', { status: 500 })
  if (url.startsWith('https://i.ytimg.com/')) return new Response('jpeg')
  return new Response(FEEDS[url] ?? '', { status: FEEDS[url] === undefined ? 404 : 200 })
})
const feeds = () => request.mock.calls.filter(([url]) => url.includes('/feeds/')).length

beforeEach(() => {
  vi.clearAllMocks()
  clock = 0
  down = new Set()
})

const setup = () => createVideoFeed(request, () => clock)

test('lee el XML de YouTube: identificador, título sin códigos, canal, fecha y resumen', () => {
  expect(parseFeed(FEEDS[feedUrl(CHANNELS[0].id)], 'Thrasher')[0]).toEqual({
    id: SUCIU, title: `Mark Suciu's "Labyrinth" Part`, channel: 'Thrasher', published: '2026-12-01T17:04:57+00:00',
    summary: 'Otro <texto>',
  })
})

test('lee las visualizaciones cuando las hay', () => {
  const withViews = feed(entry(SUCIU, 'A', '2026-12-01T00:00:00Z').replace('</media:group>', '<media:community><media:statistics views="12026"/></media:community></media:group>'))
  expect(parseFeed(withViews, 'Thrasher')[0].views).toBe(12026)
})

test('el resumen es el principio de la descripción, sin enlaces ni publicidad', () => {
  const thrasher = [
    "While plazas around the world are disappearing, Milan's famed train station remains fertile ground.",
    '',
    'Keep up with Thrasher Magazine here:',
    'http://www.thrashermagazine.com',
    'http://www.instagram.com/thrashermag',
  ].join('\n')
  expect(summarize(thrasher)).toBe("While plazas around the world are disappearing, Milan's famed train station remains fertile ground.")
  expect(summarize('PREORDER AVAILABLE NOW!  https://shop.example.com/\n\nYup, we finally did it.')).toBe('Yup, we finally did it.')
  expect(summarize('')).toBe('')
})

test('el resumen no repite el título', () => {
  const repeated = feed(entry(SUCIU, 'Yup, we did it.', '2026-12-01T00:00:00Z').replace('Otro &lt;texto&gt;', 'Yup, we did it. Our first magazine.'))
  expect(parseFeed(repeated, 'Jenkem')[0].summary).toBe('Our first magazine.')
  // Como en Jenkem: primero publicidad con un enlace, y después el título.
  expect(summarize('PREORDER NOW! https://shop.example.com/\n\nYup, we did it. Sure we made books before.', 'Yup, we did it.'))
    .toBe('Sure we made books before.')
})

test('un resumen largo se corta entre palabras', () => {
  const summary = summarize('word '.repeat(100))
  expect(summary.length).toBeLessThanOrEqual(281)
  expect(summary).toMatch(/word…$/)
})

test('descarta lo que no es un vídeo válido', () => {
  const broken = feed(entry('corto', 'A', '2026-12-01T00:00:00Z'), entry(SUCIU, '', '2026-12-01T00:00:00Z'), entry(DUPLEX, 'B', 'ayer'))
  expect(parseFeed(broken, 'Thrasher')).toEqual([])
  expect(parseFeed('<html>no es un feed</html>', 'Thrasher')).toEqual([])
})

test('junta los canales, del más reciente al más antiguo, solo con vídeos largos', async () => {
  const videos = await setup().list()
  expect(videos.map(({ id, channel }) => [id, channel])).toEqual([[DUPLEX, 'Thrasher'], [WALKER, 'The Berrics'], [SUCIU, 'Thrasher']])
  expect(request.mock.calls.every(([url]) => url.includes('playlist_id=UULF'))).toBe(true)
})

test('pregunta a YouTube como mucho cada media hora, aunque lleguen visitas a la vez', async () => {
  const videos = setup()
  await Promise.all([videos.list(), videos.list()])
  expect(feeds()).toBe(3)
  clock = 29 * 60_000
  await videos.list()
  expect(feeds()).toBe(3)
  clock = 31 * 60_000
  await videos.list()
  expect(feeds()).toBe(6)
})

test('si un canal falla, enseña los demás y lo último que se leyó de él', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const videos = setup()
  down.add(feedUrl(CHANNELS[1].id))
  expect((await videos.list()).map(({ id }) => id)).toEqual([DUPLEX, SUCIU])
  down = new Set([feedUrl(CHANNELS[0].id)])
  clock = 31 * 60_000
  expect((await videos.list()).map(({ id }) => id)).toEqual([DUPLEX, WALKER, SUCIU])
  log.mockRestore()
})

test('si fallan todos y no hay nada leído, avisa', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  down = new Set(CHANNELS.map(({ id }) => feedUrl(id)))
  await expect(setup().list()).rejects.toThrow('YouTube no responde')
  log.mockRestore()
})

test('solo da miniaturas de los vídeos de la lista', async () => {
  const videos = setup()
  expect(await videos.thumbnail(SUCIU)).not.toBeNull()
  expect(request).toHaveBeenCalledWith(`https://i.ytimg.com/vi/${SUCIU}/hqdefault.jpg`, expect.anything())
  expect(await videos.thumbnail('aaaaaaaaaaa')).toBeNull()
  expect(await videos.thumbnail('../../x')).toBeNull()
  expect(request.mock.calls.filter(([url]) => url.includes('ytimg')).length).toBe(1)
})

let feedForApp = createVideoFeed(request, () => clock)
const app = createApp(
  () => { throw new Error('los vídeos no usan el catálogo') },
  () => { throw new Error('los vídeos no usan cuentas') },
  () => { throw new Error('los vídeos no usan fotos') },
  () => feedForApp,
)

test('la API da la lista y se puede guardar media hora', async () => {
  feedForApp = createVideoFeed(request, () => clock)
  const response = await app.request('/api/videos')
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('public, max-age=1800')
  expect(((await response.json()) as { videos: unknown[] }).videos).toHaveLength(3)
})

test('la API da las miniaturas como imágenes y no las de otros vídeos', async () => {
  feedForApp = createVideoFeed(request, () => clock)
  const response = await app.request(thumbnailUrl(SUCIU))
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toBe('image/jpeg')
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('cache-control')).toBe('public, max-age=86400')
  const other = await app.request(thumbnailUrl('aaaaaaaaaaa'))
  expect(other.status).toBe(404)
  expect(other.headers.get('cache-control')).toBe('no-store')
})

test('si YouTube no responde, la API devuelve 503 y no se guarda', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  down = new Set(CHANNELS.map(({ id }) => feedUrl(id)))
  feedForApp = createVideoFeed(request, () => clock)
  const response = await app.request('/api/videos')
  expect(response.status).toBe(503)
  expect(response.headers.get('cache-control')).toBe('no-store')
  log.mockRestore()
})
