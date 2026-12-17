import { useState } from 'react'
import type { Ref } from 'react'
import { storageLabel } from '../spots/logic'
import type { Nearby } from '../spots/logic'
import { OBSTACLE_LABELS, REJECTION_REASONS, STATUS_LABELS, TYPE_LABELS } from '../spots/types'
import type { Rejection, Spot } from '../spots/types'
import type { Photo } from '../spots/photos'
import { useTask } from '../useTask'
import Icon from './Icon'
import ReasonForm from './ReasonForm'
import SpotImage from './SpotImage'
import { AddPhoto, SpotPhotos } from './SpotPhotos'
import SuggestSpot from './SuggestSpot'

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
  /** Solo en spots de la cuenta: proponerlos para el mapa público. */
  suggestion?: { nearby?: Nearby; onSend(): Promise<void>; onWithdraw(): Promise<void> }
  /** Solo para el administrador, en spots que propuso alguien. */
  onRetire?(rejection: Rejection): Promise<void>
  /** Solo para el administrador, en spots públicos. */
  photoTools?: { onAdd(photo: Photo): Promise<void>; onRemove(id: string): Promise<void> }
}

export default function SpotCard({ ref, spot, signedIn = false, leaving = false, ...actions }: Props) {
  const { onClose, onEdit, onDelete, onShare, suggestion, onRetire, photoTools } = actions
  const [confirming, setConfirming] = useState(false)
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState<'suggest' | 'retire' | null>(null)
  const { busy, error, run } = useTask()
  const { proposal, photos = [] } = spot
  const directions = new URLSearchParams({ api: '1', destination: `${spot.lat},${spot.lng}` })
  const storage = storageLabel(spot, signedIn)
  const place = [spot.city, spot.country].filter(Boolean).join(', ')
  return (
    <article ref={ref} className={['card', leaving && 'leaving', open && 'step'].filter(Boolean).join(' ')} inert={leaving} aria-hidden={leaving || undefined}>
      <button type="button" className="close" aria-label="Close details" onClick={onClose}>
        <Icon name="close" />
      </button>
      <div className="card-image">
        {photos.length > 0 ? (
          <SpotPhotos name={spot.name} photos={photos} onRemove={photoTools?.onRemove} />
        ) : (
          <>
            <SpotImage spot={spot} />
            <p>No photo yet</p>
          </>
        )}
      </div>
      <div className="card-body">
        <h2>{spot.name}</h2>
        {place && <p className="place">{place}</p>}
        {/* Arriba, para tenerlas a mano con el teléfono en la calle. */}
        {photoTools && open === null && <AddPhoto count={photos.length} onAdd={photoTools.onAdd} />}
        {open === null && (
          <>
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
          </>
        )}
        {onRetire &&
          (open === 'retire' ? (
            <ReasonForm action="Remove" onSubmit={onRetire} onCancel={() => setOpen(null)} />
          ) : (
            <div className="actions">
              <button type="button" onClick={() => setOpen('retire')}>Remove from the map</button>
            </div>
          ))}
        {proposal?.state === 'rejected' && open === null && (
          <p className="storage-note">
            {`Not accepted: ${REJECTION_REASONS[proposal.reason].toLowerCase()}. ${proposal.note ?? ''}`.trim()}
          </p>
        )}
        {proposal?.state === 'approved' && (
          <p className="storage-note">Approved. It will be on the public map in a few minutes.</p>
        )}
        {proposal?.state === 'pending' && suggestion && (
          <>
            <p className="storage-note">We're reviewing it. To edit it, withdraw it first.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(suggestion.onWithdraw, "Couldn't withdraw it. Check your connection and try again.")}
              >
                Withdraw
              </button>
            </div>
          </>
        )}
        {open === 'suggest' && suggestion && (
          <SuggestSpot
            spot={spot}
            nearby={suggestion.nearby}
            onSend={async () => {
              await suggestion.onSend()
              setOpen(null)
            }}
            onCancel={() => setOpen(null)}
          />
        )}
        {spot.source === 'user' && open === null && (!proposal || proposal.state === 'rejected') &&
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
              {suggestion && (
                <button type="button" onClick={() => setOpen('suggest')}>
                  {proposal ? 'Suggest again' : 'Suggest for the public map'}
                </button>
              )}
            </div>
          ))}
      </div>
    </article>
  )
}
