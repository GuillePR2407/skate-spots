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
      <button type="button" className="close" aria-label="Cerrar ficha" onClick={onClose}>
        <span aria-hidden="true">×</span>
      </button>
      <h2>{spot.name}</h2>
      {place && <p className="place">{place}</p>}
      <ul className="tags" aria-label="Tipo y estado">
        <li>{TYPE_LABELS[spot.type]}</li>
        <li className={`status-${spot.status}`}>{STATUS_LABELS[spot.status]}</li>
      </ul>
      {spot.description && <p className="description">{spot.description}</p>}
      {spot.source === 'user' &&
        (confirming ? (
          <div className="actions">
            <p>¿Borrar este spot?</p>
            <button type="button" className="danger" onClick={onDelete}>
              Sí, borrar
            </button>
            <button type="button" onClick={() => setConfirming(false)}>
              No, conservar
            </button>
          </div>
        ) : (
          <div className="actions">
            <button type="button" onClick={onEdit}>
              Editar
            </button>
            <button type="button" onClick={() => setConfirming(true)}>
              Borrar
            </button>
          </div>
        ))}
    </article>
  )
}
