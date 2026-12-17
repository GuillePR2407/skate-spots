import { useState } from 'react'
import type { Ref } from 'react'
import { storageLabel } from '../spots/logic'
import { OBSTACLE_LABELS, STATUS_LABELS, TYPE_LABELS } from '../spots/types'
import type { Spot } from '../spots/types'
import Icon from './Icon'
import SpotImage from './SpotImage'

interface Props {
  ref?: Ref<HTMLElement>
  spot: Spot
  signedIn?: boolean
  /** Se está cerrando: se ve un momento más, pero ya no se puede usar. */
  leaving?: boolean
  onClose(): void
  onEdit(): void
  onDelete(): void
  /** Resuelve a true si el enlace se ha copiado. */
  onShare(): Promise<boolean>
}

export default function SpotCard({ ref, spot, signedIn = false, leaving = false, ...actions }: Props) {
  const { onClose, onEdit, onDelete, onShare } = actions
  const [confirming, setConfirming] = useState(false)
  const [copied, setCopied] = useState(false)
  const directions = new URLSearchParams({ api: '1', destination: `${spot.lat},${spot.lng}` })
  const storage = storageLabel(spot, signedIn)
  const place = [spot.city, spot.country].filter(Boolean).join(', ')
  return (
    <article ref={ref} className={leaving ? 'card leaving' : 'card'} inert={leaving} aria-hidden={leaving || undefined}>
      <button type="button" className="close" aria-label="Close details" onClick={onClose}>
        <Icon name="close" />
      </button>
      <div className="card-image">
        <SpotImage spot={spot} />
        <p>No photo yet</p>
      </div>
      <div className="card-body">
        <h2>{spot.name}</h2>
        {place && <p className="place">{place}</p>}
        <ul className="tags" aria-label="Type and status">
          {storage && <li className="storage">{storage}</li>}
          <li>{TYPE_LABELS[spot.type]}</li>
          <li className={`status-${spot.status}`}>{STATUS_LABELS[spot.status]}</li>
        </ul>
        {spot.obstacles.length > 0 && (
          <ul className="tags" aria-label="Obstacles">
            {spot.obstacles.map((obstacle) => (
              <li key={obstacle}>{OBSTACLE_LABELS[obstacle]}</li>
            ))}
          </ul>
        )}
        {spot.description && <p className="description">{spot.description}</p>}
        <div className="actions">
          <a
            className="button primary"
            href={`https://www.google.com/maps/dir/?${directions}`}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="directions" />
            Get directions
          </a>
          {/* Los propios son privados: su enlace no le serviría a nadie más. */}
          {spot.source === 'curated' && (
            <button type="button" onClick={() => void onShare().then(setCopied)}>
              {copied ? 'Link copied' : 'Share'}
            </button>
          )}
        </div>
        {spot.source === 'user' &&
          (confirming ? (
            <div className="actions">
              <p>Delete this spot?</p>
              <button type="button" className="danger" onClick={onDelete}>
                Yes, delete
              </button>
              <button type="button" onClick={() => setConfirming(false)}>
                No, keep it
              </button>
            </div>
          ) : (
            <div className="actions">
              <button type="button" onClick={onEdit}>
                Edit
              </button>
              <button type="button" onClick={() => setConfirming(true)}>
                Delete
              </button>
            </div>
          ))}
      </div>
    </article>
  )
}
