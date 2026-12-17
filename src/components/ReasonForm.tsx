import { useState } from 'react'
import { MAX_NOTE, REJECTION_REASONS } from '../spots/types'
import type { Rejection, RejectionReason } from '../spots/types'
import { useTask } from '../useTask'

interface Props {
  /** Lo que hace el botón: "Reject", por ejemplo. */
  action: string
  onSubmit(rejection: Rejection): Promise<void>
  onCancel(): void
}

/** Motivo por el que un spot no está en el mapa público. Lo lee quien lo propuso. */
export default function ReasonForm({ action, onSubmit, onCancel }: Props) {
  const [reason, setReason] = useState<RejectionReason | ''>('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useTask()
  return (
    <form
      className="fields"
      onSubmit={(event) => {
        event.preventDefault()
        if (reason) void run(() => onSubmit({ reason, note }), "Couldn't save your decision. Check your connection and try again.")
      }}
    >
      <label>
        Reason
        <select required value={reason} onChange={(event) => setReason(event.target.value as RejectionReason)}>
          <option value="">Choose a reason</option>
          {Object.entries(REJECTION_REASONS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Note for whoever suggested it (optional)
        <textarea rows={2} maxLength={MAX_NOTE} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="danger" disabled={busy}>{action}</button>
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
