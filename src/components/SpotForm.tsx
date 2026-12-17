import { useState } from 'react'
import { validateDraft } from '../spots/logic'
import type { DraftErrors } from '../spots/logic'
import { OBSTACLE_LABELS, STATUS_LABELS, TYPE_LABELS } from '../spots/types'
import type { Obstacle, SpotDraft, SpotStatus, SpotType } from '../spots/types'
import { messageFor } from '../userError'

interface Props {
  initial: SpotDraft
  /** El punto vive en el mapa, que lo puede mover mientras el formulario está abierto. */
  position: { lat: number; lng: number }
  title: string
  /** Se guarda en la cuenta, y no en este navegador. */
  inAccount?: boolean
  /** Qué pasa al guardar, si no es uno de los casos normales. */
  note?: string
  onSubmit(draft: SpotDraft): Promise<void>
  onCancel(): void
}

function FieldError({ field, errors, label }: { field: keyof SpotDraft; errors: DraftErrors; label?: string }) {
  if (!errors[field]) return null
  return (
    <p id={`${field}-error`} className="error">
      {label ? `${label}: ${errors[field]}` : errors[field]}
    </p>
  )
}

const focusQuietly = (input: HTMLInputElement | null) => input?.focus({ preventScroll: true })

export default function SpotForm({ initial, position, title, inAccount = false, note, onSubmit, onCancel }: Props) {
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const set = (change: Partial<SpotDraft>) => setDraft((current) => ({ ...current, ...change }))

  const invalid = (field: keyof SpotDraft) => ({
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
  })

  /** Conserva el orden del catálogo, sin importar en qué orden se marquen. */
  function toggleObstacle(changed: Obstacle, checked: boolean) {
    const all = Object.keys(OBSTACLE_LABELS) as Obstacle[]
    set({ obstacles: all.filter((item) => (item === changed ? checked : draft.obstacles.includes(item))) })
  }

  async function save() {
    const result = validateDraft({ ...draft, ...position })
    setErrors(result.ok ? {} : result.errors)
    if (!result.ok) return
    setSaving(true)
    setFailure(null)
    try {
      await onSubmit(result.draft)
    } catch (error) {
      setFailure(
        messageFor(
          error,
          inAccount
            ? "Couldn't save the spot in your account. Check your connection and try again."
            : "Couldn't save the spot. Your browser may be out of space or blocking storage.",
        ),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <h2>{title}</h2>
      <p className="help">Tap the map or drag the marker to move the spot.</p>
      <p className="storage-note">
        {note ?? (inAccount
          ? "This spot is private: it's saved in your account and only you can see it."
          : 'Your spots are only saved in this browser. Nobody else can see them, and clearing your browsing data deletes them.')}
      </p>
      <label>
        Name
        <input
          // Sin desplazar: el panel aún se está abriendo y quedaría oculto lo de encima.
          ref={focusQuietly}
          value={draft.name}
          {...invalid('name')}
          onChange={(event) => set({ name: event.target.value })}
        />
      </label>
      <FieldError field="name" errors={errors} />
      <div className="pair">
        <label>
          City
          <input value={draft.city} {...invalid('city')} onChange={(event) => set({ city: event.target.value })} />
        </label>
        <label>
          Country
          <input
            value={draft.country}
            {...invalid('country')}
            onChange={(event) => set({ country: event.target.value })}
          />
        </label>
      </div>
      <FieldError field="city" errors={errors} label="City" />
      <FieldError field="country" errors={errors} label="Country" />
      <div className="pair">
        <label>
          Type
          <select value={draft.type} onChange={(event) => set({ type: event.target.value as SpotType })}>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={draft.status}
            onChange={(event) => set({ status: event.target.value as SpotStatus })}
          >
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="obstacles">
        <legend>Obstacles</legend>
        {(Object.entries(OBSTACLE_LABELS) as [Obstacle, string][]).map(([value, label]) => (
          <label key={value}>
            <input
              type="checkbox"
              checked={draft.obstacles.includes(value)}
              onChange={(event) => toggleObstacle(value, event.target.checked)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label>
        Description
        <textarea
          rows={4}
          value={draft.description}
          {...invalid('description')}
          onChange={(event) => set({ description: event.target.value })}
        />
      </label>
      <FieldError field="description" errors={errors} />
      {(errors.lat || errors.lng) && <p className="error">{errors.lat ?? errors.lng}</p>}
      {failure && (
        <p className="error" role="alert">
          {failure}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
