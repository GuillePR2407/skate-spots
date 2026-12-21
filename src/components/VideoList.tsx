import { useCallback, useEffect, useRef, useState } from 'react'
import { thumbnailUrl, videoUrl } from '../videos'
import type { Video } from '../videos'

const THIS_YEAR = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })
const OTHER_YEAR = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })

function formatDate(published: string, today = new Date()) {
  const date = new Date(published)
  return (date.getFullYear() === today.getFullYear() ? THIS_YEAR : OTHER_YEAR).format(date)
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
          {videos.map((video) => (
            <li key={video.id}>
              <a className="video" href={videoUrl(video.id)} target="_blank" rel="noreferrer">
                <img src={thumbnailUrl(video.id)} alt="" loading="lazy" width="320" height="180" />
                <span className="video-title">{video.title}</span>
                <span className="video-meta">
                  {video.channel}, <time dateTime={video.published}>{formatDate(video.published)}</time>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}    </section>
  )
}
