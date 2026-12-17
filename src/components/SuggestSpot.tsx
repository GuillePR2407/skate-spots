import { useState } from 'react'
import { formatDistance, missingForProposal } from '../spots/logic'
import type { Nearby } from '../spots/logic'
import type { Spot } from '../spots/types'
import { useTask } from '../useTask'

interface Props {
  spot: Spot
  /** Un spot público tan cerca que puede ser el mismo. */
  nearby?: Nearby
  onSend(): Promise<void>
  onCancel(): void
}

/** Último paso antes de enviar un spot privado a revisión. */
export default function SuggestSpot({ spot, nearby, onSend, onCancel }: Props) {
  const [confirmed, setConfirmed] = useState(false)
  const { busy, error, run } = useTask()
  const missing = missingForProposal(spot)

  if (missing.length > 0) {
    const texts = missing.filter((field) => field !== 'status')
    return (
      <div className="fields">
        <p>
          {texts.length > 0
            ? `To suggest this spot, edit it and fill in: ${texts.join(', ')}.`
            : 'Spots marked as gone can\'t be suggested. If it\'s still there, edit its status.'}
        </p>
        <div className="actions">
          <button type="button" onClick={onCancel}>Back</button>
        </div>
      </div>
    )
  }

  return (
    <form
      className="fields"
      onSubmit={(event) => {
        event.preventDefault()
        void run(onSend, "Couldn't send it. Check your connection and try again.")
      }}
    >
      {nearby && (
        <p className="storage-note">
          It's {formatDistance(nearby.metres)} from "{nearby.spot.name}". If it's the same spot, it's already on the map.
        </p>
      )}
      <p>
        We review every suggestion before it goes public. Once approved, it stays on the map even if you delete your
        account, with nothing that says who suggested it.
      </p>
      <label className="check">
        <input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        {spot.type === 'diy'
          ? "It's a public place, I've skated or seen it, and the people who look after it agree"
          : "It's a public place and I've skated or seen it"}
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>Send for review</button>
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
