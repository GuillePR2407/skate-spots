import { useState } from 'react'
import { STATUS_LABELS, TYPE_LABELS } from '../spots/types'
import type { Spot } from '../spots/types'

interface Props {
  spot: Spot
  onClose(): void
  onEdit(): void
  onDelete(): void
}

export default function SpotCard({ spot, onClose, onEdit, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false)
  const place = [spot.city, spot.country].filter(Boolean).join(', ')
  return (
    <article className="card">
      <button type="button" className="close" aria-label="Close details" onClick={onClose}>
        <span aria-hidden="true">×</span>
      </button>
      <h2>{spot.name}</h2>
      {place && <p className="place">{place}</p>}
      <ul className="tags" aria-label="Type and status">
        <li>{TYPE_LABELS[spot.type]}</li>
        <li className={`status-${spot.status}`}>{STATUS_LABELS[spot.status]}</li>
      </ul>
      {spot.description && <p className="description">{spot.description}</p>}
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
    </article>
  )
}
