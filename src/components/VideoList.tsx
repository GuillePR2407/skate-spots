import { useCallback, useEffect, useRef, useState } from 'react'
import { thumbnailUrl, videoUrl } from '../videos'
import type { Video } from '../videos'

const THIS_YEAR = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })
const OTHER_YEAR = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })

const RELATIVE = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const COMPACT = new Intl.NumberFormat('en', { notation: 'compact' })
const DAY = 86_400_000

/** Como en las noticias: "yesterday" o "3 days ago" durante una semana; después, la fecha. */
function formatDate(published: string, now = new Date()) {
  const date = new Date(published)
  const startOf = (moment: Date) => new Date(moment.getFullYear(), moment.getMonth(), moment.getDate()).getTime()
  const days = Math.round((startOf(now) - startOf(date)) / DAY)
  if (days >= 0 && days < 7) return RELATIVE.format(-days, 'day')
  return (date.getFullYear() === now.getFullYear() ? THIS_YEAR : OTHER_YEAR).format(date)
}

/** Los últimos vídeos de los canales de skate que se siguen. Cada uno se abre en YouTube. */
export default function VideoList({ load }: { load(): Promise<Video[]> }) {
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [failed, setFailed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  const fetchVideos = useCallback(async () => {
    setFailed(false)
    try {
      setVideos(await load())
    } catch (error) {
      console.warn(error)
      setFailed(true)
    }
  }, [load])

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    // Primero se pinta el panel y después llega la lista.
    const timer = setTimeout(() => void fetchVideos(), 0)
    return () => clearTimeout(timer)
  }, [fetchVideos])

  return (
    <section className="videos" aria-busy={videos === null && !failed}>
      {/* La pestaña ya dice dónde se está: el título queda para los lectores de pantalla. */}
      <h2 ref={heading} tabIndex={-1} className="visually-hidden">Videos</h2>
      {failed ? (
        <>
          <p className="error" role="alert">Couldn't load the videos. Check your connection and try again.</p>
          <button type="button" onClick={() => void fetchVideos()}>Try again</button>
        </>
      ) : videos === null ? (
        <p className="loading">
          <span className="loader" aria-hidden="true" />
          Loading videos…
        </p>
      ) : videos.length === 0 ? (
        <p>There are no videos right now.</p>
      ) : (
        <ul className="video-list">
          {videos.map((video, index) => (
            // El más reciente va destacado, como la noticia de portada.
            <li key={video.id} className={index === 0 ? 'lead' : undefined}>
              <a
                className="video"
                href={videoUrl(video.id)}
                target="_blank"
                rel="noreferrer"
                aria-labelledby={`${video.id}-title`}
                aria-describedby={`${video.id}-meta ${video.id}-summary`}
              >
                <img src={thumbnailUrl(video.id)} alt="" loading={index < 4 ? 'eager' : 'lazy'} width="480" height="270" />
                <span className="video-meta" id={`${video.id}-meta`}>
                  <strong>{video.channel}</strong>{' '}
                  <time dateTime={video.published}>{formatDate(video.published)}</time>{' '}
                  {video.views !== undefined && <span>{`${COMPACT.format(video.views)} views`}</span>}
                </span>
                <span className="video-title" id={`${video.id}-title`}>{video.title}</span>
                {video.summary && <span className="video-summary" id={`${video.id}-summary`}>{video.summary}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
