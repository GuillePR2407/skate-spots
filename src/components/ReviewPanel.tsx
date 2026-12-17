import { useEffect, useRef, useState } from 'react'
import { formatDistance, missingForProposal } from '../spots/logic'
import type { Nearby } from '../spots/logic'
import { OBSTACLE_LABELS, STATUS_LABELS, TYPE_LABELS } from '../spots/types'
import type { PendingProposal, Rejection } from '../spots/types'
import { useTask } from '../useTask'
import ReasonForm from './ReasonForm'

interface Props {
  /** undefined mientras cargan. */
  pending?: PendingProposal[]
  failed: boolean
  current?: PendingProposal
  nearby?: Nearby
  onRetry(): Promise<void>
  onChoose(id: string): void
  onEdit(): void
  onApprove(): Promise<void>
  onReject(rejection: Rejection): Promise<void>
  onClose(): void
}

const formatDay = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** Las propuestas, de una en una. El mapa enseña dónde está cada una y lo que hay alrededor. */
export default function ReviewPanel({ pending, failed, current, nearby, ...actions }: Props) {
  const { onRetry, onChoose, onEdit, onApprove, onReject, onClose } = actions
  const heading = useRef<HTMLHeadingElement>(null)
  const { busy, error, run } = useTask()
  const [rejecting, setRejecting] = useState<string | null>(null)

  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  const index = pending && current ? pending.indexOf(current) : -1
  const move = (step: number) => onChoose(pending![index + step].id)
  const spot = current?.spot
  const incomplete = spot ? missingForProposal(spot) : []

  return (
    <section className="account review" aria-busy={busy}>
      <h2 ref={heading} tabIndex={-1}>{pending?.length ? `Review (${pending.length})` : 'Review'}</h2>
      {failed && (
        <>
          <p>We couldn't load the suggestions.</p>
          <button type="button" className="primary" onClick={() => void onRetry()}>Try again</button>
        </>
      )}
      {!failed && !pending && <p>Loading suggestions…</p>}
      {pending?.length === 0 && <p>Nothing left to review.</p>}
      {current && spot && pending && (
        <>
          <div>
            <h3>{spot.name}</h3>
            <p className="place">{[spot.city, spot.country].filter(Boolean).join(', ')}</p>
          </div>
          <ul className="tags" aria-label="Type and status">
            <li>{TYPE_LABELS[spot.type]}</li>
            <li>{STATUS_LABELS[spot.status]}</li>
            <li>{`Sent ${formatDay(current.createdAt)}`}</li>
          </ul>
          {spot.obstacles.length > 0 && (
            <ul className="tags" aria-label="Obstacles">
              {spot.obstacles.map((obstacle) => <li key={obstacle}>{OBSTACLE_LABELS[obstacle]}</li>)}
            </ul>
          )}
          <p className="description">{spot.description}</p>
          {nearby && (
            <p className="storage-note">
              It's {formatDistance(nearby.metres)} from "{nearby.spot.name}", which is already on the map.
            </p>
          )}
          {incomplete.length > 0 && <p className="error">Before approving, edit: {incomplete.join(', ')}.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          {rejecting === current.id ? (
            <ReasonForm
              action="Reject"
              onSubmit={onReject}
              onCancel={() => setRejecting(null)}
            />
          ) : (
            <div className="actions">
              <button
                type="button"
                className="primary"
                disabled={busy || incomplete.length > 0}
                onClick={() => void run(onApprove, "Couldn't approve it. Check your connection and try again.")}
              >
                Approve
              </button>
              <button type="button" disabled={busy} onClick={onEdit}>Edit</button>
              <button type="button" disabled={busy} onClick={() => setRejecting(current.id)}>Reject</button>
            </div>
          )}
          {pending.length > 1 && (
            <div className="actions">
              <button type="button" disabled={busy || index === 0} onClick={() => move(-1)}>Previous</button>
              <button type="button" disabled={busy || index === pending.length - 1} onClick={() => move(1)}>Next</button>
            </div>
          )}
        </>
      )}
      <button type="button" className="back" onClick={onClose}>Back to the spots</button>
    </section>
  )
}
