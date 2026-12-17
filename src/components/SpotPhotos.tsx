import { useState } from 'react'
import { MAX_PHOTOS, photoUrl } from '../spots/photos'
import type { Photo } from '../spots/photos'
import { shrinkPhoto } from '../shrinkPhoto'
import { useTask } from '../useTask'

/** Las fotos de un spot, una al lado de otra. Con `onRemove`, cada una se puede quitar. */
export function SpotPhotos({ name, photos, onRemove }: {
  name: string
  photos: readonly string[]
  onRemove?(id: string): Promise<void>
}) {
  return (
    <ul className="photos" aria-label="Photos">
      {photos.map((id, index) => (
        <li key={id}>
          <a href={photoUrl(id, 'large')} target="_blank" rel="noreferrer">
            <img src={photoUrl(id, 'large')} alt={`${name}, photo ${index + 1} of ${photos.length}`} />
          </a>
          {photos.length > 1 && <p aria-hidden="true">{`${index + 1} / ${photos.length}`}</p>}
          {onRemove && <RemovePhoto onRemove={() => onRemove(id)} />}
        </li>
      ))}
    </ul>
  )
}

function RemovePhoto({ onRemove }: { onRemove(): Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run } = useTask()
  return (
    <div className="photo-tools">
      {error && <p role="alert">{error}</p>}
      {confirming ? (
        <>
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={() => void run(onRemove, "Couldn't remove it. Try again.")}
          >
            Yes, remove
          </button>
          <button type="button" disabled={busy} onClick={() => setConfirming(false)}>Keep</button>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)}>Remove photo</button>
      )}
    </div>
  )
}

/** Para el administrador. Si la subida falla, la foto se conserva: en la calle la cobertura va y viene. */
export function AddPhoto({ count, onAdd }: { count: number; onAdd(photo: Photo): Promise<void> }) {
  const [unsent, setUnsent] = useState<Photo | null>(null)
  const { busy, error, run } = useTask()

  const send = (getPhoto: () => Promise<Photo>) =>
    void run(async () => {
      const photo = await getPhoto()
      setUnsent(photo)
      await onAdd(photo)
      setUnsent(null)
    }, "Couldn't upload the photo. Check your connection and try again.")

  const input = (camera: boolean) => (
    <input
      type="file"
      accept="image/*"
      capture={camera ? 'environment' : undefined}
      disabled={busy}
      onChange={({ currentTarget }) => {
        const file = currentTarget.files?.[0]
        // Sin vaciarlo, elegir otra vez la misma foto no haría nada.
        currentTarget.value = ''
        if (file) send(() => shrinkPhoto(file))
      }}
    />
  )

  if (count >= MAX_PHOTOS) return <p className="storage-note">{`This spot has ${MAX_PHOTOS} photos. Remove one to add another.`}</p>
  return (
    <div className="add-photo">
      {error && <p className="error" role="alert">{error}</p>}
      {busy ? (
        <p role="status">Uploading photo…</p>
      ) : (
        <>
          <div className="actions">
            {unsent && (
              <button type="button" className="primary" onClick={() => send(async () => unsent)}>Try again</button>
            )}
            <label className="button camera">{input(true)}Take photo</label>
            <label className="button">{input(false)}Choose photo</label>
          </div>
          <p className="place">Avoid faces and license plates.</p>
        </>
      )}
    </div>
  )
}
